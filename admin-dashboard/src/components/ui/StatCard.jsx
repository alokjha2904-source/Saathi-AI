import React from 'react'

const colorMap = {
  blue: 'bg-blue-500/10 text-blue-400 border border-blue-500/20',
  red: 'bg-red-500/10 text-red-400 border border-red-500/20',
  yellow: 'bg-yellow-500/10 text-yellow-400 border border-yellow-500/20',
  green: 'bg-green-500/10 text-green-400 border border-green-500/20',
  cyan: 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/20',
  purple: 'bg-purple-500/10 text-purple-400 border border-purple-500/20',
}

export default function StatCard({ title, value, icon: Icon, color = 'blue', change, subtitle, loading = false }) {
  return (
    <div className="bg-navy-800 border border-navy-600 rounded-xl p-5 hover:border-navy-400 transition-all duration-200 shadow-lg shadow-black/20">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <p className="text-gray-400 text-sm font-medium truncate">{title}</p>
          {loading ? (
            <div className="mt-2 space-y-2">
              <div className="h-8 w-24 bg-navy-700 animate-pulse rounded" />
              <div className="h-3.5 w-32 bg-navy-700 animate-pulse rounded" />
            </div>
          ) : (
            <>
              <p className="text-3xl font-bold text-white mt-1 tracking-tight tabular-nums">
                {value ?? '—'}
              </p>
              {change !== undefined && change !== null ? (
                <p className={`text-xs mt-1.5 font-medium ${change >= 0 ? 'text-green-400' : 'text-red-400'}`}>
                  {change >= 0 ? '↑' : '↓'} {Math.abs(change)}% vs last week
                </p>
              ) : subtitle ? (
                <p className="text-xs text-gray-400 mt-1.5 truncate">{subtitle}</p>
              ) : null}
            </>
          )}
        </div>
        {Icon && (
          <div className={`p-3 rounded-lg shrink-0 ${colorMap[color] || colorMap.blue}`}>
            <Icon size={22} />
          </div>
        )}
      </div>
    </div>
  )
}
