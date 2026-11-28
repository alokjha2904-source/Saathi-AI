import React, { useEffect, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  AlertTriangle,
  Calendar,
  Check,
  Clock,
  Copy,
  Download,
  MapPin,
  Sparkles,
} from 'lucide-react'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import EmptyState from '../components/ui/EmptyState'
import { aiReportsAPI } from '../services/api'
import { useQueryErrorToast } from '../hooks/useQueryErrorToast'
import { formatDateTime, unwrapResponse } from '../utils/constants'

const REPORT_TYPES = [
  {
    id: 'weekly',
    title: 'Weekly Report',
    description: 'Comprehensive 7-day citywide infrastructure summary, SLA velocity, and emerging hotspots.',
    icon: Calendar,
    accent: 'text-blue-400 bg-blue-500/10 border-blue-500/30',
  },
  {
    id: 'critical',
    title: 'Critical Issues Summary',
    description: 'Immediate briefing on high-risk hazards requiring urgent municipal intervention.',
    icon: AlertTriangle,
    accent: 'text-red-400 bg-red-500/10 border-red-500/30',
  },
  {
    id: 'area',
    title: 'Area Analysis',
    description: 'Deep-dive AI assessment of infrastructure health for a specific ward, sector, or zone.',
    icon: MapPin,
    accent: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30',
  },
]

const QUICK_AREAS = ['Connaught Place', 'Dwarka', 'Rohini', 'South Delhi', 'Karol Bagh']

