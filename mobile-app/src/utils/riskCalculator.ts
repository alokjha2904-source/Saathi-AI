import { CATEGORIES } from './colors'

export interface RiskFactor {
  factor: string
  contribution: number
}

export interface RiskEstimate {
  score: number
  category: 'critical' | 'high' | 'medium' | 'low'
  factors: RiskFactor[]
  recommendedAction: string
}

const BASE_SCORES: Record<string, { score: number; label: string }> = {
  open_manhole: { score: 52, label: 'Open manhole fall & traffic hazard' },
  pothole: { score: 38, label: 'Roadway pothole vehicle safety risk' },
  road_damage: { score: 35, label: 'Structural road surface degradation' },
  water_leakage: { score: 32, label: 'Pipeline leakage & waterlogging risk' },
  streetlight: { score: 26, label: 'Reduced nighttime visibility hazard' },
  garbage: { score: 22, label: 'Sanitation & public health impact' },
}

const HIGH_RISK_KEYWORDS = [
  'school',
  'hospital',
  'highway',
  'main road',
  'junction',
  'accident',
  'deep',
  'burst',
  'flood',
  'children',
  'danger',
  'dark',
  'severe',
  'collapse',
]

const RECOMMENDED_ACTIONS: Record<string, Record<'critical' | 'high' | 'medium' | 'low', string>> = {
  open_manhole: {
    critical: 'Immediate barricade deployment and emergency manhole cover replacement within 4 hours.',
    high: 'Deploy safety cones and dispatch Drainage & Sewerage crew within 12 hours.',
    medium: 'Schedule urgent inspection and cover replacement within 24 hours.',
    low: 'Verify cover alignment and reinforce rim during next inspection.',
  },
  pothole: {
    critical: 'Place hazard signage immediately and dispatch emergency road patching crew within 12 hours.',
    high: 'Prioritize cold-mix asphalt repair by Public Works Department within 24-48 hours.',
    medium: 'Add to scheduled ward road maintenance queue within 3-5 days.',
    low: 'Monitor surface wear and include in routine ward resurfacing cycle.',
  },
  road_damage: {
    critical: 'Restrict heavy traffic lane and deploy structural engineering team immediately.',
    high: 'Dispatch PWD road repair unit with signage within 24 hours.',
    medium: 'Schedule surface restoration within 5 business days.',
    low: 'Log for preventive surface sealing in upcoming maintenance cycle.',
  },
  water_leakage: {
    critical: 'Isolate affected pipeline valve immediately and dispatch emergency water repair unit.',
    high: 'Assign Municipal Water Supply team to stop leakage and clear waterlogging within 24 hours.',
    medium: 'Inspect pipeline joint and schedule repair within 3 days.',
    low: 'Monitor minor seepage during routine utility round.',
  },
  streetlight: {
    critical: 'Restore street lighting and inspect exposed wiring immediately for electrical safety.',
    high: 'Dispatch Street Lighting & Electrical team within 24 hours to restore illumination.',
    medium: 'Schedule lamp/ballast replacement within 3 business days.',
    low: 'Include fixture check in upcoming zone maintenance route.',
  },
  garbage: {
    critical: 'Deploy emergency sanitation clearance truck and disinfect surrounding area immediately.',
    high: 'Assign Solid Waste Management crew for priority clearance within 12 hours.',
    medium: 'Schedule municipal waste collection pickup within 24-48 hours.',
    low: 'Include spot in regular daily sanitation sweep.',
  },
}

export function normalizeConfidencePercent(rawConfidence: unknown): number {
  const num = Number(rawConfidence)
  if (!Number.isFinite(num) || num <= 0) return 0
  if (num <= 1) return Math.round(num * 100)
  return Math.min(100, Math.round(num))
}

export function suggestCategoryFromDetections(
  detections: Array<Record<string, unknown>> = [],
  explicitSuggestion?: string
): string | undefined {
  if (explicitSuggestion && CATEGORIES.some(c => c.id === explicitSuggestion)) {
    return explicitSuggestion
  }

  for (const det of detections) {
    const rawLabel = String(det.label ?? det.class_name ?? det.category ?? det.name ?? '').toLowerCase()
    if (!rawLabel) continue
    if (rawLabel.includes('manhole')) return 'open_manhole'
    if (rawLabel.includes('pothole')) return 'pothole'
    if (rawLabel.includes('crack') || rawLabel.includes('road') || rawLabel.includes('damage')) return 'road_damage'
    if (rawLabel.includes('water') || rawLabel.includes('leak') || rawLabel.includes('pipe') || rawLabel.includes('flood')) {
      return 'water_leakage'
    }
    if (rawLabel.includes('garbage') || rawLabel.includes('trash') || rawLabel.includes('waste') || rawLabel.includes('dump')) {
      return 'garbage'
    }
    if (rawLabel.includes('light') || rawLabel.includes('lamp') || rawLabel.includes('pole')) return 'streetlight'
  }

  return undefined
}

export function calculateEstimatedRisk({
  category,
  description = '',
  detections = [],
  hasLocation = false,
}: {
  category: string
  description?: string
  detections?: Array<Record<string, unknown>>
  hasLocation?: boolean
}): RiskEstimate {
  const factors: RiskFactor[] = []
  const base = BASE_SCORES[category] || { score: 25, label: 'Reported civic infrastructure issue' }
  factors.push({ factor: base.label, contribution: base.score })

  let total = base.score

  if (detections.length > 0) {
    const maxConf = detections.reduce((max, det) => {
      const pct = normalizeConfidencePercent(det.confidence ?? det.score)
      return Math.max(max, pct)
    }, 0)

    const aiContribution = Math.max(8, Math.round((maxConf / 100) * 24))
    factors.push({
      factor: `AI visual verification (${detections.length} detection${detections.length > 1 ? 's' : ''})`,
      contribution: aiContribution,
    })
    total += aiContribution

    if (detections.length >= 2) {
      const clusterBonus = Math.min(10, (detections.length - 1) * 5)
      factors.push({
        factor: 'Multiple hazard signatures in frame',
        contribution: clusterBonus,
      })
      total += clusterBonus
    }
  }

  const lowerDesc = description.toLowerCase()
  const matchedKeywords = HIGH_RISK_KEYWORDS.filter(kw => lowerDesc.includes(kw))
  if (matchedKeywords.length > 0) {
    const contextBonus = Math.min(15, 7 + matchedKeywords.length * 4)
    factors.push({
      factor: `High-impact context (${matchedKeywords.slice(0, 2).join(', ')})`,
      contribution: contextBonus,
    })
    total += contextBonus
  }

  if (hasLocation) {
    factors.push({ factor: 'Verified GPS coordinates attached', contribution: 5 })
    total += 5
  }

  const hour = new Date().getHours()
  if (category === 'streetlight' && (hour >= 18 || hour < 6)) {
    factors.push({ factor: 'Active nighttime visibility window', contribution: 12 })
    total += 12
  }

  const clampedScore = Math.max(0, Math.min(100, total))

  let riskCategory: 'critical' | 'high' | 'medium' | 'low' = 'low'
  if (clampedScore >= 75) riskCategory = 'critical'
  else if (clampedScore >= 55) riskCategory = 'high'
  else if (clampedScore >= 30) riskCategory = 'medium'

  const actionMap = RECOMMENDED_ACTIONS[category] || RECOMMENDED_ACTIONS.road_damage
  const recommendedAction = actionMap[riskCategory]

  return {
    score: clampedScore,
    category: riskCategory,
    factors,
    recommendedAction,
  }
}
