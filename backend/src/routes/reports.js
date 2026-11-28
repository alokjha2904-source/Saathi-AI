const express = require('express');
const db = require('../config/database');
const { authenticateToken } = require('../middleware/auth');
const upload = require('../middleware/upload');
const aiService = require('../services/aiService');
const riskEngine = require('../services/riskEngine');
const duplicateDetector = require('../services/duplicateDetector');
const notificationService = require('../services/notificationService');

const router = express.Router();

const VALID_CATEGORIES = new Set([
  'pothole',
  'road_damage',
  'garbage',
  'open_manhole',
  'water_leakage',
  'streetlight',
]);

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * POST /api/reports
 * Submit a new civic infrastructure report with optional image/video, AI detection, risk scoring & duplicate check.
 */
router.post(
  '/',
  authenticateToken,
  upload.single('image'),
  upload.optimizeUploadedImage,
  async (req, res, next) => {
    try {
      const { category, description = '', latitude, longitude, address = null } = req.body;

      const lat = parseFloat(latitude);
      const lng = parseFloat(longitude);

      if (!category || !VALID_CATEGORIES.has(category)) {
        await upload.removeFileSafe(req.file?.path);
        return res.status(400).json({
          success: false,
          error: `Invalid or missing category. Allowed: ${Array.from(VALID_CATEGORIES).join(', ')}`,
        });
      }

      if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
        await upload.removeFileSafe(req.file?.path);
        return res.status(400).json({
          success: false,
          error: 'Valid latitude (-90..90) and longitude (-180..180) are required.',
        });
      }

      const imagePath = req.file ? req.file.path : null;
      const imageUrl = req.file ? `/uploads/${req.file.filename}` : null;

      // Run AI detection and image embedding in parallel if an image was uploaded
      const [detectResult, embedResult] = imagePath
        ? await Promise.all([
            aiService.detectImage(imagePath, category),
            aiService.embedImage(imagePath),
          ])
        : [
            { detections: [], mode: 'demo', disclaimer: 'No image attached.', count: 0, error: null },
            { embedding: null, mode: 'unavailable' },
          ];

      // Check for nearby duplicate candidates
      const dupResult = await duplicateDetector.checkDuplicate({
        latitude: lat,
        longitude: lng,
        category,
        imageEmbedding: embedResult.embedding,
        db,
      });

      // Calculate transparent rule-based risk score
      const riskResult = riskEngine.calculateRisk({
        category,
        description,
        duplicateCount: dupResult.nearbyReports.length,
        reportAgeHours: 0,
        ai_detections: detectResult.detections,
      });

      const inserted = await db.query(
        `INSERT INTO reports (
          user_id, category, description, status,
          risk_score, risk_category, risk_factors, recommended_action,
          latitude, longitude, address, image_url,
          ai_detections, ai_mode, image_embedding,
          duplicate_of, duplicate_probability
        ) VALUES (
          $1, $2, $3, 'reported',
          $4, $5, $6::jsonb, $7,
          $8, $9, $10, $11,
          $12::jsonb, $13, $14,
          $15, $16
        )
        RETURNING *`,
        [
          req.user.id,
          category,
          description,
          riskResult.score,
          riskResult.category,
          JSON.stringify(riskResult.factors),
          riskResult.recommendedAction,
          lat,
          lng,
          address,
          imageUrl,
          JSON.stringify(detectResult.detections || []),
          detectResult.mode || 'demo',
          embedResult.embedding ? JSON.stringify(embedResult.embedding) : null,
          dupResult.isDuplicate ? dupResult.suggestedParentId : null,
          dupResult.probability || 0,
        ]
      );

      const report = inserted.rows[0];

      // Log initial history entry
      await db.query(
        `INSERT INTO report_history (report_id, changed_by, old_status, new_status, remark)
         VALUES ($1, $2, NULL, 'reported', $3)`,
        [report.id, req.user.id, 'Report submitted']
      );

      // Notify submitting citizen and nearby reporters without failing report creation
      try {
        const userNotification = await notificationService.createNotification(db, {
          userId: req.user.id,
          title: 'Report submitted successfully',
          body: `Your ${category.replace(/_/g, ' ')} report has been logged with ${riskResult.category} risk (${riskResult.score}/100).`,
          type: 'report_submitted',
          relatedReportId: report.id,
        });

        if (req.io && userNotification) {
          req.io.to(`user:${req.user.id}`).emit('notification:new', userNotification);
        }

        await notificationService.notifyNearbyUsers(db, req.io, report);

        if (req.io) {
          req.io.emit('report:created', {
            id: report.id,
            category: report.category,
            status: report.status,
            risk_score: report.risk_score,
            risk_category: report.risk_category,
          });
        }
      } catch (notifyErr) {
        console.warn('[Reports] Notification dispatch failed:', notifyErr.message);
      }

      return res.status(201).json({
        success: true,
        report,
        duplicateCheck: dupResult,
      });
    } catch (err) {
      await upload.removeFileSafe(req.file?.path);
      return next(err);
    }
  }
);

