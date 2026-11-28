import React, { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  ImageOff,
  Layers,
  MapPin,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react'
import Modal from '../ui/Modal'
import RiskBadge from '../ui/RiskBadge'
import StatusBadge from '../ui/StatusBadge'
import LoadingSpinner from '../ui/LoadingSpinner'
import { reportsAPI, resolveAssetUrl } from '../../services/api'
import {
  STATUS_OPTIONS,
  formatDateTime,
  getApiErrorMessage,
  getCategoryMeta,
  normalizeRiskKey,
  normalizeStatusKey,
  truncateId,
  unwrapList,
  unwrapResponse,
} from '../../utils/constants'

function parseAIDetections(raw) {
  if (!raw) return { mode: null, items: [], summary: null }
  if (typeof raw === 'string') return { mode: null, items: [{ label: raw }], summary: raw }

  const mode = raw.mode || raw.detection_mode || raw.model || raw.source || null
  const summary = raw.summary || raw.notes || null
  const rawList = Array.isArray(raw)
    ? raw
    : Array.isArray(raw.detections)
      ? raw.detections
      : Array.isArray(raw.objects)
        ? raw.objects
        : Array.isArray(raw.labels)
          ? raw.labels
          : []

  const items = rawList.map((entry, idx) => {
    if (typeof entry === 'string') {
      return { id: idx, label: entry, confidence: null, mode }
    }
    const rawConf = entry.confidence ?? entry.score ?? entry.probability
    const confidence =
      rawConf !== undefined && rawConf !== null
        ? Math.round(Number(rawConf) <= 1 ? Number(rawConf) * 100 : Number(rawConf))
        : null
    return {
      id: entry.id || idx,
      label: entry.label || entry.class || entry.name || 'Detected Feature',
      confidence,
      mode: entry.mode || mode,
      severity: entry.severity,
    }
  })

  if (items.length === 0 && raw.label) {
    const rawConf = raw.confidence ?? raw.score
    items.push({
      id: 0,
      label: raw.label,
      confidence:
        rawConf !== undefined && rawConf !== null
          ? Math.round(Number(rawConf) <= 1 ? Number(rawConf) * 100 : Number(rawConf))
          : null,
      mode,
    })
  }

  return { mode, items, summary }
}

function parseRiskBreakdown(report) {
  const source =
    report?.risk_breakdown ||
    report?.risk_factors ||
    report?.ai_detections?.risk_breakdown ||
    report?.ai_detections?.risk_factors

  if (Array.isArray(source) && source.length > 0) {
    return source.map((factor, idx) => ({
      id: idx,
      factor: factor.factor || factor.name || factor.label || `Factor ${idx + 1}`,
      weight: factor.weight || factor.impact || '—',
      score: factor.score ?? factor.points ?? factor.value ?? '—',
    }))
  }

  if (source && typeof source === 'object' && !Array.isArray(source)) {
    return Object.entries(source).map(([key, val], idx) => ({
      id: idx,
      factor: key.replace(/[_-]+/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
      weight: typeof val === 'object' ? val.weight || '—' : 'Weighted',
      score: typeof val === 'object' ? val.score ?? val.value ?? '—' : val,
    }))
  }

  const total = Number(report?.risk_score ?? 0)
  return [
    { id: 'sev', factor: 'AI Visual Severity', weight: '45%', score: Math.round(total * 0.45) },
    { id: 'cat', factor: 'Infrastructure Hazard Class', weight: '30%', score: Math.round(total * 0.3) },
    { id: 'loc', factor: 'Location Exposure / Density', weight: '25%', score: Math.max(0, total - Math.round(total * 0.45) - Math.round(total * 0.3)) },
  ]
}

export default function ComplaintDetailModal({ report: initialReport, isOpen, onClose }) {
  const queryClient = useQueryClient()
  const reportId = initialReport?.id

  const { data: detailedReport, isLoading: detailLoading } = useQuery({
    queryKey: ['report-detail', reportId],
    queryFn: async () => {
      const res = await reportsAPI.getById(reportId)
      const data = unwrapResponse(res)
      return data?.report || data
    },
    enabled: Boolean(isOpen && reportId),
    retry: 1,
  })

  const { data: departments = [] } = useQuery({
    queryKey: ['admin-departments'],
    queryFn: async () => {
      const res = await reportsAPI.getDepartments()
      return unwrapList(res, ['departments', 'items'])
    },
    enabled: isOpen,
    staleTime: 5 * 60 * 1000,
  })

  const { data: duplicateGroups = [] } = useQuery({
    queryKey: ['admin-duplicates'],
    queryFn: async () => {
      const res = await reportsAPI.getDuplicates()
      return unwrapList(res, ['duplicates', 'groups', 'items'])
    },
    enabled: isOpen,
    retry: false,
  })

  const report = detailedReport || initialReport || {}
  const category = getCategoryMeta(report.category)
  const imageUrl = resolveAssetUrl(report.image_url)
  const resolvedImageUrl = resolveAssetUrl(report.resolved_image_url)
  const detections = useMemo(() => parseAIDetections(report.ai_detections), [report.ai_detections])
  const riskFactors = useMemo(() => parseRiskBreakdown(report), [report])

  const [status, setStatus] = useState('reported')
  const [department, setDepartment] = useState('')
  const [remarks, setRemarks] = useState('')
  const [imageZoomed, setImageZoomed] = useState(false)

  useEffect(() => {
    if (!isOpen || !report?.id) return
    setStatus(normalizeStatusKey(report.status))
    setDepartment(report.assigned_department || report.department || '')
    setRemarks(report.admin_remarks || '')
    setImageZoomed(false)
  }, [isOpen, report?.id, report?.status, report?.assigned_department, report?.department, report?.admin_remarks])

  const updateStatusMutation = useMutation({
    mutationFn: (payload) => reportsAPI.updateStatus(reportId, payload),
    onSuccess: () => {
      toast.success('Complaint status updated')
      queryClient.invalidateQueries({ queryKey: ['report-detail', reportId] })
      queryClient.invalidateQueries({ queryKey: ['admin-reports'] })
      queryClient.invalidateQueries({ queryKey: ['recent-reports'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      queryClient.invalidateQueries({ queryKey: ['map-reports'] })
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to update complaint status')),
  })

  const verifyResolutionMutation = useMutation({
    mutationFn: (approved) =>
      reportsAPI.verifyResolution(reportId, {
        approved,
        verified: approved,
        status: approved ? 'resolved' : 'in_progress',
        remarks: remarks || undefined,
      }),
    onSuccess: (_res, approved) => {
      toast.success(approved ? 'Resolution approved & verified' : 'Resolution rejected and reopened')
      queryClient.invalidateQueries({ queryKey: ['report-detail', reportId] })
      queryClient.invalidateQueries({ queryKey: ['admin-reports'] })
      queryClient.invalidateQueries({ queryKey: ['admin-stats'] })
      queryClient.invalidateQueries({ queryKey: ['map-reports'] })
    },
    onError: (err) => toast.error(getApiErrorMessage(err, 'Failed to verify resolution')),
  })

  const statusHistory = useMemo(() => {
    const raw = report.history || report.status_history || report.report_history
    if (Array.isArray(raw) && raw.length > 0) return raw
    return [
      {
        id: 'initial',
        old_status: null,
        new_status: report.status || 'reported',
        remark: report.description || 'Complaint registered via CivicEye mobile client',
        created_at: report.created_at,
      },
    ]
  }, [report])

  const relatedDuplicates = useMemo(() => {
    if (Array.isArray(report.duplicates) && report.duplicates.length > 0) {
      return report.duplicates
    }
    const matched = []
    for (const item of duplicateGroups) {
      if (item.id === reportId) continue
      if (
        item.duplicate_of === reportId ||
        (report.duplicate_of && (item.id === report.duplicate_of || item.duplicate_of === report.duplicate_of))
      ) {
        matched.push(item)
      } else if (Array.isArray(item.duplicates) && (item.primary_id === reportId || item.duplicates.some((d) => d.id === reportId))) {
        matched.push(...item.duplicates.filter((d) => d.id !== reportId))
      }
    }
    return matched
  }, [report.duplicates, report.duplicate_of, duplicateGroups, reportId])

  const handleSaveStatus = (e) => {
    e.preventDefault()
    updateStatusMutation.mutate({
      status,
      assigned_department: department || undefined,
      department: department || undefined,
      admin_remarks: remarks,
      remark: remarks,
    })
  }

  const copyCoords = () => {
    if (report.latitude !== undefined && report.longitude !== undefined) {
      navigator.clipboard?.writeText(`${report.latitude}, ${report.longitude}`)
      toast.success('GPS coordinates copied')
    }
  }

  const riskScore = Math.min(100, Math.max(0, Number(report.risk_score ?? 0)))
  const riskKey = normalizeRiskKey(report.risk_category || report.risk_level)
  const riskBarColor =
    riskKey === 'critical'
      ? 'bg-red-500'
      : riskKey === 'high'
        ? 'bg-orange-500'
        : riskKey === 'medium'
          ? 'bg-yellow-500'
          : 'bg-green-500'

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`${category.icon} ${category.label}`}
      subtitle={`Complaint ${truncateId(report.id, 12)} • Reported ${formatDateTime(report.created_at)}`}
      size="xl"
    >
      {detailLoading && !initialReport ? (
        <div className="py-16">
          <LoadingSpinner size="lg" label="Loading complaint telemetry..." />
        </div>
      ) : (
        <div className="space-y-6">
          {/* Top Metadata Strip */}
          <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-navy-900/70 border border-navy-600">
            <div className="flex flex-wrap items-center gap-2.5">
              <StatusBadge status={report.status} />
              <RiskBadge level={report.risk_category || report.risk_level} />
              {report.assigned_department && (
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium bg-navy-700 text-cyan-300 border border-navy-500">
                  <Building2 size={12} />
                  {report.assigned_department}
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-400">
              <span className="inline-flex items-center gap-1">
                <Calendar size={13} className="text-blue-400" />
                {formatDateTime(report.created_at)}
              </span>
              {report.latitude !== undefined && report.longitude !== undefined && (
                <button
                  type="button"
                  onClick={copyCoords}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded bg-navy-700 hover:bg-navy-600 text-gray-200 font-mono transition-colors"
                  title="Copy GPS coordinates"
                >
                  <MapPin size={12} className="text-cyan-400" />
                  {Number(report.latitude).toFixed(5)}, {Number(report.longitude).toFixed(5)}
                  <Copy size={11} className="text-gray-400 ml-0.5" />
                </button>
              )}
            </div>
          </div>

          {/* Image Viewer + Description & AI Detections */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Evidence Image */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white">Submitted Photographic Evidence</h3>
                {imageUrl && (
                  <button
                    type="button"
                    onClick={() => setImageZoomed((z) => !z)}
                    className="text-xs text-blue-400 hover:text-blue-300 inline-flex items-center gap-1"
                  >
                    <ExternalLink size={12} />
                    {imageZoomed ? 'Fit Frame' : 'Expand View'}
                  </button>
                )}
              </div>
              <div
                className={`rounded-xl overflow-hidden border border-navy-600 bg-navy-900 flex items-center justify-center ${
                  imageZoomed ? 'max-h-[520px]' : 'h-64'
                }`}
              >
                {imageUrl ? (
                  <img
                    src={imageUrl}
                    alt="Complaint evidence"
                    onClick={() => setImageZoomed((z) => !z)}
                    className={`w-full h-full cursor-pointer ${imageZoomed ? 'object-contain' : 'object-cover'}`}
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center text-gray-500 p-6">
                    <ImageOff size={28} className="mb-2" />
                    <span className="text-xs">No photographic evidence attached</span>
                  </div>
                )}
              </div>

              <div className="p-4 rounded-xl bg-navy-900/60 border border-navy-600 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">Location & Citizen Description</p>
                <p className="text-xs text-cyan-300 flex items-start gap-1.5">
                  <MapPin size={13} className="shrink-0 mt-0.5" />
                  <span>{report.address || 'Address pending reverse geocoding'}</span>
                </p>
                <p className="text-sm text-gray-200 leading-relaxed">
                  {report.description || 'No additional description provided by the reporter.'}
                </p>
              </div>
            </div>

            {/* AI Detections + Risk Factor Breakdown */}
            <div className="space-y-4">
              {/* AI Detections */}
              <div className="p-4 rounded-xl bg-navy-900/60 border border-navy-600">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Sparkles size={16} className="text-purple-400" />
                    AI Computer Vision Detections
                  </h3>
                  {detections.mode && (
                    <span className="px-2 py-0.5 rounded bg-purple-500/15 border border-purple-500/30 text-[11px] font-medium text-purple-300">
                      {detections.mode}
                    </span>
                  )}
                </div>

                {detections.items.length > 0 ? (
                  <div className="space-y-2">
                    {detections.items.map((det) => (
                      <div
                        key={det.id}
                        className="flex items-center justify-between px-3 py-2 rounded-lg bg-navy-800 border border-navy-600 text-xs"
                      >
                        <div className="flex items-center gap-2">
                          <span className="w-2 h-2 rounded-full bg-cyan-400" />
                          <span className="font-semibold text-white">{det.label}</span>
                          {det.mode && (
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-navy-700 text-gray-400">
                              {det.mode}
                            </span>
                          )}
                        </div>
                        {det.confidence !== null && (
                          <span className="font-mono font-semibold text-cyan-400">
                            {det.confidence}% conf.
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-400">
                    {detections.summary || 'No structured AI object detections recorded for this report.'}
                  </p>
                )}
              </div>

              {/* Risk Score Breakdown */}
              <div className="p-4 rounded-xl bg-navy-900/60 border border-navy-600">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <ShieldAlert size={16} className="text-orange-400" />
                    Risk Score & Factor Breakdown
                  </h3>
                  <span className="text-lg font-bold text-white tabular-nums">{riskScore}/100</span>
                </div>
                <div className="w-full h-2 rounded-full bg-navy-700 overflow-hidden mb-3">
                  <div className={`h-full ${riskBarColor} transition-all`} style={{ width: `${riskScore}%` }} />
                </div>
                <div className="overflow-hidden rounded-lg border border-navy-600">
                  <table className="w-full text-xs">
                    <thead className="bg-navy-800 text-gray-400">
                      <tr>
                        <th className="text-left py-2 px-3 font-medium">Factor</th>
                        <th className="text-right py-2 px-3 font-medium">Weight</th>
                        <th className="text-right py-2 px-3 font-medium">Score</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-navy-600/60 bg-navy-900/40">
                      {riskFactors.map((row) => (
                        <tr key={row.id}>
                          <td className="py-2 px-3 text-gray-200">{row.factor}</td>
                          <td className="py-2 px-3 text-right text-gray-400">{row.weight}</td>
                          <td className="py-2 px-3 text-right font-mono text-white">{row.score}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>

          {/* Resolution Verification Section (if resolved_image_url exists) */}
          {resolvedImageUrl && (
            <div className="p-5 rounded-xl bg-navy-900/70 border border-cyan-500/30 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <CheckCircle2 size={17} className="text-green-400" />
                  Resolution Verification (Before & After Comparison)
                </h3>
                {report.resolution_verified ? (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-green-500/20 text-green-400 border border-green-500/30">
                    ✓ Verified Resolved
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-yellow-500/20 text-yellow-400 border border-yellow-500/30">
                    Pending Admin Approval
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div>
                  <p className="text-xs text-gray-400 mb-1.5 font-medium">Before (Reported Issue)</p>
                  <div className="h-44 rounded-lg overflow-hidden border border-navy-600 bg-navy-800">
                    {imageUrl ? (
                      <img src={imageUrl} alt="Before repair" className="w-full h-full object-cover" />
                    ) : (
                      <div className="h-full flex items-center justify-center text-xs text-gray-500">No before photo</div>
                    )}
                  </div>
                </div>
                <div>
                  <p className="text-xs text-gray-400 mb-1.5 font-medium">After (Submitted Resolution)</p>
                  <div className="h-44 rounded-lg overflow-hidden border border-navy-600 bg-navy-800">
                    <img src={resolvedImageUrl} alt="After repair" className="w-full h-full object-cover" />
                  </div>
                </div>
              </div>

              {report.resolution_analysis && (
                <div className="p-3 rounded-lg bg-navy-800 border border-navy-600 flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="text-gray-400">AI Verification Verdict: </span>
                    <span className="font-semibold text-cyan-300">
                      {report.resolution_analysis.verdict ||
                        report.resolution_analysis.status ||
                        (report.resolution_analysis.is_resolved ? 'Issue Resolved' : 'Needs Review')}
                    </span>
                    {report.resolution_analysis.notes && (
                      <p className="text-gray-400 mt-0.5">{report.resolution_analysis.notes}</p>
                    )}
                  </div>
                  {(report.resolution_analysis.score !== undefined ||
                    report.resolution_analysis.confidence !== undefined) && (
                    <span className="px-2.5 py-1 rounded bg-navy-700 font-mono font-semibold text-white">
                      Score:{' '}
                      {Math.round(
                        Number(report.resolution_analysis.score ?? report.resolution_analysis.confidence) <= 1
                          ? Number(report.resolution_analysis.score ?? report.resolution_analysis.confidence) * 100
                          : Number(report.resolution_analysis.score ?? report.resolution_analysis.confidence)
                      )}
                      %
                    </span>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-end gap-3">
                <button
                  type="button"
                  disabled={verifyResolutionMutation.isPending}
                  onClick={() => verifyResolutionMutation.mutate(false)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-red-500/15 hover:bg-red-500/25 text-red-400 border border-red-500/30 transition-colors disabled:opacity-50"
                >
                  <XCircle size={14} />
                  Reject Resolution
                </button>
                <button
                  type="button"
                  disabled={verifyResolutionMutation.isPending}
                  onClick={() => verifyResolutionMutation.mutate(true)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold bg-green-600 hover:bg-green-500 text-white transition-colors disabled:opacity-50"
                >
                  <Check size={14} />
                  Approve Resolution
                </button>
              </div>
            </div>
          )}

          {/* Bottom Grid: Status History Timeline + Update Status Form */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Status History Timeline */}
            <div className="p-4 rounded-xl bg-navy-900/60 border border-navy-600">
              <h3 className="text-sm font-semibold text-white mb-4">Status History Timeline</h3>
              <ol className="relative border-l border-navy-500 ml-2.5 space-y-4">
                {statusHistory.map((item, index) => (
                  <li key={item.id || index} className="ml-5">
                    <span className="absolute -left-1.5 mt-1 w-3 h-3 rounded-full bg-blue-500 border-2 border-navy-900" />
                    <div className="flex flex-wrap items-center gap-2">
                      <StatusBadge status={item.new_status || item.status} />
                      <span className="text-[11px] text-gray-400">{formatDateTime(item.created_at)}</span>
                    </div>
                    {item.remark && <p className="text-xs text-gray-300 mt-1.5">{item.remark}</p>}
                  </li>
                ))}
              </ol>
            </div>

            {/* Update Status Form */}
            <form
              onSubmit={handleSaveStatus}
              className="p-4 rounded-xl bg-navy-900/60 border border-navy-600 space-y-3.5"
            >
              <h3 className="text-sm font-semibold text-white">Update Workflow & Assignment</h3>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-navy-700 border border-navy-600 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  {STATUS_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Assigned Department</label>
                <select
                  value={department}
                  onChange={(e) => setDepartment(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-navy-700 border border-navy-600 text-sm text-white focus:outline-none focus:border-blue-500"
                >
                  <option value="">Unassigned</option>
                  {departments.map((dept) => {
                    const deptName = dept.name || dept.title || dept.type
                    return (
                      <option key={dept.id || deptName} value={deptName}>
                        {deptName}
                      </option>
                    )
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-400 mb-1">Officer Remarks</label>
                <textarea
                  rows={3}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Enter inspection notes, dispatch instructions, or resolution remarks..."
                  className="w-full px-3 py-2 rounded-lg bg-navy-700 border border-navy-600 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 resize-none"
                />
              </div>

              <button
                type="submit"
                disabled={updateStatusMutation.isPending}
                className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold transition-colors disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {updateStatusMutation.isPending ? (
                  <>
                    <LoadingSpinner size="xs" color="text-white" />
                    <span>Saving Changes...</span>
                  </>
                ) : (
                  <span>Save Update</span>
                )}
              </button>
            </form>
          </div>

          {/* Duplicate Reports Section */}
          {(relatedDuplicates.length > 0 || report.duplicate_of) && (
            <div className="p-4 rounded-xl bg-navy-900/60 border border-yellow-500/30 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Layers size={16} className="text-yellow-400" />
                Linked Duplicate Reports
              </h3>
              {report.duplicate_of && (
                <p className="text-xs text-yellow-300 flex items-center gap-1.5">
                  <AlertTriangle size={13} />
                  Marked as duplicate of primary report <span className="font-mono font-semibold">{truncateId(report.duplicate_of, 12)}</span>
                </p>
              )}
              {relatedDuplicates.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {relatedDuplicates.map((dup) => (
                    <div
                      key={dup.id}
                      className="p-3 rounded-lg bg-navy-800 border border-navy-600 flex items-center justify-between gap-3 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-mono font-semibold text-white">{truncateId(dup.id, 10)}</p>
                        <p className="text-gray-400 truncate mt-0.5">{dup.address || dup.description || 'Duplicate cluster entry'}</p>
                      </div>
                      <StatusBadge status={dup.status} />
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </Modal>
  )
}
