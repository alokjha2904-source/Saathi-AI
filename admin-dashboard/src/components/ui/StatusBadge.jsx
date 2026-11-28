import React from 'react'
import { normalizeStatusKey } from '../../utils/constants'

const statusConfig = {
  reported: { label: 'Reported', cls: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  under_verification: { label: 'Under Verification', cls: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  assigned: { label: 'Assigned', cls: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30' },
  in_progress: { label: 'In Progress', cls: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  resolved: { label: 'Resolved', cls: 'bg-green-500/20 text-green-400 border-green-500/30' },
  rejected: { label: 'Rejected', cls: 'bg-gray-500/20 text-gray-400 border-gray-500/30' },
}

export default function StatusBadge({ status }) {
  const key = normalizeStatusKey(status)
  const cfg = statusConfig[key] || statusConfig.reported
  return (
    <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold border whitespace-nowrap ${cfg.cls}`}>
      {cfg.label}
    </span>
  )
}
