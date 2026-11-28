import React from 'react'
import { CircleMarker, Popup } from 'react-leaflet'
import { Calendar, ExternalLink, MapPin, Sparkles } from 'lucide-react'
import RiskBadge from '../ui/RiskBadge'
import StatusBadge from '../ui/StatusBadge'
import { resolveAssetUrl } from '../../services/api'
import { formatDateTime, getCategoryMeta, getMarkerColor, truncateId } from '../../utils/constants'

function summarizeDetections(aiDetections) {
  if (!aiDetections) return 'Pending AI analysis'
  if (typeof aiDetections === 'string') return aiDetections

  const list = Array.isArray(aiDetections)
    ? aiDetections
    : Array.isArray(aiDetections.detections)
      ? aiDetections.detections
      : Array.isArray(aiDetections.objects)
        ? aiDetections.objects
        : []

  if (list.length > 0) {
    return list
      .slice(0, 3)
      .map((item) => {
        if (typeof item === 'string') return item
        const label = item.label || item.class || item.name || 'Issue'
        const conf = item.confidence ?? item.score
        return conf !== undefined
          ? `${label} (${Math.round(conf <= 1 ? conf * 100 : conf)}%)`
          : label
      })
      .join(', ')
  }

  if (aiDetections.summary) return aiDetections.summary
  if (aiDetections.label) return aiDetections.label
  return 'AI telemetry attached'
}

export default function IssueMarker({ report, onSelectReport }) {
  const lat = Number(report?.latitude ?? report?.lat)
  const lng = Number(report?.longitude ?? report?.lng)

  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null

  const color = getMarkerColor(report)
  const category = getCategoryMeta(report?.category)
  const imageUrl = resolveAssetUrl(report?.image_url)
  const aiSummary = summarizeDetections(report?.ai_detections)

  return (
    <CircleMarker
      center={[lat, lng]}
      radius={10}
      pathOptions={{
        color,
        fillColor: color,
        fillOpacity: 0.8,
        weight: 2,
      }}
    >
      <Popup>
        <div className="bg-navy-800 text-white rounded-lg overflow-hidden">
          {imageUrl && (
            <div className="relative h-32 w-full bg-navy-900 overflow-hidden border-b border-navy-600">
              <img
                src={imageUrl}
                alt={category.label}
                className="w-full h-full object-cover"
                onError={(e) => {
                  e.currentTarget.parentElement.style.display = 'none'
                }}
              />
              <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-navy-900/85 border border-navy-500 text-[10px] font-mono text-gray-200">
                {truncateId(report.id)}
              </span>
            </div>
          )}

          <div className="p-3.5 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <span className="text-base leading-none">{category.icon}</span>
                <p className="text-sm font-bold text-white truncate">{category.label}</p>
              </div>
              {!imageUrl && (
                <span className="text-[10px] font-mono text-gray-400 shrink-0">
                  {truncateId(report.id)}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <RiskBadge level={report?.risk_category || report?.risk_level} />
              <StatusBadge status={report?.status} />
            </div>

            <div className="space-y-1 text-xs text-gray-300 pt-1 border-t border-navy-600/70">
              <div className="flex items-center gap-1.5 text-gray-400">
                <MapPin size={12} className="text-cyan-400 shrink-0" />
                <span className="font-mono text-[11px]">
                  {lat.toFixed(5)}, {lng.toFixed(5)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 text-gray-400">
                <Calendar size={12} className="text-blue-400 shrink-0" />
                <span className="text-[11px]">{formatDateTime(report?.created_at)}</span>
              </div>
              <div className="flex items-start gap-1.5 text-gray-300 pt-0.5">
                <Sparkles size={12} className="text-purple-400 shrink-0 mt-0.5" />
                <span className="text-[11px] leading-snug line-clamp-2">{aiSummary}</span>
              </div>
            </div>

            {onSelectReport && (
              <button
                type="button"
                onClick={() => onSelectReport(report)}
                className="w-full mt-1 flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors"
              >
                <ExternalLink size={12} />
                <span>Inspect Report</span>
              </button>
            )}
          </div>
        </div>
      </Popup>
    </CircleMarker>
  )
}
