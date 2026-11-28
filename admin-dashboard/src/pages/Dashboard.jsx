import React, { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  ArrowRight,
  Building2,
  CheckCircle,
  Clock,
  FileText,
  PieChart as PieChartIcon,
  RefreshCw,
  Search,
} from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import StatCard from '../components/ui/StatCard'
import RiskBadge from '../components/ui/RiskBadge'
import StatusBadge from '../components/ui/StatusBadge'
import EmptyState from '../components/ui/EmptyState'
import ComplaintDetailModal from '../components/complaints/ComplaintDetailModal'
import { analyticsAPI, reportsAPI, statsAPI } from '../services/api'
import { useQueryErrorToast } from '../hooks/useQueryErrorToast'
import {
  CHART_COLORS,
  formatDate,
  getCategoryMeta,
  truncateId,
  unwrapList,
  unwrapResponse,
} from '../utils/constants'

export default function Dashboard() {
  const [selectedReport, setSelectedReport] = useState(null)

  const statsQuery = useQuery({
    queryKey: ['admin-stats'],
    queryFn: async () => {
      const res = await statsAPI.getStats()
      return unwrapResponse(res) || {}
    },
  })

  const recentQuery = useQuery({
    queryKey: ['recent-reports'],
    queryFn: async () => {
      const res = await reportsAPI.getAll({ limit: 5, page: 1, sortBy: 'created_at', order: 'desc' })
      return unwrapList(res).slice(0, 5)
    },
  })

  const categoryQuery = useQuery({
    queryKey: ['dashboard-category-distribution'],
    queryFn: async () => {
      const res = await analyticsAPI.categoryDistribution()
      return unwrapList(res, ['categories', 'distribution', 'items'])
    },
  })

  useQueryErrorToast(statsQuery.isError, statsQuery.error, 'Failed to load command center KPIs')
  useQueryErrorToast(recentQuery.isError, recentQuery.error, 'Failed to load recent reports')

  const stats = statsQuery.data || {}

  const totalReports = stats.totalReports ?? stats.total_reports ?? stats.total ?? 0
  const criticalIssues = stats.criticalIssues ?? stats.critical_issues ?? stats.critical ?? 0
  const underInvestigation =
    stats.underInvestigation ??
    stats.under_investigation ??
    stats.inProgress ??
    stats.in_progress ??
    stats.pending ??
    0
  const resolvedCount = stats.resolved ?? stats.resolvedReports ?? stats.resolved_reports ?? 0
  const avgDaysRaw = stats.avgResolutionDays ?? stats.avg_resolution_days ?? stats.avgDays
  const avgDays =
    avgDaysRaw !== undefined && avgDaysRaw !== null ? Number(avgDaysRaw).toFixed(1) : '—'
  const activeDepartments =
    stats.activeDepartments ?? stats.active_departments ?? stats.departmentsCount ?? 5

  const recentReports = useMemo(() => {
    if (recentQuery.data && recentQuery.data.length > 0) return recentQuery.data
    if (Array.isArray(stats.recentReports)) return stats.recentReports.slice(0, 5)
    return []
  }, [recentQuery.data, stats.recentReports])

  const categoryChartData = useMemo(() => {
    const raw = categoryQuery.data || []
    return raw.map((item, idx) => {
      const rawCat = item.category || item.name || item.label || 'other'
      const meta = getCategoryMeta(rawCat, idx)
      return {
        name: meta.label,
        icon: meta.icon,
        value: Number(item.count ?? item.value ?? item.total ?? 0),
        color: meta.color || CHART_COLORS[idx % CHART_COLORS.length],
      }
    }).filter((d) => d.value > 0)
  }, [categoryQuery.data])

  const handleRefresh = () => {
    statsQuery.refetch()
    recentQuery.refetch()
    categoryQuery.refetch()
  }

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Overview</h2>
          <p className="text-sm text-gray-400 mt-0.5">Infrastructure Command Center</p>
        </div>
        <button
          type="button"
          onClick={handleRefresh}
          disabled={statsQuery.isFetching || recentQuery.isFetching}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 border border-navy-600 text-xs font-semibold text-gray-200 transition-colors disabled:opacity-50"
        >
          <RefreshCw
            size={14}
            className={statsQuery.isFetching || recentQuery.isFetching ? 'animate-spin text-blue-400' : 'text-blue-400'}
          />
          <span>Refresh Telemetry</span>
        </button>
      </div>

      {/* 6 StatCards: 2 Rows of 3 */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        <StatCard
          title="Total Reports"
          value={totalReports}
          icon={FileText}
          color="blue"
          change={stats.totalChange}
          subtitle="All civic infrastructure incidents"
          loading={statsQuery.isLoading}
        />
        <StatCard
          title="Critical Issues"
          value={criticalIssues}
          icon={AlertTriangle}
          color="red"
          change={stats.criticalChange}
          subtitle="Immediate safety intervention required"
          loading={statsQuery.isLoading}
        />
        <StatCard
          title="Under Investigation"
          value={underInvestigation}
          icon={Search}
          color="yellow"
          change={stats.investigationChange}
          subtitle="Verification, assigned & active work"
          loading={statsQuery.isLoading}
        />
        <StatCard
          title="Resolved"
          value={resolvedCount}
          icon={CheckCircle}
          color="green"
          change={stats.resolvedChange}
          subtitle="Verified and closed incidents"
          loading={statsQuery.isLoading}
        />
        <StatCard
          title="Avg Resolution Days"
          value={avgDays === '—' ? '—' : `${avgDays}d`}
          icon={Clock}
          color="cyan"
          subtitle="Mean turnaround time to closure"
          loading={statsQuery.isLoading}
        />
        <StatCard
          title="Active Departments"
          value={activeDepartments}
          icon={Building2}
          color="purple"
          subtitle="Connected municipal response units"
          loading={statsQuery.isLoading}
        />
      </div>

      {/* Recent Reports Table + Quick Mini Category PieChart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Reports Table */}
        <div className="xl:col-span-8 bg-navy-800 border border-navy-600 rounded-xl overflow-hidden shadow-lg shadow-black/20 flex flex-col">
          <div className="px-6 py-4 border-b border-navy-600 flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-white">Recent Infrastructure Reports</h3>
              <p className="text-xs text-gray-400 mt-0.5">Click any incident to inspect AI telemetry and update status</p>
            </div>
            <Link
              to="/complaints"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-400 hover:text-blue-300 transition-colors"
            >
              <span>View All</span>
              <ArrowRight size={14} />
            </Link>
          </div>

          {recentQuery.isLoading ? (
            <div className="p-6 space-y-3">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="h-11 bg-navy-700 animate-pulse rounded-lg" />
              ))}
            </div>
          ) : recentReports.length === 0 ? (
            <EmptyState
              icon={FileText}
              title="No recent reports found"
              description="Submitted citizen complaints will appear here once the backend API is connected."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-navy-600 bg-navy-900/50 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                    <th className="py-3 px-4">ID</th>
                    <th className="py-3 px-4">Category</th>
                    <th className="py-3 px-4">Area</th>
                    <th className="py-3 px-4">Risk</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy-600/60 text-sm">
                  {recentReports.map((report) => {
                    const cat = getCategoryMeta(report.category)
                    return (
                      <tr
                        key={report.id}
                        onClick={() => setSelectedReport(report)}
                        className="hover:bg-navy-700/70 cursor-pointer transition-colors"
                      >
                        <td className="py-3.5 px-4 font-mono text-xs text-cyan-400 font-semibold whitespace-nowrap">
                          {truncateId(report.id)}
                        </td>
                        <td className="py-3.5 px-4 whitespace-nowrap">
                          <span className="inline-flex items-center gap-2 text-gray-100 font-medium">
                            <span>{cat.icon}</span>
                            <span>{cat.label}</span>
                          </span>
                        </td>
                        <td className="py-3.5 px-4 text-gray-300 max-w-[200px] truncate">
                          {report.address || report.area || 'Location coordinates logged'}
                        </td>
                        <td className="py-3.5 px-4">
                          <RiskBadge level={report.risk_category || report.risk_level} />
                        </td>
                        <td className="py-3.5 px-4">
                          <StatusBadge status={report.status} />
                        </td>
                        <td className="py-3.5 px-4 text-right text-xs text-gray-400 whitespace-nowrap">
                          {formatDate(report.created_at)}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Quick Mini Category Chart */}
        <div className="xl:col-span-4 bg-navy-800 border border-navy-600 rounded-xl p-6 shadow-lg shadow-black/20 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-base font-bold text-white">Category Mix</h3>
              <p className="text-xs text-gray-400 mt-0.5">Distribution across civic verticals</p>
            </div>
            <Link
              to="/analytics"
              className="text-xs font-semibold text-cyan-400 hover:text-cyan-300 transition-colors"
            >
              Deep Dive →
            </Link>
          </div>

          {categoryQuery.isLoading ? (
            <div className="flex-1 flex items-center justify-center py-8">
              <div className="w-44 h-44 rounded-full bg-navy-700 animate-pulse" />
            </div>
          ) : categoryChartData.length === 0 ? (
            <EmptyState
              icon={PieChartIcon}
              title="No category metrics yet"
              description="Category breakdown will display once reports are indexed."
              className="py-8"
            />
          ) : (
            <div className="flex-1 flex flex-col justify-between gap-4">
              <div className="h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={categoryChartData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={48}
                      outerRadius={78}
                      paddingAngle={3}
                      stroke="#0d1526"
                      strokeWidth={2}
                    >
                      {categoryChartData.map((entry, idx) => (
                        <Cell key={entry.name + idx} fill={entry.color} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0d1526',
                        border: '1px solid #1e2d50',
                        borderRadius: '8px',
                        color: '#ffffff',
                        fontSize: '12px',
                      }}
                      itemStyle={{ color: '#e2e8f0' }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>

              <div className="space-y-2 max-h-40 overflow-y-auto pr-1">
                {categoryChartData.map((item) => (
                  <div key={item.name} className="flex items-center justify-between text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: item.color }}
                      />
                      <span className="truncate text-gray-300">
                        {item.icon} {item.name}
                      </span>
                    </div>
                    <span className="font-mono font-semibold text-white ml-2">{item.value}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <ComplaintDetailModal
        report={selectedReport}
        isOpen={Boolean(selectedReport)}
        onClose={() => setSelectedReport(null)}
      />
    </div>
  )
}
