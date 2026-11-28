/**
 * CivicEye AI — Rule-Based Risk Scoring Engine
 * This is a transparent weighted algorithm, NOT a machine learning model.
 */

const CATEGORY_BASE_SCORES = {
  open_manhole: 88,
  pothole: 68,
  road_damage: 62,
  water_leakage: 52,
  streetlight: 48,
  garbage: 38,
};

const DANGER_KEYWORDS = [
  'accident',
  'danger',
  'emergency',
  'injury',
  'fall',
  'flood',
  'collapse',
];

/**
 * Calculate a deterministic, explainable 0-100 risk score for a civic report.
 */
function calculateRisk({
  category,
  description = '',
  duplicateCount = 0,
  reportAgeHours = 0,
  ai_detections = [],
}) {
  const factors = [];

  // Base score by category
  let score = CATEGORY_BASE_SCORES[category] || 50;
  factors.push({
    factor: 'Category severity',
    contribution: score,
    reason: `${category || 'unknown'} has base risk of ${score}`,
  });

  // Duplicate reports boost (more citizen reports validate public hazard)
  if (duplicateCount > 0) {
    const boost = Math.min(duplicateCount * 3, 15);
    score += boost;
    factors.push({
      factor: 'Multiple reports',
      contribution: boost,
      reason: `${duplicateCount} additional citizens reported same issue`,
    });
  }

  // Age boost (unresolved issues worsen over time)
  if (reportAgeHours > 720) {
    // > 30 days
    score += 15;
    factors.push({
      factor: 'Issue age',
      contribution: 15,
      reason: 'Issue unresolved for over 30 days',
    });
  } else if (reportAgeHours > 168) {
    // > 7 days
    score += 8;
    factors.push({
      factor: 'Issue age',
      contribution: 8,
      reason: 'Issue unresolved for over 7 days',
    });
  }

  // Description keyword detection
  const lowerDesc = typeof description === 'string' ? description.toLowerCase() : '';
  const foundKeywords = DANGER_KEYWORDS.filter((word) => lowerDesc.includes(word));
  if (foundKeywords.length > 0) {
    const boost = Math.min(foundKeywords.length * 8, 20);
    score += boost;
    factors.push({
      factor: 'Danger keywords',
      contribution: boost,
      reason: `Description mentions: ${foundKeywords.join(', ')}`,
    });
  }

  // AI detection confidence boost
  const detectionsList = Array.isArray(ai_detections) ? ai_detections : [];
  const highConfidence = detectionsList.filter((d) => d && Number(d.confidence) > 0.8);
  if (highConfidence.length > 0) {
    score += 5;
    factors.push({
      factor: 'AI detection confidence',
      contribution: 5,
      reason: 'High-confidence AI detection',
    });
  }

  score = Math.min(100, Math.max(0, Math.round(score)));

  let riskCategory;
  let recommendedAction;

  if (score >= 76) {
    riskCategory = 'critical';
    recommendedAction =
      'Immediate action required. Alert emergency services and dispatch repair team within 24 hours.';
  } else if (score >= 51) {
    riskCategory = 'high';
    recommendedAction =
      'Prioritize repair within 72 hours. Assign to relevant department immediately.';
  } else if (score >= 26) {
    riskCategory = 'medium';
    recommendedAction = 'Schedule repair within 1 week. Monitor for escalation.';
  } else {
    riskCategory = 'low';
    recommendedAction = 'Log and schedule as routine maintenance within 1 month.';
  }

  return {
    score,
    category: riskCategory,
    factors,
    recommendedAction,
  };
}

module.exports = {
  CATEGORY_BASE_SCORES,
  DANGER_KEYWORDS,
  calculateRisk,
};
