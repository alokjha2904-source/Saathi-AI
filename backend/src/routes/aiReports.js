const express = require('express');
const db = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const reportGenerator = require('../services/reportGenerator');

const router = express.Router();

router.use(authenticateToken, requireAdmin);

/**
 * GET /api/ai-reports/weekly
 * Gather last 7 days DB stats and generate an executive briefing (AWS Bedrock or local template).
 */
router.get('/weekly', async (_req, res, next) => {
  try {
    const [summaryRes, categoryRes, areaRes, resolutionRes] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*)::int AS total_reports,
          COUNT(*) FILTER (WHERE risk_category = 'critical')::int AS critical_count,
          COUNT(*) FILTER (WHERE status = 'resolved')::int AS resolved_count
        FROM reports
        WHERE created_at >= NOW() - INTERVAL '7 days'
      `),
      db.query(`
        SELECT category, COUNT(*)::int AS count
        FROM reports
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY category
        ORDER BY count DESC
      `),
      db.query(`
        SELECT ROUND(latitude::numeric, 2)::float AS lat,
               ROUND(longitude::numeric, 2)::float AS lng,
               MAX(address) AS area,
               COUNT(*)::int AS count
        FROM reports
        WHERE created_at >= NOW() - INTERVAL '7 days'
        GROUP BY ROUND(latitude::numeric, 2), ROUND(longitude::numeric, 2)
        ORDER BY count DESC
        LIMIT 5
      `),
      db.query(`
        SELECT COALESCE(
          ROUND(AVG(EXTRACT(EPOCH FROM (updated_at - created_at)) / 86400.0)::numeric, 2),
          0
        )::float AS avg_days
        FROM reports
        WHERE status = 'resolved'
          AND created_at >= NOW() - INTERVAL '7 days'
      `),
    ]);

    const summary = summaryRes.rows[0] || {};
    const data = {
      totalReports: summary.total_reports || 0,
      criticalCount: summary.critical_count || 0,
      resolvedCount: summary.resolved_count || 0,
      categoryBreakdown: categoryRes.rows,
      topAreas: areaRes.rows,
      avgResolutionDays: resolutionRes.rows[0]?.avg_days || 0,
    };

    const generated = await reportGenerator.generateWeeklyReport(data);

    return res.json({
      success: true,
      ...generated,
      data,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/ai-reports/critical
 * Generate a critical hazard triage summary from active critical reports.
 */
router.get('/critical', async (_req, res, next) => {
  try {
    const [reportsRes, categoryRes] = await Promise.all([
      db.query(`
        SELECT id, category, description, status, risk_score, risk_category,
               recommended_action, latitude, longitude, address, created_at
        FROM reports
        WHERE risk_category = 'critical'
          AND status NOT IN ('resolved', 'rejected')
        ORDER BY risk_score DESC, created_at DESC
        LIMIT 25
      `),
      db.query(`
        SELECT category, COUNT(*)::int AS count
        FROM reports
        WHERE risk_category = 'critical'
          AND status NOT IN ('resolved', 'rejected')
        GROUP BY category
        ORDER BY count DESC
      `),
    ]);

    const data = {
      totalCritical: reportsRes.rows.length,
      byCategory: categoryRes.rows,
      criticalReports: reportsRes.rows,
    };

    const generated = await reportGenerator.generateCriticalSummary(data);

    return res.json({
      success: true,
      ...generated,
      data,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/ai-reports/area/:area
 * Generate an area-specific infrastructure assessment matching address ILIKE %area%.
 */
router.get('/area/:area', async (req, res, next) => {
  try {
    const area = String(req.params.area || '').trim();
    if (!area) {
      return res.status(400).json({
        success: false,
        error: 'Area parameter is required.',
      });
    }

    const pattern = `%${area}%`;

    const [reportsRes, categoryRes] = await Promise.all([
      db.query(
        `SELECT id, category, description, status, risk_score, risk_category,
                latitude, longitude, address, created_at
         FROM reports
         WHERE address ILIKE $1
         ORDER BY risk_score DESC, created_at DESC
         LIMIT 50`,
        [pattern]
      ),
      db.query(
        `SELECT category, COUNT(*)::int AS count
         FROM reports
         WHERE address ILIKE $1
         GROUP BY category
         ORDER BY count DESC`,
        [pattern]
      ),
    ]);

    const rows = reportsRes.rows;
    const data = {
      totalReports: rows.length,
      resolvedCount: rows.filter((r) => r.status === 'resolved').length,
      criticalCount: rows.filter((r) => r.risk_category === 'critical').length,
      categoryBreakdown: categoryRes.rows,
      reports: rows,
    };

    const generated = await reportGenerator.generateAreaReport(data, area);

    return res.json({
      success: true,
      area,
      ...generated,
      data,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
