const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const { query } = require('../config/db');
const { authenticate } = require('../middleware/auth');

const router = express.Router();

// ── Helpers ──────────────────────────────────────────────────────────────────

function signToken(payload) {
  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '7d',
  });
}

function validationErrors(req, res) {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({ errors: errors.array() });
    return true;
  }
  return false;
}

// ── POST /api/v1/auth/register ────────────────────────────────────────────────
router.post(
  '/register',
  [
    body('full_name').trim().notEmpty().withMessage('Full name is required.'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password')
      .isLength({ min: 8 })
      .withMessage('Password must be at least 8 characters.'),
    body('role')
      .optional()
      .isIn(['student', 'admin'])
      .withMessage("Role must be 'student' or 'admin'."),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const { full_name, email, password, role = 'student', department_id, student_id } = req.body;

    try {
      // Check for duplicate email
      const existing = await query('SELECT id FROM users WHERE email = $1', [email]);
      if (existing.rowCount > 0) {
        return res.status(409).json({ error: 'An account with that email already exists.' });
      }

      const password_hash = await bcrypt.hash(password, 12);

      const result = await query(
        `INSERT INTO users (full_name, email, password_hash, role, department_id, student_id)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, full_name, email, role, department_id, student_id, created_at`,
        [full_name, email, password_hash, role, department_id || null, student_id || null],
      );

      const user = result.rows[0];
      const token = signToken({ id: user.id, email: user.email, role: user.role });

      return res.status(201).json({ token, user });
    } catch (err) {
      next(err);
    }
  },
);

// ── POST /api/v1/auth/login ───────────────────────────────────────────────────
router.post(
  '/login',
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required.'),
    body('password').notEmpty().withMessage('Password is required.'),
  ],
  async (req, res, next) => {
    if (validationErrors(req, res)) return;

    const { email, password } = req.body;

    try {
      const result = await query(
        `SELECT id, full_name, email, password_hash, role, department_id, is_active
         FROM users WHERE email = $1`,
        [email],
      );

      if (result.rowCount === 0) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const user = result.rows[0];

      if (!user.is_active) {
        return res.status(403).json({ error: 'Account is deactivated. Contact an administrator.' });
      }

      const passwordMatch = await bcrypt.compare(password, user.password_hash);
      if (!passwordMatch) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = signToken({ id: user.id, email: user.email, role: user.role });

      return res.json({
        token,
        user: {
          id: user.id,
          full_name: user.full_name,
          email: user.email,
          role: user.role,
          department_id: user.department_id,
        },
      });
    } catch (err) {
      next(err);
    }
  },
);

// ── GET /api/v1/auth/me ───────────────────────────────────────────────────────
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const result = await query(
      `SELECT u.id, u.full_name, u.email, u.role, u.student_id, u.is_active,
              u.created_at, d.name AS department_name
       FROM users u
       LEFT JOIN departments d ON d.id = u.department_id
       WHERE u.id = $1`,
      [req.user.id],
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    return res.json({ user: result.rows[0] });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
