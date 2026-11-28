const express = require('express');
const db = require('../config/database');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const notificationService = require('../services/notificationService');

const router = express.Router();

const VALID_STATUSES = [
  'reported',
  'under_verification',
  'assigned',
  'in_progress',
  'resolved',
  'rejected',
];

const VALID_CATEGORIES = [
  'pothole',
  'road_damage',
  'garbage',
  'open_manhole',
  'water_leakage',
  'streetlight',
];

const ALLOWED_SORT_FIELDS = {
  created_at: 'r.created_at',
  risk_score: 'r.risk_score',
  status: 'r.status',
};

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

router.use(authenticateToken, requireAdmin);

/**
 * GET /api/admin/reports
 * Full admin report listing with search, filtering, sorting, and pagination.
 */
router.get('/reports', async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const { q, status, category, risk_category, date_from, date_to, assigned_department, sort, order } =
      req.query;

    const conditions = [];
    const params = [];

    if (q && String(q).trim()) {
      params.push(`%${String(q).trim()}%`);
      conditions.push(`(r.description ILIKE $${params.length} OR r.address ILIKE $${params.length})`);
    }
    if (status) {
      params.push(status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (category) {
      params.push(category);
      conditions.push(`r.category = $${params.length}`);
    }
    if (risk_category) {
      params.push(risk_category);
      conditions.push(`r.risk_category = $${params.length}`);
    }
    if (date_from) {
      params.push(date_from);
      conditions.push(`r.created_at >= $${params.length}::timestamptz`);
    }
    if (date_to) {
      params.push(date_to);
      conditions.push(`r.created_at <= $${params.length}::timestamptz`);
    }
    if (assigned_department && UUID_REGEX.test(assigned_department)) {
      params.push(assigned_department);
      conditions.push(`r.assigned_department = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const sortColumn = ALLOWED_SORT_FIELDS[sort] || 'r.created_at';
    const sortDir = String(order || 'desc').toLowerCase() === 'asc' ? 'ASC' : 'DESC';

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM reports r ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listParams = [...params, limit, offset];
    const listRes = await db.query(
      `SELECT r.*,
              u.name AS user_name,
              u.email AS user_email,
              d.name AS department_name
       FROM reports r
       LEFT JOIN users u ON r.user_id = u.id
       LEFT JOIN departments d ON r.assigned_department = d.id
       ${whereClause}
       ORDER BY ${sortColumn} ${sortDir}
       LIMIT $${listParams.length - 1} OFFSET $${listParams.length}`,
      listParams
    );

    return res.json({
      success: true,
      reports: listRes.rows,
      total,
      page,
      limit,
      pages: Math.ceil(total / limit) || 1,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/admin/stats
 * Aggregate report dashboard statistics.
 */
router.get('/stats', async (_req, res, next) => {
  try {
    const [totalsRes, statusRes, categoryRes, avgRes] = await Promise.all([
      db.query(`
        SELECT
          COUNT(*)::int AS total_reports,
          COUNT(*) FILTER (WHERE risk_category = 'critical')::int AS critical_count
        FROM reports
      `),
      db.query(`SELECT status, COUNT(*)::int AS count FROM reports GROUP BY status`),
      db.query(`SELECT category, COUNT(*)::int AS count FROM reports GROUP BY category`),
      db.query(`
        SELECT
          ROUND(
            AVG(EXTRACT(EPOCH FROM (COALESCE(rh.resolved_at, r.updated_at) - r.created_at)) / 3600.0)::numeric,
            2
          )::float AS avg_resolution_hours
        FROM reports r
        LEFT JOIN (
          SELECT report_id, MAX(created_at) AS resolved_at
          FROM report_history
          WHERE new_status = 'resolved'
          GROUP BY report_id
        ) rh ON rh.report_id = r.id
        WHERE r.status = 'resolved'
      `),
    ]);

    const byStatus = Object.fromEntries(VALID_STATUSES.map((s) => [s, 0]));
    for (const row of statusRes.rows) {
      byStatus[row.status] = row.count;
    }

    const byCategory = Object.fromEntries(VALID_CATEGORIES.map((c) => [c, 0]));
    for (const row of categoryRes.rows) {
      byCategory[row.category] = row.count;
    }

    const avgHours = avgRes.rows[0]?.avg_resolution_hours || 0;
    const avgDays = Math.round((avgHours / 24) * 100) / 100;

    return res.json({
      success: true,
      total_reports: totalsRes.rows[0]?.total_reports || 0,
      critical_count: totalsRes.rows[0]?.critical_count || 0,
      by_status: byStatus,
      by_category: byCategory,
      avg_resolution_hours: avgHours,
      avg_resolution_days: avgDays,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/admin/duplicates
 * Return suspected duplicate clusters where duplicate_probability > 0.5 grouped by duplicate_of.
 */
router.get('/duplicates', async (_req, res, next) => {
  try {
    const dupRes = await db.query(
      `SELECT r.*, u.name AS user_name
       FROM reports r
       LEFT JOIN users u ON r.user_id = u.id
       WHERE r.duplicate_probability > 0.5
       ORDER BY r.duplicate_probability DESC, r.created_at DESC`
    );

    const parentIds = Array.from(
      new Set(dupRes.rows.map((r) => r.duplicate_of).filter(Boolean))
    );

    let parentsById = {};
    if (parentIds.length > 0) {
      const parentRes = await db.query(
        `SELECT r.*, u.name AS user_name
         FROM reports r
         LEFT JOIN users u ON r.user_id = u.id
         WHERE r.id = ANY($1::uuid[])`,
        [parentIds]
      );
      parentsById = Object.fromEntries(parentRes.rows.map((p) => [p.id, p]));
    }

    const clusterMap = new Map();
    for (const row of dupRes.rows) {
      const key = row.duplicate_of || 'unlinked';
      if (!clusterMap.has(key)) {
        clusterMap.set(key, {
          parent_id: row.duplicate_of,
          parent: row.duplicate_of ? parentsById[row.duplicate_of] || null : null,
          duplicates: [],
          max_probability: 0,
        });
      }
      const cluster = clusterMap.get(key);
      cluster.duplicates.push(row);
      cluster.max_probability = Math.max(cluster.max_probability, Number(row.duplicate_probability) || 0);
    }

    const clusters = Array.from(clusterMap.values()).map((c) => ({
      ...c,
      count: c.duplicates.length,
    }));

    return res.json({
      success: true,
      clusters,
      total_duplicates: dupRes.rows.length,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/admin/departments
 * List all municipal departments.
 */
router.get('/departments', async (_req, res, next) => {
  try {
    const result = await db.query('SELECT * FROM departments ORDER BY name ASC');
    return res.json({
      success: true,
      departments: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/admin/reports/:id
 * Full report details for admin inspection.
 */
router.get('/reports/:id', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ success: false, error: 'Invalid report ID format.' });
    }

    const reportRes = await db.query(
      `SELECT r.*,
              u.name AS user_name,
              u.email AS user_email,
              u.phone AS user_phone,
              d.name AS department_name,
              d.type AS department_type,
              d.contact_email AS department_email,
              d.contact_phone AS department_phone
       FROM reports r
       LEFT JOIN users u ON r.user_id = u.id
       LEFT JOIN departments d ON r.assigned_department = d.id
       WHERE r.id = $1`,
      [id]
    );

    if (reportRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Report not found.' });
    }

    const historyRes = await db.query(
      `SELECT rh.*, u.name AS changed_by_name, u.role AS changed_by_role
       FROM report_history rh
       LEFT JOIN users u ON rh.changed_by = u.id
       WHERE rh.report_id = $1
       ORDER BY rh.created_at ASC`,
      [id]
    );

    const row = reportRes.rows[0];
    return res.json({
      success: true,
      report: {
        ...row,
        user: row.user_id
          ? { id: row.user_id, name: row.user_name, email: row.user_email, phone: row.user_phone }
          : null,
        department: row.assigned_department
          ? {
              id: row.assigned_department,
              name: row.department_name,
              type: row.department_type,
              contact_email: row.department_email,
              contact_phone: row.department_phone,
            }
          : null,
        history: historyRes.rows,
      },
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/reports/:id/status
 * Update report status, remarks, and assigned department.
 */
router.patch('/reports/:id/status', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ success: false, error: 'Invalid report ID format.' });
    }

    const { status, remarks = null, assigned_department = null } = req.body;

    if (!status || !VALID_STATUSES.includes(status)) {
      return res.status(400).json({
        success: false,
        error: `Invalid status. Allowed values: ${VALID_STATUSES.join(', ')}`,
      });
    }

    if (assigned_department && !UUID_REGEX.test(assigned_department)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid assigned_department UUID.',
      });
    }

    const existingRes = await db.query('SELECT * FROM reports WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Report not found.' });
    }

    const existing = existingRes.rows[0];
    const nextDepartment = assigned_department || existing.assigned_department;
    const nextRemarks = remarks !== null && remarks !== undefined ? remarks : existing.admin_remarks;

    const updatedRes = await db.query(
      `UPDATE reports
       SET status = $1,
           admin_remarks = $2,
           assigned_department = $3,
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [status, nextRemarks, nextDepartment, id]
    );

    const updated = updatedRes.rows[0];

    await db.query(
      `INSERT INTO report_history (report_id, changed_by, old_status, new_status, remark)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, req.user.id, existing.status, status, remarks || `Status updated to ${status}`]
    );

    if (existing.user_id) {
      try {
        const notification = await notificationService.createNotification(db, {
          userId: existing.user_id,
          title: 'Report status updated',
          body: `Your ${existing.category.replace(/_/g, ' ')} report status changed from "${existing.status}" to "${status}".${remarks ? ` Note: ${remarks}` : ''}`,
          type: 'status_update',
          relatedReportId: id,
        });

        if (req.io && notification) {
          req.io.to(`user:${existing.user_id}`).emit('notification:new', notification);
        }
      } catch (notifyErr) {
        console.warn('[Admin] Failed to notify user on status update:', notifyErr.message);
      }
    }

    if (req.io) {
      req.io.emit('report:updated', {
        id,
        status: updated.status,
        old_status: existing.status,
        assigned_department: updated.assigned_department,
        updated_at: updated.updated_at,
      });
    }

    return res.json({
      success: true,
      report: updated,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * PATCH /api/admin/reports/:id/verify-resolution
 * Approve or reject a resolution photo verification.
 */
router.patch('/reports/:id/verify-resolution', async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({ success: false, error: 'Invalid report ID format.' });
    }

    const { approved, remarks = null } = req.body;
    if (typeof approved !== 'boolean') {
      return res.status(400).json({
        success: false,
        error: 'Boolean field "approved" is required.',
      });
    }

    const existingRes = await db.query('SELECT * FROM reports WHERE id = $1', [id]);
    if (existingRes.rows.length === 0) {
      return res.status(404).json({ success: false, error: 'Report not found.' });
    }

    const existing = existingRes.rows[0];
    const newStatus = approved ? 'resolved' : 'in_progress';
    const historyRemark =
      remarks || (approved ? 'Resolution verified and approved by admin.' : 'Resolution rejected; returned to in_progress.');

    const updatedRes = await db.query(
      `UPDATE reports
       SET resolution_verified = $1,
           status = $2,
           admin_remarks = COALESCE($3, admin_remarks),
           updated_at = NOW()
       WHERE id = $4
       RETURNING *`,
      [approved, newStatus, remarks, id]
    );

    const updated = updatedRes.rows[0];

    await db.query(
      `INSERT INTO report_history (report_id, changed_by, old_status, new_status, remark)
       VALUES ($1, $2, $3, $4, $5)`,
      [id, req.user.id, existing.status, newStatus, historyRemark]
    );

    if (existing.user_id) {
      try {
        const notification = await notificationService.createNotification(db, {
          userId: existing.user_id,
          title: approved ? 'Issue resolution verified' : 'Resolution requires rework',
          body: approved
            ? `Your reported ${existing.category.replace(/_/g, ' ')} issue has been verified and marked resolved.`
            : `Repair verification for your ${existing.category.replace(/_/g, ' ')} report was rejected and returned to work queue.${remarks ? ` Note: ${remarks}` : ''}`,
          type: 'resolution_verification',
          relatedReportId: id,
        });

        if (req.io && notification) {
          req.io.to(`user:${existing.user_id}`).emit('notification:new', notification);
        }
      } catch (notifyErr) {
        console.warn('[Admin] Failed to notify user on verify-resolution:', notifyErr.message);
      }
    }

    if (req.io) {
      req.io.emit('report:updated', {
        id,
        status: updated.status,
        resolution_verified: updated.resolution_verified,
        updated_at: updated.updated_at,
      });
    }

    return res.json({
      success: true,
      report: updated,
    });
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
