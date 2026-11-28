const express = require('express');
const db = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

const router = express.Router();

router.use(authenticateToken, requireAdmin);

/**
 * GET /api/analytics/category-distribution
 */
router.get('/category-distribution', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT category, COUNT(*)::int AS count
       FROM reports
       GROUP BY category
       ORDER BY count DESC`
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/analytics/monthly-trends
 */
router.get('/monthly-trends', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT DATE_TRUNC('month', created_at) AS month,
              COUNT(*)::int AS filed,
              SUM(CASE WHEN status = 'resolved' THEN 1 ELSE 0 END)::int AS resolved
       FROM reports
       WHERE created_at > NOW() - INTERVAL '6 months'
       GROUP BY month
       ORDER BY month ASC`
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/analytics/area-distribution
 * Group reports into ~1km grid cells (2 decimal places lat/lng), returning top 15 hotspots.
 */
router.get('/area-distribution', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT ROUND(latitude::numeric, 2)::float AS lat,
              ROUND(longitude::numeric, 2)::float AS lng,
              COUNT(*)::int AS count,
              MAX(address) AS sample_address,
              ROUND(AVG(risk_score)::numeric, 1)::float AS avg_risk_score
       FROM reports
       GROUP BY ROUND(latitude::numeric, 2), ROUND(longitude::numeric, 2)
       ORDER BY count DESC, avg_risk_score DESC
       LIMIT 15`
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/analytics/resolution-performance
 * Average days to resolve per month over the last 6 months.
 */
router.get('/resolution-performance', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT DATE_TRUNC('month', r.created_at) AS month,
              COUNT(*)::int AS resolved_count,
              ROUND(
                AVG(EXTRACT(EPOCH FROM (COALESCE(rh.resolved_at, r.updated_at) - r.created_at)) / 86400.0)::numeric,
                2
              )::float AS avg_days
       FROM reports r
       LEFT JOIN (
         SELECT report_id, MAX(created_at) AS resolved_at
         FROM report_history
         WHERE new_status = 'resolved'
         GROUP BY report_id
       ) rh ON rh.report_id = r.id
       WHERE r.status = 'resolved'
         AND r.created_at > NOW() - INTERVAL '6 months'
       GROUP BY month
       ORDER BY month ASC`
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/analytics/risk-distribution
 */
router.get('/risk-distribution', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT risk_category, COUNT(*)::int AS count
       FROM reports
       GROUP BY risk_category
       ORDER BY count DESC`
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/analytics/department-performance
 */
router.get('/department-performance', async (_req, res, next) => {
  try {
    const result = await db.query(
      `SELECT d.id,
              d.name,
              d.type,
              COUNT(r.id)::int AS assigned,
              SUM(CASE WHEN r.status = 'resolved' THEN 1 ELSE 0 END)::int AS resolved
       FROM departments d
       LEFT JOIN reports r ON r.assigned_department = d.id
       GROUP BY d.id, d.name, d.type
       ORDER BY assigned DESC, d.name ASC`
    );

    return res.json({
      success: true,
      data: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
