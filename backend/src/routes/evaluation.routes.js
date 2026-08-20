const express = require('express');
const { body, param, validationResult } = require('express-validator');
const { query, getClient } = require('../config/db');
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

// ── GET /api/v1/evaluations/criteria ─────────────────────────────────────────
// Public list of all active evaluation criteria
router.get('/criteria', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, category, question, weight
       FROM evaluation_criteria
       WHERE is_active = TRUE
       ORDER BY category, question`,
    );
    return res.json({ criteria: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/evaluations/criteria ────────────────────────────────────────
// Admin: add a new evaluation criterion
router.post(
  '/criteria',
  authenticate,
  authorize('admin'),
  [
    body('category')
      .trim()
      .notEmpty()
      .withMessage('Category is required.'),
    body('question')
      .trim()
      .notEmpty()
      .withMessage('Question text is required.'),
    body('weight')
      .optional()
      .isFloat({ min: 0.1, max: 10 })
      .withMessage('Weight must be a number between 0.1 and 10.'),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const { category, question, weight = 1.0 } = req.body;

    try {
      const result = await query(
        `INSERT INTO evaluation_criteria (category, question, weight, is_active)
         VALUES ($1, $2, $3, TRUE)
         RETURNING id, category, question, weight, is_active`,
        [category, question, weight],
      );
      return res.status(201).json({ criterion: result.rows[0] });
    } catch (err) {
      next(err);
    }
  },
);

// ── GET /api/v1/evaluations/my ────────────────────────────────────────────────
// Student: retrieve all evaluations they have submitted
router.get('/my', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT e.id, e.submitted_at, e.is_anonymous, e.overall_comment,
              co.instructor_name, co.section,
              c.name  AS course_name,
              c.code  AS course_code,
              s.name  AS semester_name,
              ROUND(AVG(er.rating), 2) AS avg_rating,
              JSON_AGG(
                JSON_BUILD_OBJECT(
                  'criterion_id', er.criterion_id,
                  'question',     ec.question,
                  'category',     ec.category,
                  'rating',       er.rating,
                  'comment',      er.comment
                ) ORDER BY ec.category, ec.question
              ) AS ratings
       FROM evaluations e
       JOIN course_offerings co ON co.id = e.offering_id
       JOIN courses          c  ON c.id  = co.course_id
       JOIN semesters        s  ON s.id  = co.semester_id
       JOIN evaluation_ratings er ON er.evaluation_id = e.id
       JOIN evaluation_criteria ec ON ec.id = er.criterion_id
       WHERE e.student_id = $1
       GROUP BY e.id, co.instructor_name, co.section, c.name, c.code, s.name
       ORDER BY e.submitted_at DESC`,
      [req.user.id],
    );
    return res.json({ evaluations: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/evaluations ──────────────────────────────────────────────────
// Student: submit an evaluation for a course offering
router.post(
  '/',
  authenticate,
  [
    body('offering_id').isUUID().withMessage('offering_id must be a valid UUID.'),
    body('is_anonymous').optional().isBoolean(),
    body('overall_comment').optional().isString().isLength({ max: 2000 }),
    body('ratings').isArray({ min: 1 }).withMessage('ratings must be a non-empty array.'),
    body('ratings.*.criterion_id').isUUID().withMessage('Each criterion_id must be a valid UUID.'),
    body('ratings.*.rating')
      .isInt({ min: 1, max: 5 })
      .withMessage('Each rating must be an integer between 1 and 5.'),
    body('ratings.*.comment').optional().isString().isLength({ max: 1000 }),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const studentId = req.user.id;
    const { offering_id, is_anonymous = true, overall_comment, ratings } = req.body;

    const client = await getClient();
    try {
      await client.query('BEGIN');

      // 1. Verify student is enrolled in this offering
      const enrollment = await client.query(
        `SELECT id FROM enrollments WHERE student_id = $1 AND offering_id = $2`,
        [studentId, offering_id],
      );
      if (enrollment.rowCount === 0) {
        await client.query('ROLLBACK');
        return res.status(403).json({ error: 'You are not enrolled in this course offering.' });
      }

      // 2. Check for duplicate submission
      const duplicate = await client.query(
        `SELECT id FROM evaluations WHERE student_id = $1 AND offering_id = $2`,
        [studentId, offering_id],
      );
      if (duplicate.rowCount > 0) {
        await client.query('ROLLBACK');
        return res
          .status(409)
          .json({ error: 'You have already submitted an evaluation for this offering.' });
      }

      // 3. Validate all criterion IDs exist and are active
      const criterionIds = ratings.map((r) => r.criterion_id);
      const criteriaCheck = await client.query(
        `SELECT id FROM evaluation_criteria WHERE id = ANY($1::uuid[]) AND is_active = TRUE`,
        [criterionIds],
      );
      if (criteriaCheck.rowCount !== criterionIds.length) {
        await client.query('ROLLBACK');
        return res
          .status(400)
          .json({ error: 'One or more criterion IDs are invalid or inactive.' });
      }

      // 4. Insert evaluation
      const evalResult = await client.query(
        `INSERT INTO evaluations (student_id, offering_id, is_anonymous, overall_comment)
         VALUES ($1, $2, $3, $4)
         RETURNING id, submitted_at`,
        [studentId, offering_id, is_anonymous, overall_comment || null],
      );
      const evaluation = evalResult.rows[0];

      // 5. Insert all ratings
      for (const r of ratings) {
        await client.query(
          `INSERT INTO evaluation_ratings (evaluation_id, criterion_id, rating, comment)
           VALUES ($1, $2, $3, $4)`,
          [evaluation.id, r.criterion_id, r.rating, r.comment || null],
        );
      }

      await client.query('COMMIT');

      return res.status(201).json({
        message: 'Evaluation submitted successfully.',
        evaluation_id: evaluation.id,
        submitted_at: evaluation.submitted_at,
      });
    } catch (err) {
      await client.query('ROLLBACK');
      next(err);
    } finally {
      client.release();
    }
  },
);

module.exports = router;
