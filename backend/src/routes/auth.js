const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { body, validationResult } = require('express-validator');
const db = require('../config/database');
const { authenticateToken, getJwtSecret } = require('../middleware/auth');

const router = express.Router();

function signToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
    },
    getJwtSecret(),
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function sanitizeUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    role: row.role,
    avatar_url: row.avatar_url,
    is_active: row.is_active,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

/**
 * POST /api/auth/register
 * Register a new citizen account.
 */
router.post(
  '/register',
  [
    body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 255 }),
    body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('phone').optional({ nullable: true }).trim().isLength({ max: 20 }),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: errors.array()[0].msg,
          errors: errors.array(),
        });
      }

      const { name, email, password, phone = null } = req.body;

      const existing = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [email]);
      if (existing.rows.length > 0) {
        return res.status(409).json({
          success: false,
          error: 'An account with this email already exists.',
        });
      }

      const passwordHash = await bcrypt.hash(password, 10);

      const inserted = await db.query(
        `INSERT INTO users (name, email, password_hash, phone, role)
         VALUES ($1, $2, $3, $4, 'citizen')
         RETURNING id, name, email, phone, role, avatar_url, is_active, created_at, updated_at`,
        [name, email.toLowerCase(), passwordHash, phone]
      );

      const user = sanitizeUser(inserted.rows[0]);
      const token = signToken(user);

      return res.status(201).json({
        success: true,
        token,
        user,
      });
    } catch (err) {
      return next(err);
    }
  }
);

/**
 * POST /api/auth/login
 * Authenticate an existing citizen or admin user.
 */
router.post(
  '/login',
  [
    body('email').trim().isEmail().withMessage('Valid email is required').normalizeEmail(),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: errors.array()[0].msg,
        });
      }

      const { email, password } = req.body;

      const result = await db.query(
        `SELECT id, name, email, password_hash, phone, role, avatar_url, is_active, created_at, updated_at
         FROM users
         WHERE LOWER(email) = LOWER($1)`,
        [email]
      );

      if (result.rows.length === 0) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email or password.',
        });
      }

      const userRow = result.rows[0];
      if (userRow.is_active === false) {
        return res.status(403).json({
          success: false,
          error: 'Account is deactivated. Contact administrator.',
        });
      }

      const passwordValid = await bcrypt.compare(password, userRow.password_hash);
      if (!passwordValid) {
        return res.status(401).json({
          success: false,
          error: 'Invalid email or password.',
        });
      }

      const user = sanitizeUser(userRow);
      const token = signToken(user);

      return res.json({
        success: true,
        token,
        user,
      });
    } catch (err) {
      return next(err);
    }
  }
);

/**
 * GET /api/auth/profile
 * Fetch authenticated user profile and total submitted reports count.
 */
router.get('/profile', authenticateToken, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT u.id, u.name, u.email, u.phone, u.role, u.avatar_url, u.is_active, u.created_at, u.updated_at,
              COUNT(r.id)::int AS report_count
       FROM users u
       LEFT JOIN reports r ON r.user_id = u.id
       WHERE u.id = $1
       GROUP BY u.id`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'User not found.',
      });
    }

    const row = result.rows[0];
    return res.json({
      success: true,
      user: {
        ...sanitizeUser(row),
        report_count: row.report_count,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PUT /api/auth/profile
 * Update name, phone, avatar_url, or fcm_token for the authenticated user.
 */
router.put(
  '/profile',
  authenticateToken,
  [
    body('name').optional().trim().notEmpty().withMessage('Name cannot be empty').isLength({ max: 255 }),
    body('phone').optional({ nullable: true }).trim().isLength({ max: 20 }),
    body('avatar_url').optional({ nullable: true }).trim().isLength({ max: 2048 }),
    body('fcm_token').optional({ nullable: true }).trim(),
  ],
  async (req, res, next) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          success: false,
          error: errors.array()[0].msg,
        });
      }

      const updates = [];
      const values = [];

      if (req.body.name !== undefined) {
        values.push(req.body.name);
        updates.push(`name = $${values.length}`);
      }
      if (req.body.phone !== undefined) {
        values.push(req.body.phone);
        updates.push(`phone = $${values.length}`);
      }
      if (req.body.avatar_url !== undefined) {
        values.push(req.body.avatar_url);
        updates.push(`avatar_url = $${values.length}`);
      }
      if (req.body.fcm_token !== undefined) {
        values.push(req.body.fcm_token);
        updates.push(`fcm_token = $${values.length}`);
      }

      if (updates.length === 0) {
        return res.status(400).json({
          success: false,
          error: 'No profile fields provided for update.',
        });
      }

      updates.push('updated_at = NOW()');
      values.push(req.user.id);

      const result = await db.query(
        `UPDATE users
         SET ${updates.join(', ')}
         WHERE id = $${values.length}
         RETURNING id, name, email, phone, role, avatar_url, is_active, created_at, updated_at`,
        values
      );

      if (result.rows.length === 0) {
        return res.status(404).json({
          success: false,
          error: 'User not found.',
        });
      }

      return res.json({
        success: true,
        user: sanitizeUser(result.rows[0]),
      });
    } catch (err) {
      return next(err);
    }
  }
);

module.exports = router;
