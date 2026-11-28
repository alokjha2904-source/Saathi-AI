export const colors = {
  bg: {
    primary: '#0a0f1e',
    card: '#0d1526',
    elevated: '#111d35',
    input: '#162040',
  },
  accent: {
    blue: '#3b82f6',
    cyan: '#06b6d4',
    green: '#10b981',
    yellow: '#f59e0b',
    orange: '#f97316',
    red: '#ef4444',
    purple: '#8b5cf6',
    lime: '#84cc16',
    violet: '#a855f7',
    gray: '#6b7280',
  },
  text: {
    primary: '#ffffff',
    secondary: '#94a3b8',
    muted: '#64748b',
    light: '#9ca3af',
  },
  border: '#1e2d50',
  overlay: 'rgba(0, 0, 0, 0.6)',
  risk: {
    critical: '#ef4444',
    high: '#f97316',
    medium: '#f59e0b',
    low: '#10b981',
  },
  category: {
    pothole: '#ef4444',
    road_damage: '#f97316',
    garbage: '#84cc16',
    open_manhole: '#a855f7',
    water_leakage: '#06b6d4',
    streetlight: '#f59e0b',
  },
} as const

export function hexToRgba(hex: string, alpha: number): string {
  const cleanHex = hex.replace('#', '')
  if (cleanHex.length !== 6) {
    return `rgba(59, 130, 246, ${alpha})`
  }
  const r = parseInt(cleanHex.slice(0, 2), 16)
  const g = parseInt(cleanHex.slice(2, 4), 16)
  const b = parseInt(cleanHex.slice(4, 6), 16)
  return `rgba(${r}, ${g}, ${b}, ${alpha})`
}

export interface CategoryInfo {
  id: string
  label: string
  emoji: string
  color: string
  description: string
}

export const CATEGORIES: CategoryInfo[] = [
  {
    id: 'pothole',
    label: 'Road Pothole',
    emoji: '🕳️',
    color: colors.category.pothole,
    description: 'Deep holes or depressions in road surface',
  },
  {
    id: 'road_damage',
    label: 'Road Damage',
    emoji: '🛣️',
    color: colors.category.road_damage,
    description: 'Cracks, broken surface, or road collapse',
  },
  {
    id: 'garbage',
    label: 'Garbage Accumulation',
    emoji: '🗑️',
    color: colors.category.garbage,
    description: 'Uncollected waste or illegal dumping',
  },
  {
    id: 'open_manhole',
    label: 'Open Manhole',
    emoji: '⚠️',
    color: colors.category.open_manhole,
    description: 'Uncovered or damaged manhole cover',
  },
  {
    id: 'water_leakage',
    label: 'Water Leakage',
    emoji: '💧',
    color: colors.category.water_leakage,
    description: 'Burst pipe, water logging, or leakage',
  },
  {
    id: 'streetlight',
    label: 'Damaged Streetlight',
    emoji: '💡',
    color: colors.category.streetlight,
    description: 'Non-functional or damaged street lamp',
  },
]

export const STATUS_STEPS = [
  { id: 'reported', label: 'Reported', icon: '📋' },
  { id: 'under_verification', label: 'Under Verification', icon: '🔍' },
  { id: 'assigned', label: 'Assigned', icon: '📌' },
  { id: 'in_progress', label: 'In Progress', icon: '🔧' },
  { id: 'resolved', label: 'Resolved', icon: '✅' },
] as const
