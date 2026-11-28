import React, { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Filter, Map as MapIcon, RotateCcw } from 'lucide-react'
import InfraMap from '../components/map/InfraMap'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import EmptyState from '../components/ui/EmptyState'
import ComplaintDetailModal from '../components/complaints/ComplaintDetailModal'
import { mapAPI } from '../services/api'
import { useQueryErrorToast } from '../hooks/useQueryErrorToast'
import {
  RISK_OPTIONS,
  STATUS_OPTIONS,
  getCategoryMeta,
  normalizeRiskKey,
  normalizeStatusKey,
  unwrapList,
} from '../utils/constants'

const DEFAULT_CATEGORY_KEYS = ['pothole', 'drainage', 'streetlight', 'garbage', 'water_leak', 'traffic_signal', 'manhole', 'other']

export default function MapView() {
  const [selectedCategories, setSelectedCategories] = useState([])
  const [selectedStatuses, setSelectedStatuses] = useState([])
  const [selectedRisks, setSelectedRisks] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)

  const { data: reports = [], isLoading, isError, error } = useQuery({
    queryKey: ['map-reports'],
    queryFn: async () => {
      const res = await mapAPI.getAllReports({ limit: 500 })
      return unwrapList(res)
    },
  })

  useQueryErrorToast(isError, error, 'Failed to load geospatial incident markers')

  const availableCategories = useMemo(() => {
    const keys = new Set(DEFAULT_CATEGORY_KEYS)
    reports.forEach((r) => {
      if (r.category) {
        keys.add(String(r.category).trim().toLowerCase().replace(/[\s-]+/g, '_'))
      }
    })
    return Array.from(keys).map((key, idx) => ({
      value: key,
      ...getCategoryMeta(key, idx),
    }))
  }, [reports])

  const filteredReports = useMemo(() => {
    return reports.filter((report) => {
      const catKey = String(report.category || 'other').trim().toLowerCase().replace(/[\s-]+/g, '_')
      const statusKey = normalizeStatusKey(report.status)
      const riskKey = normalizeRiskKey(report.risk_category || report.risk_level)

      if (selectedCategories.length > 0 && !selectedCategories.includes(catKey)) return false
      if (selectedStatuses.length > 0 && !selectedStatuses.includes(statusKey)) return false
      if (selectedRisks.length > 0 && !selectedRisks.includes(riskKey)) return false
      return true
    })
  }, [reports, selectedCategories, selectedStatuses, selectedRisks])

  const toggleItem = (setter, value) => {
    setter((prev) => (prev.includes(value) ? prev.filter((item) => item !== value) : [...prev, value]))
  }

  const hasActiveFilters =
    selectedCategories.length > 0 || selectedStatuses.length > 0 || selectedRisks.length > 0

  const resetFilters = () => {
    setSelectedCategories([])
    setSelectedStatuses([])
    setSelectedRisks([])
  }

  return (
    <div className="h-[calc(100vh-120px)] flex flex-col lg:flex-row gap-4">
      {/* Left Sidebar Filters Panel (200px+ wide) */}
      <aside className="w-full lg:w-[220px] shrink-0 bg-navy-800 border border-navy-600 rounded-xl p-4 overflow-y-auto space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-navy-600">
          <div className="flex items-center gap-2">
            <Filter size={15} className="text-cyan-400" />
            <h2 className="text-sm font-bold text-white">Map Filters</h2>
          </div>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[11px] text-blue-400 hover:text-blue-300 font-medium"
            >
              <RotateCcw size={11} />
              Reset
            </button>
          )}
        </div>

        <div className="px-3 py-2 rounded-lg bg-navy-900/70 border border-navy-600 text-xs text-gray-300 flex items-center justify-between">
          <span>Visible Markers</span>
          <span className="font-mono font-bold text-cyan-400">
            {filteredReports.length}/{reports.length}
          </span>
        </div>

        {/* Risk Level Checkboxes */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
            Risk Level
          </p>
          <div className="space-y-1.5">
            {RISK_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer hover:text-white py-0.5"
              >
                <input
                  type="checkbox"
                  checked={selectedRisks.includes(opt.value)}
                  onChange={() => toggleItem(setSelectedRisks, opt.value)}
                  className="rounded border-navy-500 bg-navy-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-0"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Status Checkboxes */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
            Workflow Status
          </p>
          <div className="space-y-1.5">
            {STATUS_OPTIONS.map((opt) => (
              <label
                key={opt.value}
                className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer hover:text-white py-0.5"
              >
                <input
                  type="checkbox"
                  checked={selectedStatuses.includes(opt.value)}
                  onChange={() => toggleItem(setSelectedStatuses, opt.value)}
                  className="rounded border-navy-500 bg-navy-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-0"
                />
                <span>{opt.label}</span>
              </label>
            ))}
          </div>
        </div>

        {/* Category Checkboxes */}
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-wider text-gray-400 mb-2">
            Category
          </p>
          <div className="space-y-1.5">
            {availableCategories.map((cat) => (
              <label
                key={cat.value}
                className="flex items-center gap-2 text-xs text-gray-200 cursor-pointer hover:text-white py-0.5"
              >
                <input
                  type="checkbox"
                  checked={selectedCategories.includes(cat.value)}
                  onChange={() => toggleItem(setSelectedCategories, cat.value)}
                  className="rounded border-navy-500 bg-navy-700 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 shrink-0"
                />
                <span className="truncate">
                  {cat.icon} {cat.label}
                </span>
              </label>
            ))}
          </div>
        </div>
      </aside>

      {/* Main Map Canvas */}
      <div className="flex-1 relative min-h-[420px]">
        {isLoading ? (
          <div className="w-full h-full rounded-xl bg-navy-800 border border-navy-600 flex items-center justify-center">
            <LoadingSpinner size="lg" label="Loading infrastructure map markers..." />
          </div>
        ) : (
          <>
            <InfraMap reports={filteredReports} onSelectReport={setSelectedReport} />
            {reports.length === 0 && (
              <div className="absolute inset-0 z-[450] pointer-events-none flex items-center justify-center p-4">
                <div className="bg-navy-800/95 backdrop-blur border border-navy-500 rounded-2xl shadow-2xl max-w-sm pointer-events-auto">
                  <EmptyState
                    icon={MapIcon}
                    title="No geo-tagged incidents available"
                    description="Map markers will appear automatically once reports with GPS coordinates are loaded."
                  />
                </div>
              </div>
            )}
          </>
        )}
      </div>

      <ComplaintDetailModal
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
      />
    </div>
  )
}
