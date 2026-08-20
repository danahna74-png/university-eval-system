const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// ── Helper ────────────────────────────────────────────────────────────────────

function validationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return true;
  }
  return false;
}

// ── GET /api/v1/courses ───────────────────────────────────────────────────────
// Public: list all courses with department name
router.get('/', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT c.id, c.name, c.code, c.description, c.credit_hours, c.created_at,
              d.name AS department_name, d.code AS department_code
       FROM courses c
       JOIN departments d ON d.id = c.department_id
       ORDER BY d.name, c.code`,
    );
    return res.json({ courses: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/courses/my-courses ────────────────────────────────────────────
// Student: enrolled course offerings in the currently active semester
// NOTE: must be declared before /:id to avoid route shadowing
router.get('/my-courses', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT co.id AS offering_id, co.instructor_name, co.section, co.max_students,
              c.id AS course_id, c.name AS course_name, c.code AS course_code,
              c.credit_hours, c.description,
              s.id AS semester_id, s.name AS semester_name, s.year, s.season,
              d.name AS department_name,
              CASE WHEN ev.id IS NOT NULL THEN TRUE ELSE FALSE END AS has_evaluated
       FROM enrollments en
       JOIN course_offerings co ON co.id = en.offering_id
       JOIN courses          c  ON c.id  = co.course_id
       JOIN semesters        s  ON s.id  = co.semester_id
       JOIN departments      d  ON d.id  = c.department_id
       LEFT JOIN evaluations ev ON ev.offering_id = co.id AND ev.student_id = $1
       WHERE en.student_id = $1
         AND s.is_active = TRUE
       ORDER BY c.code`,
      [req.user.id],
    );
    return res.json({ offerings: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/courses/semesters ────────────────────────────────────────────
// Admin: list all semesters (for the Add Offering form dropdown).
// NOTE: declared before /:id to avoid route shadowing
router.get('/semesters', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, year, season, is_active
       FROM semesters
       ORDER BY year DESC, season`,
    );
    return res.json({ semesters: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/courses/all-offerings ────────────────────────────────────────
// Admin: list every course offering with its course name/code and semester info.
// Used to populate the enroll-modal dropdown.
// NOTE: declared before /:id to avoid route shadowing
router.get('/all-offerings', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT co.id                AS offering_id,
              co.instructor_name,
              co.section,
              c.name               AS course_name,
              c.code               AS course_code,
              s.name               AS semester_name,
              s.year,
              s.season,
              s.is_active
       FROM course_offerings co
       JOIN courses   c ON c.id = co.course_id
       JOIN semesters s ON s.id = co.semester_id
       ORDER BY s.is_active DESC, s.year DESC, s.season, c.code`,
    );
    return res.json({ offerings: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/courses/students ─────────────────────────────────────────────
// Admin: list all active student accounts (id, full_name, email, student_id)
// NOTE: declared before /:id to avoid route shadowing
router.get('/students', authenticate, authorize('admin'), async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, full_name, email, student_id
       FROM users
       WHERE role = 'student' AND is_active = TRUE
       ORDER BY full_name`,
    );
    return res.json({ students: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/courses/:id/offerings ─────────────────────────────────────────
// Public: list all offerings for a specific course
router.get(
  '/:id/offerings',
  [param('id').isUUID().withMessage('Course ID must be a valid UUID.')],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;
    try {
      const result = await query(
        `SELECT co.id, co.instructor_name, co.section, co.max_students, co.created_at,
                s.name AS semester_name, s.year, s.season, s.is_active,
                COUNT(en.id)::INT AS enrolled_count
         FROM course_offerings co
         JOIN semesters s ON s.id = co.semester_id
         LEFT JOIN enrollments en ON en.offering_id = co.id
         WHERE co.course_id = $1
         GROUP BY co.id, s.name, s.year, s.season, s.is_active
         ORDER BY s.year DESC, s.season`,
        [req.params.id],
      );
      return res.json({ offerings: result.rows });
    } catch (err) {
      next(err);
    }
  },
);

// ── POST /api/v1/courses ──────────────────────────────────────────────────────
// Admin: create a new course
router.post(
  '/',
  authenticate,
  authorize('admin'),
  [
    body('name').trim().notEmpty().withMessage('Course name is required.'),
    body('code').trim().notEmpty().withMessage('Course code is required.'),
    body('department_id').isUUID().withMessage('department_id must be a valid UUID.'),
    body('description').optional().isString(),
    body('credit_hours').optional().isInt({ min: 1, max: 12 }),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const { name, code, description, credit_hours = 3, department_id } = req.body;

    try {
      const result = await query(
        `INSERT INTO courses (name, code, description, credit_hours, department_id)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, name, code, description, credit_hours, department_id, created_at`,
        [name, code.toUpperCase(), description || null, credit_hours, department_id],
      );
      return res.status(201).json({ course: result.rows[0] });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'A course with that code already exists.' });
      }
      next(err);
    }
  },
);

// ── POST /api/v1/courses/enroll ───────────────────────────────────────────────
// Admin: enroll an existing student into a course offering
router.post(
  '/enroll',
  authenticate,
  authorize('admin'),
  [
    body('offering_id').isUUID().withMessage('offering_id must be a valid UUID.'),
    body('student_id').isUUID().withMessage('student_id must be a valid UUID.'),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const { offering_id, student_id } = req.body;

    try {
      const result = await query(
        `INSERT INTO enrollments (student_id, offering_id)
         VALUES ($1, $2)
         RETURNING id, student_id, offering_id, enrolled_at`,
        [student_id, offering_id],
      );
      return res.status(201).json({ enrollment: result.rows[0] });
    } catch (err) {
      if (err.code === '23505') {
        return res.status(409).json({ error: 'Student is already enrolled in this offering.' });
      }
      if (err.code === '23503') {
        return res.status(400).json({ error: 'Student or course offering does not exist.' });
      }
      next(err);
    }
  },
);

// ── POST /api/v1/courses/offerings ───────────────────────────────────────────
// Admin: create a new course offering
router.post(
  '/offerings',
  authenticate,
  authorize('admin'),
  [
    body('course_id').isUUID().withMessage('course_id must be a valid UUID.'),
    body('semester_id').isUUID().withMessage('semester_id must be a valid UUID.'),
    body('instructor_name').trim().notEmpty().withMessage('Instructor name is required.'),
    body('section').optional().isString().isLength({ max: 20 }),
    body('max_students').optional().isInt({ min: 1 }),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const { course_id, semester_id, instructor_name, section, max_students = 40 } = req.body;

    try {
      const result = await query(
        `INSERT INTO course_offerings (course_id, semester_id, instructor_name, section, max_students)
         VALUES ($1, $2, $3, $4, $5)
         RETURNING id, course_id, semester_id, instructor_name, section, max_students, created_at`,
        [course_id, semester_id, instructor_name, section || null, max_students],
      );
      return res.status(201).json({ offering: result.rows[0] });
    } catch (err) {
      if (err.code === '23505') {
        return res
          .status(409)
          .json({ error: 'An offering for that course, semester, and section already exists.' });
      }
      next(err);
    }
  },
);

module.exports = router;
