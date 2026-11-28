import React from 'react'
import { normalizeRiskKey } from '../../utils/constants'

const riskConfig = {
  critical: { label: 'Critical', cls: 'bg-red-500/20 text-red-400 border-red-500/30' },
  high: { label: 'High', cls: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
  medium: { label: 'Medium', cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  low: { label: 'Low', cls: 'bg-green-500/20 text-green-400 border-green-500/30' },
}

export default function RiskBadge({ level }) {
  const key = normalizeRiskKey(level)
  const cfg = riskConfig[key] || riskConfig.low
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  )
}
