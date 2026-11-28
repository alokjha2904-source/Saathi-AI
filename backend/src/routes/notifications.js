const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');

const router = express.Router();

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.use(authenticateToken);

/**
 * GET /api/notifications
 * Get user's notifications with unread items first (limit 20).
 */
router.get('/', async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT *
       FROM notifications
       WHERE user_id = $1
       ORDER BY is_read ASC, created_at DESC
       LIMIT 20`,
      [req.user.id]
    );

    return res.json({
      success: true,
      notifications: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/notifications/unread-count
 * Get count of unread notifications for the authenticated user.
 */
router.get('/unread-count', async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT COUNT(*)::int AS count
       FROM notifications
       WHERE user_id = $1 AND is_read = false`,
      [req.user.id]
    );

    return res.json({
      success: true,
      count: result.rows[0]?.count || 0,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications for the current user as read.
 */
router.patch('/read-all', async (req, res, next) => {
  try {
    const result = await db.query(
      `UPDATE notifications
       SET is_read = true
       WHERE user_id = $1 AND is_read = false`,
      [req.user.id]
    );

    return res.json({
      success: true,
      updated: result.rowCount,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/notifications/:id/read
 * Mark a single notification as read.
 */
router.patch('/:id/read', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid notification ID format.',
      });
    }

    const result = await db.query(
      `UPDATE notifications
       SET is_read = true
       WHERE id = $1 AND user_id = $2
       RETURNING *`,
      [id, req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({
        success: false,
        error: 'Notification not found.',
      });
    }

    return res.json({
      success: true,
      notification: result.rows[0],
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
