const express = require('express');
const { param, validationResult } = require('express-validator');
const { query } = require('../config/db');
const { authenticate, authorize } = require('../middleware/auth');

const router = express.Router();

// All dashboard routes require authentication + admin role
router.use(authenticate, authorize('admin'));

// ── Helper ────────────────────────────────────────────────────────────────────

function validationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return true;
  }
  return false;
}

// ── GET /api/v1/dashboard/stats/overview ─────────────────────────────────────
// Totals: evaluations, courses, students, overall avg rating
router.get('/stats/overview', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT
         (SELECT COUNT(*)::INT  FROM evaluations)               AS total_evaluations,
         (SELECT COUNT(*)::INT  FROM courses)                   AS total_courses,
         (SELECT COUNT(*)::INT  FROM users WHERE role = 'student' AND is_active = TRUE) AS total_students,
         (SELECT ROUND(AVG(rating), 2) FROM evaluation_ratings) AS avg_rating`,
    );
    return res.json({ overview: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/dashboard/stats/by-course ─────────────────────────────────────
// Per course-offering: name, instructor, semester, avg_rating, total_evaluations, response_rate
router.get('/stats/by-course', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT
         co.id                                        AS offering_id,
         c.name                                       AS course_name,
         c.code                                       AS course_code,
         co.instructor_name,
         co.section,
         s.name                                       AS semester_name,
         s.year,
         s.season,
         COUNT(DISTINCT e.id)::INT                    AS total_evaluations,
         COUNT(DISTINCT en.id)::INT                   AS total_enrollments,
         CASE
           WHEN COUNT(DISTINCT en.id) = 0 THEN 0
           ELSE ROUND(
             COUNT(DISTINCT e.id)::NUMERIC / COUNT(DISTINCT en.id) * 100,
             1
           )
         END                                          AS response_rate,
         ROUND(AVG(er.rating), 2)                     AS avg_rating
       FROM course_offerings co
       JOIN courses    c  ON c.id  = co.course_id
       JOIN semesters  s  ON s.id  = co.semester_id
       LEFT JOIN enrollments      en ON en.offering_id = co.id
       LEFT JOIN evaluations      e  ON e.offering_id  = co.id
       LEFT JOIN evaluation_ratings er ON er.evaluation_id = e.id
       GROUP BY co.id, c.name, c.code, co.instructor_name, co.section,
                s.name, s.year, s.season
       ORDER BY s.year DESC, s.season, c.code`,
    );
    return res.json({ courses: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/dashboard/stats/by-department ─────────────────────────────────
// Per department: avg_rating, total_evaluations
router.get('/stats/by-department', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT
         d.id                            AS department_id,
         d.name                          AS department_name,
         d.code                          AS department_code,
         COUNT(DISTINCT e.id)::INT       AS total_evaluations,
         ROUND(AVG(er.rating), 2)        AS avg_rating
       FROM departments d
       LEFT JOIN courses          c   ON c.department_id  = d.id
       LEFT JOIN course_offerings co  ON co.course_id     = c.id
       LEFT JOIN evaluations      e   ON e.offering_id    = co.id
       LEFT JOIN evaluation_ratings er ON er.evaluation_id = e.id
       GROUP BY d.id, d.name, d.code
       ORDER BY d.name`,
    );
    return res.json({ departments: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/dashboard/stats/by-criterion ──────────────────────────────────
// Per criterion: question, category, avg_rating
router.get('/stats/by-criterion', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT
         ec.id                        AS criterion_id,
         ec.category,
         ec.question,
         ec.weight,
         COUNT(er.id)::INT            AS total_ratings,
         ROUND(AVG(er.rating), 2)     AS avg_rating
       FROM evaluation_criteria ec
       LEFT JOIN evaluation_ratings er ON er.criterion_id = ec.id
       WHERE ec.is_active = TRUE
       GROUP BY ec.id, ec.category, ec.question, ec.weight
       ORDER BY ec.category, ec.question`,
    );
    return res.json({ criteria: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── GET /api/v1/dashboard/evaluations/:offering_id ────────────────────────────
// All evaluations for a specific offering (anonymized where is_anonymous = true)
router.get(
  '/evaluations/:offering_id',
  [param('offering_id').isUUID().withMessage('offering_id must be a valid UUID.')],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    try {
      // Verify the offering exists
      const offeringCheck = await query(
        `SELECT co.id, c.name AS course_name, co.instructor_name, s.name AS semester_name
         FROM course_offerings co
         JOIN courses   c ON c.id = co.course_id
         JOIN semesters s ON s.id = co.semester_id
         WHERE co.id = $1`,
        [req.params.offering_id],
      );

      if (offeringCheck.rowCount === 0) {
        return res.status(404).json({ error: 'Course offering not found.' });
      }

      const offering = offeringCheck.rows[0];

      const result = await query(
        `SELECT
           e.id                                   AS evaluation_id,
           e.submitted_at,
           e.is_anonymous,
           e.overall_comment,
           CASE WHEN e.is_anonymous THEN NULL ELSE u.full_name END AS student_name,
           CASE WHEN e.is_anonymous THEN NULL ELSE u.email      END AS student_email,
           JSON_AGG(
             JSON_BUILD_OBJECT(
               'criterion_id', ec.id,
               'category',     ec.category,
               'question',     ec.question,
               'rating',       er.rating,
               'comment',      er.comment
             ) ORDER BY ec.category, ec.question
           ) AS ratings,
           ROUND(AVG(er.rating), 2) AS avg_rating
         FROM evaluations e
         JOIN users               u  ON u.id  = e.student_id
         JOIN evaluation_ratings  er ON er.evaluation_id = e.id
         JOIN evaluation_criteria ec ON ec.id = er.criterion_id
         WHERE e.offering_id = $1
         GROUP BY e.id, e.submitted_at, e.is_anonymous, e.overall_comment,
                  u.full_name, u.email
         ORDER BY e.submitted_at DESC`,
        [req.params.offering_id],
      );

      return res.json({
        offering,
        total: result.rowCount,
        evaluations: result.rows,
      });
    } catch (err) {
      next(err);
    }
  },
);

module.exports = router;
