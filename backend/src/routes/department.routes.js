const express = require('express');
const { body, validationResult } = require('express-validator');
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

// ── GET /api/v1/departments ───────────────────────────────────────────────────
// Public: list all departments
router.get('/', async (_req, res, next) => {
  try {
    const result = await query(
      `SELECT id, name, code, created_at
       FROM departments
       ORDER BY name`,
    );
    return res.json({ departments: result.rows });
  } catch (err) {
    next(err);
  }
});

// ── POST /api/v1/departments ──────────────────────────────────────────────────
// Admin: create a new department
router.post(
  '/',
  authenticate,
  authorize('admin'),
  [
    body('name')
      .trim()
      .notEmpty()
      .withMessage('Department name is required.'),
    body('code')
      .trim()
      .notEmpty()
      .withMessage('Department code is required.')
      .isLength({ max: 20 })
      .withMessage('Department code must be 20 characters or fewer.'),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const { name, code } = req.body;

    try {
      const result = await query(
        `INSERT INTO departments (name, code)
         VALUES ($1, $2)
         RETURNING id, name, code, created_at`,
        [name, code.toUpperCase()],
      );
      return res.status(201).json({ department: result.rows[0] });
    } catch (err) {
      if (err.code === '23505') {
        return res
          .status(409)
          .json({ error: 'A department with that name or code already exists.' });
      }
      next(err);
    }
  },
);

module.exports = router;