/**
 * GET /api/reports
 * Paginated list of reports with optional status and category filters.
 */
router.get('/', authenticateToken, async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || '1', 10));
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '20', 10)));
    const offset = (page - 1) * limit;

    const conditions = [];
    const params = [];

    if (req.query.status) {
      params.push(req.query.status);
      conditions.push(`r.status = $${params.length}`);
    }
    if (req.query.category) {
      params.push(req.query.category);
      conditions.push(`r.category = $${params.length}`);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const countRes = await db.query(
      `SELECT COUNT(*)::int AS total FROM reports r ${whereClause}`,
      params
    );
    const total = countRes.rows[0]?.total || 0;

    const listParams = [...params, limit, offset];
    const listRes = await db.query(
      `SELECT r.*, u.name AS reporter_name, d.name AS department_name
       FROM reports r
       LEFT JOIN users u ON r.user_id = u.id
       LEFT JOIN departments d ON r.assigned_department = d.id
       ${whereClause}
       ORDER BY r.created_at DESC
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
 * GET /api/reports/my
 * Fetch reports filed by the current authenticated user, including status history.
 */
router.get('/my', authenticateToken, async (req, res, next) => {
  try {
    const result = await db.query(
      `SELECT r.*,
              d.name AS department_name,
              COALESCE(
                (
                  SELECT json_agg(
                    json_build_object(
                      'id', rh.id,
                      'old_status', rh.old_status,
                      'new_status', rh.new_status,
                      'remark', rh.remark,
                      'changed_by', rh.changed_by,
                      'created_at', rh.created_at
                    ) ORDER BY rh.created_at ASC
                  )
                  FROM report_history rh
                  WHERE rh.report_id = r.id
                ),
                '[]'::json
              ) AS report_history
       FROM reports r
       LEFT JOIN departments d ON r.assigned_department = d.id
       WHERE r.user_id = $1
       ORDER BY r.created_at DESC`,
      [req.user.id]
    );

    return res.json({
      success: true,
      reports: result.rows,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * GET /api/reports/nearby
 * Fetch reports within a Haversine radius (meters, default 5000), ordered by risk_score DESC.
 */
router.get('/nearby', authenticateToken, async (req, res, next) => {
  try {
    const lat = parseFloat(req.query.lat);
    const lng = parseFloat(req.query.lng);
    const radius = Math.min(50000, Math.max(50, parseFloat(req.query.radius || '5000')));

    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      return res.status(400).json({
        success: false,
        error: 'Valid lat and lng query parameters are required.',
      });
    }

    const result = await db.query(
      `SELECT * FROM (
         SELECT r.*,
                u.name AS reporter_name,
                d.name AS department_name,
                ROUND((
                  6371000 * acos(
                    LEAST(1.0, GREATEST(-1.0,
                      cos(radians($1)) * cos(radians(r.latitude)) * cos(radians(r.longitude) - radians($2))
                      + sin(radians($1)) * sin(radians(r.latitude))
                    ))
                  )
                )::numeric, 1)::float AS distance
         FROM reports r
         LEFT JOIN users u ON r.user_id = u.id
         LEFT JOIN departments d ON r.assigned_department = d.id
       ) AS sub
       WHERE sub.distance <= $3
       ORDER BY sub.risk_score DESC, sub.distance ASC`,
      [lat, lng, radius]
    );

    return res.json({
      success: true,
      reports: result.rows,
      count: result.rows.length,
    });
  } catch (err) {
    return next(err);
  }
});

/**
 * POST /api/reports/:id/analyze-image
 * Pre-analysis endpoint: runs AI detection and embedding without saving a report to DB.
 */
router.post(
  '/:id/analyze-image',
  authenticateToken,
  upload.single('image'),
  upload.optimizeUploadedImage,
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'An image file is required under field name "image".',
        });
      }

      const categoryHint = req.body?.category || req.query?.category || null;
      const [detectResult, embedResult] = await Promise.all([
        aiService.detectImage(req.file.path, categoryHint),
        aiService.embedImage(req.file.path),
      ]);

      await upload.removeFileSafe(req.file.path);

      return res.json({
        success: true,
        detections: detectResult.detections,
        mode: detectResult.mode,
        disclaimer: detectResult.disclaimer,
        count: detectResult.count,
        embedding: embedResult.embedding,
        embedding_mode: embedResult.mode,
        error: detectResult.error,
      });
    } catch (err) {
      await upload.removeFileSafe(req.file?.path);
      return next(err);
    }
  }
);

/**
 * POST /api/reports/:id/resolve-image
 * Upload after-repair photo and compare against original before image via AI microservice.
 */
router.post(
  '/:id/resolve-image',
  authenticateToken,
  upload.single('image'),
  upload.optimizeUploadedImage,
  async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!UUID_REGEX.test(id)) {
        await upload.removeFileSafe(req.file?.path);
        return res.status(400).json({
          success: false,
          error: 'Invalid report ID format.',
        });
      }

      if (!req.file) {
        return res.status(400).json({
          success: false,
          error: 'A resolution image file is required under field name "image".',
        });
      }

      const existing = await db.query('SELECT * FROM reports WHERE id = $1', [id]);
      if (existing.rows.length === 0) {
        await upload.removeFileSafe(req.file.path);
        return res.status(404).json({
          success: false,
          error: 'Report not found.',
        });
      }

      const report = existing.rows[0];
      const resolvedImageUrl = `/uploads/${req.file.filename}`;
      const beforePath = upload.resolveUploadPath(report.image_url);

      const comparison = await aiService.compareResolution(beforePath, req.file.path);

      const updated = await db.query(
        `UPDATE reports
         SET resolved_image_url = $1,
             resolution_score = $2,
             resolution_verdict = $3,
             updated_at = NOW()
         WHERE id = $4
         RETURNING *`,
        [
          resolvedImageUrl,
          Math.round(Number(comparison.improvement_score) || 0),
          comparison.verdict || 'inconclusive',
          id,
        ]
      );

      return res.json({
        success: true,
        report: updated.rows[0],
        comparison,
      });
    } catch (err) {
      await upload.removeFileSafe(req.file?.path);
      return next(err);
    }
  }
);

/**
 * GET /api/reports/:id
 * Full report details including user info, history timeline, and department info.
 */
router.get('/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!UUID_REGEX.test(id)) {
      return res.status(400).json({
        success: false,
        error: 'Invalid report ID format.',
      });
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
      return res.status(404).json({
        success: false,
        error: 'Report not found.',
      });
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
          ? {
              id: row.user_id,
              name: row.user_name,
              email: row.user_email,
              phone: row.user_phone,
            }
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

module.exports = router;
