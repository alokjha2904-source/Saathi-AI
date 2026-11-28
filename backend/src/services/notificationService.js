const defaultDb = require('../config/database');

const NEARBY_NOTIFY_RADIUS_METERS = 2000;

/**
 * Persist a notification record for a user.
 */
async function createNotification(db, { userId, title, body, type = 'general', relatedReportId = null }) {
  const database = db || defaultDb;
  if (!userId || !title) return null;

  const result = await database.query(
    `INSERT INTO notifications (user_id, title, body, type, related_report_id)
     VALUES ($1, $2, $3, $4, $5)
     RETURNING *`,
    [userId, title, body || null, type, relatedReportId]
  );

  return result.rows[0] || null;
}

/**
 * Find citizens who previously reported issues within 2km and notify them of a new nearby hazard.
 */
async function notifyNearbyUsers(db, io, report) {
  const database = db || defaultDb;
  if (!report || !Number.isFinite(Number(report.latitude)) || !Number.isFinite(Number(report.longitude))) {
    return [];
  }

  const lat = Number(report.latitude);
  const lng = Number(report.longitude);

  const nearbyUsersResult = await database.query(
    `SELECT DISTINCT user_id
     FROM reports
     WHERE user_id IS NOT NULL
       AND ($3::uuid IS NULL OR user_id != $3)
       AND (
         6371000 * acos(
           LEAST(1.0, GREATEST(-1.0,
             cos(radians($1)) * cos(radians(latitude)) * cos(radians(longitude) - radians($2))
             + sin(radians($1)) * sin(radians(latitude))
           ))
         )
       ) <= $4`,
    [lat, lng, report.user_id || null, NEARBY_NOTIFY_RADIUS_METERS]
  );

  const created = [];
  const categoryLabel = String(report.category || 'hazard').replace(/_/g, ' ');
  const locationLabel = report.address || `${lat.toFixed(4)}, ${lng.toFixed(4)}`;

  for (const row of nearbyUsersResult.rows) {
    const notification = await createNotification(database, {
      userId: row.user_id,
      title: `Nearby ${categoryLabel} alert`,
      body: `A ${report.risk_category || 'new'} risk ${categoryLabel} issue was reported near ${locationLabel}.`,
      type: 'nearby_alert',
      relatedReportId: report.id,
    });

    if (notification) {
      created.push(notification);
      if (io) {
        io.to(`user:${row.user_id}`).emit('notification:new', notification);
      }
    }
  }

  return created;
}

module.exports = {
  createNotification,
  notifyNearbyUsers,
};
