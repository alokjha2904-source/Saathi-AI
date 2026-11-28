import React, { useState } from 'react'
import { MapContainer, TileLayer, useMap } from 'react-leaflet'
import { Layers, RotateCcw } from 'lucide-react'
import IssueMarker from './IssueMarker'

const DEFAULT_CENTER = [28.6139, 77.209]
const DEFAULT_ZOOM = 11

function MapController({ center, zoom, resetSignal }) {
  const map = useMap()
  React.useEffect(() => {
    if (resetSignal > 0) {
      map.setView(center, zoom, { animate: true })
    }
  }, [resetSignal, map, center, zoom])
  return null
}

const LEGEND_ITEMS = [
  { label: 'Critical', color: '#ef4444' },
  { label: 'High', color: '#f97316' },
  { label: 'Medium', color: '#f59e0b' },
  { label: 'Low / Active', color: '#3b82f6' },
  { label: 'Resolved', color: '#10b981' },
]

export default function InfraMap({
  reports = [],
  center = DEFAULT_CENTER,
  zoom = DEFAULT_ZOOM,
  onSelectReport,
}) {
  const [darkTiles, setDarkTiles] = useState(true)
  const [resetSignal, setResetSignal] = useState(0)

  const validReports = reports.filter((r) => {
    const lat = Number(r?.latitude ?? r?.lat)
    const lng = Number(r?.longitude ?? r?.lng)
    return Number.isFinite(lat) && Number.isFinite(lng)
  })

  return (
    <div className={`relative w-full h-full rounded-xl overflow-hidden border border-navy-600 bg-navy-900 ${darkTiles ? 'dark-map-tiles' : ''}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        className="w-full h-full z-0"
        scrollWheelZoom
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapController center={center} zoom={zoom} resetSignal={resetSignal} />
        {validReports.map((report) => (
          <IssueMarker
            key={report.id || `${report.latitude}-${report.longitude}-${report.created_at}`}
            report={report}
            onSelectReport={onSelectReport}
          />
        ))}
      </MapContainer>

      {/* Top-right Map Controls */}
      <div className="absolute top-3 right-3 z-[400] flex items-center gap-2">
        <div className="px-3 py-1.5 rounded-lg bg-navy-800/95 border border-navy-500 text-xs font-semibold text-gray-200 shadow-lg">
          {validReports.length} {validReports.length === 1 ? 'Marker' : 'Markers'}
        </div>
        <button
          type="button"
          onClick={() => setDarkTiles((prev) => !prev)}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-800/95 hover:bg-navy-700 border border-navy-500 text-xs font-medium text-gray-200 shadow-lg transition-colors"
          title="Toggle dark/standard map tiles"
        >
          <Layers size={14} className="text-cyan-400" />
          <span>{darkTiles ? 'Dark Map' : 'OSM Light'}</span>
        </button>
        <button
          type="button"
          onClick={() => setResetSignal((n) => n + 1)}
          className="p-1.5 rounded-lg bg-navy-800/95 hover:bg-navy-700 border border-navy-500 text-gray-200 shadow-lg transition-colors"
          title="Recenter on New Delhi"
        >
          <RotateCcw size={14} />
        </button>
      </div>

      {/* Bottom-right Legend */}
      <div className="absolute bottom-6 right-3 z-[400] bg-navy-800/95 backdrop-blur border border-navy-500 rounded-xl p-3 shadow-xl min-w-[148px]">
        <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
          Risk & Status Legend
        </p>
        <div className="space-y-1.5">
          {LEGEND_ITEMS.map((item) => (
            <div key={item.label} className="flex items-center gap-2 text-xs text-gray-200">
              <span
                className="w-3 h-3 rounded-full shrink-0 border border-white/20"
                style={{ backgroundColor: item.color }}
              />
              <span>{item.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
