/**
 * Duplicate detection using GPS proximity + category matching.
 * Image embedding similarity is incorporated when embeddings are available.
 * NOTE: Does NOT auto-merge reports. Returns probability for admin review.
 */

const defaultDb = require('../config/database');

const SEARCH_RADIUS_METERS = 150;

/**
 * Compute great-circle Haversine distance between two WGS84 coordinates in meters.
 */
function getDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Compute cosine similarity between two numeric vectors clamped to [0, 1].
 */
function cosineSimilarity(vecA, vecB) {
  if (!Array.isArray(vecA) || !Array.isArray(vecB) || vecA.length === 0 || vecA.length !== vecB.length) {
    return null;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < vecA.length; i += 1) {
    const a = Number(vecA[i]) || 0;
    const b = Number(vecB[i]) || 0;
    dot += a * b;
    normA += a * a;
    normB += b * b;
  }

  if (normA === 0 || normB === 0) return 0;
  const sim = dot / (Math.sqrt(normA) * Math.sqrt(normB));
  return Math.max(0, Math.min(1, sim));
}

function parseEmbedding(raw) {
  if (!raw) return null;
  if (Array.isArray(raw)) return raw;
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : null;
    } catch (_err) {
      return null;
    }
  }
  return null;
}

/**
 * Check if a newly submitted report is a likely duplicate of an existing report.
 */
async function checkDuplicate({
  latitude,
  longitude,
  category,
  imageEmbedding = null,
  db = defaultDb,
  excludeReportId = null,
}) {
  const lat = Number(latitude);
  const lng = Number(longitude);

  if (!Number.isFinite(lat) || !Number.isFinite(lng) || !category) {
    return {
      isDuplicate: false,
      probability: 0,
      suggestedParentId: null,
      nearbyReports: [],
    };
  }

  const params = [lat, lng, category, SEARCH_RADIUS_METERS];
  let excludeClause = '';
  if (excludeReportId) {
    params.push(excludeReportId);
    excludeClause = `AND id != $${params.length}`;
  }

  const sql = `
    SELECT id, category, description, status, latitude, longitude, address,
           image_url, image_embedding, risk_score, created_at
    FROM reports
    WHERE category = $3
      AND duplicate_of IS NULL
      AND status != 'rejected'
      AND created_at > NOW() - INTERVAL '30 days'
      ${excludeClause}
      AND (
        6371000 * acos(
          LEAST(1.0, GREATEST(-1.0,
            cos(radians($1)) * cos(radians(latitude)) * cos(radians(longitude) - radians($2))
            + sin(radians($1)) * sin(radians(latitude))
          ))
        )
      ) <= $4
  `;

  const nearby = await db.query(sql, params);

  if (!nearby.rows || nearby.rows.length === 0) {
    return {
      isDuplicate: false,
      probability: 0,
      suggestedParentId: null,
      nearbyReports: [],
    };
  }

  const queryVec = parseEmbedding(imageEmbedding);

  const candidates = nearby.rows.map((row) => {
    const distance = getDistanceMeters(lat, lng, Number(row.latitude), Number(row.longitude));
    const gpsScore = Math.max(0, 1 - distance / SEARCH_RADIUS_METERS);
    const candidateVec = parseEmbedding(row.image_embedding);
    const visualSimilarity = queryVec && candidateVec ? cosineSimilarity(queryVec, candidateVec) : null;

    // GPS contributes 70% weight; visual embedding similarity contributes 30% when available
    const probability =
      visualSimilarity !== null ? gpsScore * 0.7 + visualSimilarity * 0.3 : gpsScore * 0.7;

    return {
      id: row.id,
      category: row.category,
      description: row.description,
      status: row.status,
      latitude: row.latitude,
      longitude: row.longitude,
      address: row.address,
      image_url: row.image_url,
      risk_score: row.risk_score,
      created_at: row.created_at,
      distance: Math.round(distance * 10) / 10,
      gpsScore: parseFloat(gpsScore.toFixed(3)),
      visualSimilarity: visualSimilarity !== null ? parseFloat(visualSimilarity.toFixed(3)) : null,
      probability: parseFloat(probability.toFixed(2)),
    };
  });

  candidates.sort((a, b) => b.probability - a.probability || a.distance - b.distance);

  const best = candidates[0];
  const isDuplicate = best.probability > 0.5;

  return {
    isDuplicate,
    probability: best.probability,
    suggestedParentId: best.id,
    nearbyReports: candidates.slice(0, 3),
  };
}

module.exports = {
  getDistanceMeters,
  cosineSimilarity,
  checkDuplicate,
};