export default function AIReports() {
  const [selectedType, setSelectedType] = useState('weekly')
  const [areaName, setAreaName] = useState('')
  const [activeRequest, setActiveRequest] = useState(null)
  const [currentReport, setCurrentReport] = useState(null)
  const [history, setHistory] = useState([])
  const [copied, setCopied] = useState(false)

  const reportQuery = useQuery({
    queryKey: ['ai-report', activeRequest?.type, activeRequest?.area, activeRequest?.nonce],
    queryFn: async () => {
      let res
      if (activeRequest.type === 'weekly') {
        res = await aiReportsAPI.weekly()
      } else if (activeRequest.type === 'critical') {
        res = await aiReportsAPI.critical()
      } else {
        res = await aiReportsAPI.area(activeRequest.area)
      }
      const data = unwrapResponse(res)
      const text =
        typeof data === 'string'
          ? data
          : data?.report || data?.content || data?.summary || data?.text || JSON.stringify(data, null, 2)
      const mode = data?.mode || res?.data?.mode || 'local-template'
      return {
        id: activeRequest.nonce,
        type: activeRequest.type,
        area: activeRequest.area,
        mode,
        text,
        generatedAt: data?.generatedAt || data?.generated_at || new Date().toISOString(),
      }
    },
    enabled: Boolean(activeRequest),
    retry: false,
    staleTime: 0,
  })

  useQueryErrorToast(reportQuery.isError, reportQuery.error, 'Failed to generate AI report')

  useEffect(() => {
    if (reportQuery.data) {
      setCurrentReport(reportQuery.data)
      setHistory((prev) => {
        if (prev.some((item) => item.id === reportQuery.data.id)) return prev
        return [reportQuery.data, ...prev].slice(0, 3)
      })
    }
  }, [reportQuery.data])

  const handleGenerate = (e) => {
    e?.preventDefault()
    if (selectedType === 'area' && !areaName.trim()) {
      toast.error('Please enter an area or ward name for Area Analysis')
      return
    }
    setActiveRequest({
      type: selectedType,
      area: areaName.trim(),
      nonce: Date.now(),
    })
  }

  const handleDownload = () => {
    if (!currentReport?.text) return
    const slug =
      currentReport.type === 'area'
        ? `area-${currentReport.area.toLowerCase().replace(/\s+/g, '-')}`
        : currentReport.type
    const blob = new Blob([currentReport.text], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `civiceye-${slug}-report.txt`
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    toast.success('Report downloaded as .txt')
  }

  const handleCopy = async () => {
    if (!currentReport?.text) return
    await navigator.clipboard?.writeText(currentReport.text)
    setCopied(true)
    toast.success('Report copied to clipboard')
    setTimeout(() => setCopied(false), 2000)
  }

  const getTypeLabel = (type, area) => {
    if (type === 'weekly') return 'Weekly Report'
    if (type === 'critical') return 'Critical Summary'
    return area ? `Area: ${area}` : 'Area Analysis'
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">
          AI-Generated Infrastructure Reports
        </h2>
        <p className="text-sm text-gray-400 mt-0.5">
          Synthesize live civic incident telemetry into executive briefings and ward-level diagnostics
        </p>
      </div>

      {/* Report Type Selector (3 Interactive Cards) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {REPORT_TYPES.map((item) => {
          const Icon = item.icon
          const isSelected = selectedType === item.id
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSelectedType(item.id)}
              className={`text-left p-5 rounded-xl border transition-all duration-200 ${
                isSelected
                  ? 'bg-navy-700 border-blue-500 shadow-lg shadow-blue-500/10 ring-1 ring-blue-500/40'
                  : 'bg-navy-800 border-navy-600 hover:border-navy-400'
              }`}
            >
              <div className={`w-10 h-10 rounded-lg border flex items-center justify-center mb-3 ${item.accent}`}>
                <Icon size={20} />
              </div>
              <h3 className="text-base font-bold text-white">{item.title}</h3>
              <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{item.description}</p>
            </button>
          )
        })}
      </div>

      {/* Generation Controls Bar */}
      <form
        onSubmit={handleGenerate}
        className="bg-navy-800 border border-navy-600 rounded-xl p-5 flex flex-col md:flex-row md:items-end justify-between gap-4 shadow-lg shadow-black/20"
      >
        <div className="flex-1 space-y-2">
          {selectedType === 'area' ? (
            <>
              <label htmlFor="area-input" className="block text-xs font-semibold uppercase tracking-wider text-gray-400">
                Target Area / Municipal Zone
              </label>
              <input
                id="area-input"
                type="text"
                value={areaName}
                onChange={(e) => setAreaName(e.target.value)}
                placeholder="e.g., Connaught Place, Sector 18, Rohini..."
                className="w-full px-4 py-2.5 bg-navy-700 border border-navy-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-cyan-400"
              />
              <div className="flex flex-wrap items-center gap-1.5 pt-1">
                <span className="text-[11px] text-gray-500 mr-1">Quick select:</span>
                {QUICK_AREAS.map((zone) => (
                  <button
                    key={zone}
                    type="button"
                    onClick={() => setAreaName(zone)}
                    className="px-2 py-0.5 rounded bg-navy-700 hover:bg-navy-600 border border-navy-600 text-[11px] text-gray-300 hover:text-white transition-colors"
                  >
                    {zone}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="py-1">
              <p className="text-sm font-semibold text-white">
                Ready to generate {selectedType === 'weekly' ? 'Weekly Infrastructure Briefing' : 'Critical Hazards Summary'}
              </p>
              <p className="text-xs text-gray-400 mt-0.5">
                Aggregates live complaint records, risk scores, and resolution timelines from the CivicEye database.
              </p>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={reportQuery.isFetching}
          className="px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-cyan-500 hover:from-blue-500 hover:to-cyan-400 text-white text-sm font-bold shadow-lg shadow-blue-600/25 transition-all disabled:opacity-60 inline-flex items-center justify-center gap-2 shrink-0"
        >
          <Sparkles size={17} />
          <span>{reportQuery.isFetching ? 'Generating...' : 'Generate AI Report'}</span>
        </button>
      </form>

      {/* Generation History Chips (Last 3 Reports) */}
      {history.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-semibold text-gray-400 flex items-center gap-1.5 mr-1">
            <Clock size={13} />
            Recent History:
          </span>
          {history.map((item) => {
            const active = currentReport?.id === item.id
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setCurrentReport(item)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                  active
                    ? 'bg-blue-500/20 text-blue-300 border-blue-500/40'
                    : 'bg-navy-800 text-gray-300 border-navy-600 hover:border-navy-400'
                }`}
              >
                {getTypeLabel(item.type, item.area)} • {formatDateTime(item.generatedAt)}
              </button>
            )
          })}
        </div>
      )}

      {/* Report Display Area */}
      <div className="bg-navy-800 border border-navy-600 rounded-xl overflow-hidden shadow-lg shadow-black/20">
        {reportQuery.isFetching ? (
          <div className="py-20 px-6 flex flex-col items-center justify-center gap-4">
            <LoadingSpinner size="lg" color="text-cyan-400" />
            <div className="text-center">
              <p className="text-base font-semibold text-white">Generating report...</p>
              <p className="text-xs text-gray-400 mt-1">
                Analyzing infrastructure telemetry and compiling situational recommendations
              </p>
            </div>
          </div>
        ) : currentReport ? (
          <div>
            {/* Mode Indicator Banner */}
            <div
              className={`px-6 py-3 border-b flex flex-wrap items-center justify-between gap-3 text-xs font-semibold ${
                currentReport.mode === 'aws-bedrock'
                  ? 'bg-green-500/10 border-green-500/30 text-green-400'
                  : 'bg-yellow-500/10 border-yellow-500/30 text-yellow-300'
              }`}
            >
              <span>
                {currentReport.mode === 'aws-bedrock'
                  ? '✓ Generated by AWS Bedrock Claude'
                  : '⚠ Local Template Mode — AWS Bedrock not configured'}
              </span>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-900/70 hover:bg-navy-700 text-gray-200 border border-navy-500 transition-colors"
                >
                  {copied ? <Check size={13} className="text-green-400" /> : <Copy size={13} />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white transition-colors"
                >
                  <Download size={13} />
                  <span>Download Report</span>
                </button>
              </div>
            </div>

            {/* Scrollable Report Text */}
            <div className="p-6 max-h-[540px] overflow-y-auto bg-navy-950/60">
              <pre className="font-mono text-sm text-gray-100 whitespace-pre-wrap leading-relaxed">
                {currentReport.text}
              </pre>
            </div>
          </div>
        ) : (
          <EmptyState
            icon={Sparkles}
            title="No AI report generated yet"
            description="Select a report category above and click 'Generate AI Report' to produce an executive briefing."
            className="py-16"
          />
        )}
      </div>
    </div>
  )
}
