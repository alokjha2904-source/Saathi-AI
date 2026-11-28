import { format, formatDistanceToNow, isValid } from 'date-fns'

export const STATUS_OPTIONS = [
  { value: 'reported', label: 'Reported' },
  { value: 'under_verification', label: 'Under Verification' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'rejected', label: 'Rejected' },
]

export const STATUS_ALIASES = {
  submitted: 'reported',
  acknowledged: 'under_verification',
  pending_verification: 'under_verification',
}

export const RISK_OPTIONS = [
  { value: 'critical', label: 'Critical' },
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
]

export const RISK_COLOR_MAP = {
  critical: '#ef4444',
  high: '#f97316',
  medium: '#f59e0b',
  low: '#10b981',
  resolved: '#10b981',
  default: '#3b82f6',
}

export const CATEGORY_META = {
  pothole: { label: 'Pothole / Road Damage', icon: '🛣️', color: '#3b82f6' },
  roads: { label: 'Roads & Highways', icon: '🛣️', color: '#3b82f6' },
  road_damage: { label: 'Road Damage', icon: '🛣️', color: '#3b82f6' },
  drainage: { label: 'Drainage & Waterlogging', icon: '🌊', color: '#06b6d4' },
  waterlogging: { label: 'Waterlogging', icon: '🌊', color: '#06b6d4' },
  streetlight: { label: 'Streetlight Outage', icon: '💡', color: '#f59e0b' },
  electrical: { label: 'Electrical / Lighting', icon: '⚡', color: '#f59e0b' },
  garbage: { label: 'Garbage & Solid Waste', icon: '🗑️', color: '#10b981' },
  sanitation: { label: 'Sanitation & Waste', icon: '🗑️', color: '#10b981' },
  water_leak: { label: 'Water Pipeline Leak', icon: '💧', color: '#0ea5e9' },
  water: { label: 'Water Supply', icon: '💧', color: '#0ea5e9' },
  traffic_signal: { label: 'Traffic Signal Fault', icon: '🚦', color: '#ef4444' },
  sidewalk: { label: 'Damaged Footpath', icon: '🚶', color: '#8b5cf6' },
  footpath: { label: 'Damaged Footpath', icon: '🚶', color: '#8b5cf6' },
  illegal_dumping: { label: 'Illegal Dumping', icon: '⚠️', color: '#f97316' },
  manhole: { label: 'Open / Damaged Manhole', icon: '🕳️', color: '#ec4899' },
  fallen_tree: { label: 'Fallen Tree / Obstruction', icon: '🌳', color: '#22c55e' },
  other: { label: 'Other Infrastructure', icon: '🔧', color: '#94a3b8' },
}

export const CHART_COLORS = [
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#f59e0b',
  '#f97316',
  '#ef4444',
  '#8b5cf6',
  '#ec4899',
]

export function normalizeStatusKey(status) {
  if (!status) return 'reported'
  const key = String(status).trim().toLowerCase().replace(/[\s-]+/g, '_')
  return STATUS_ALIASES[key] || key
}

export function normalizeRiskKey(risk) {
  if (!risk) return 'low'
  const key = String(risk).trim().toLowerCase()
  return RISK_COLOR_MAP[key] ? key : 'low'
}

export function getCategoryMeta(category, index = 0) {
  if (!category) {
    return { key: 'other', ...CATEGORY_META.other }
  }
  const key = String(category).trim().toLowerCase().replace(/[\s-]+/g, '_')
  if (CATEGORY_META[key]) {
    return { key, ...CATEGORY_META[key] }
  }
  const fallbackLabel = String(category)
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase())
  return {
    key,
    label: fallbackLabel,
    icon: '📍',
    color: CHART_COLORS[index % CHART_COLORS.length],
  }
}

export function getMarkerColor(report) {
  const status = normalizeStatusKey(report?.status)
  if (status === 'resolved') return RISK_COLOR_MAP.resolved
  const risk = normalizeRiskKey(report?.risk_category ?? report?.riskCategory ?? report?.risk_level)
  switch (risk) {
    case 'critical':
      return '#ef4444'
    case 'high':
      return '#f97316'
    case 'medium':
      return '#f59e0b'
    default:
      return '#3b82f6'
  }
}

export function formatDate(value, pattern = 'dd MMM yyyy') {
  if (!value) return '—'
  const date = new Date(value)
  if (!isValid(date)) return '—'
  return format(date, pattern)
}

export function formatDateTime(value) {
  return formatDate(value, 'dd MMM yyyy, HH:mm')
}

export function formatRelativeTime(value) {
  if (!value) return '—'
  const date = new Date(value)
  if (!isValid(date)) return '—'
  return formatDistanceToNow(date, { addSuffix: true })
}

export function truncateId(id, len = 8) {
  if (!id) return '—'
  const str = String(id)
  return str.length > len ? `#${str.slice(0, len)}` : `#${str}`
}

export function unwrapResponse(res) {
  const payload = res?.data
  if (payload && typeof payload === 'object' && 'data' in payload && payload.data !== undefined) {
    return payload.data
  }
  return payload
}

export function unwrapList(res, candidateKeys = ['reports', 'items', 'results', 'rows', 'departments', 'duplicates', 'notifications']) {
  const raw = unwrapResponse(res)
  if (Array.isArray(raw)) return raw
  if (raw && typeof raw === 'object') {
    for (const key of candidateKeys) {
      if (Array.isArray(raw[key])) return raw[key]
    }
    if (res?.data && typeof res.data === 'object') {
      for (const key of candidateKeys) {
        if (Array.isArray(res.data[key])) return res.data[key]
      }
    }
  }
  return []
}

export function getApiErrorMessage(err, fallback = 'An unexpected error occurred') {
  return (
    err?.response?.data?.message ||
    err?.response?.data?.error ||
    (err?.code === 'ERR_NETWORK' ? 'Unable to connect to CivicEye API server' : null) ||
    err?.message ||
    fallback
  )
}
