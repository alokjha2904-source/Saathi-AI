import React, { useMemo } from 'react'
import { useQuery } from '@tanstack/react-query'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { BarChart2, RefreshCw } from 'lucide-react'
import EmptyState from '../components/ui/EmptyState'
import { analyticsAPI } from '../services/api'
import { useQueryErrorToast } from '../hooks/useQueryErrorToast'
import {
  CHART_COLORS,
  RISK_COLOR_MAP,
  getCategoryMeta,
  normalizeRiskKey,
  unwrapList,
} from '../utils/constants'

const DARK_TOOLTIP_STYLE = {
  backgroundColor: '#0d1526',
  border: '1px solid #1e2d50',
  borderRadius: '10px',
  color: '#ffffff',
  fontSize: '12px',
  boxShadow: '0 10px 25px rgba(0, 0, 0, 0.5)',
}

function ChartCard({ title, subtitle, loading, isEmpty, fullWidth = false, children }) {
  return (
    <div
      className={`bg-navy-800 border border-navy-600 rounded-xl p-6 shadow-lg shadow-black/20 flex flex-col ${
        fullWidth ? 'lg:col-span-2' : ''
      }`}
    >
      <div className="mb-5">
        <h3 className="text-base font-bold text-white">{title}</h3>
        {subtitle && <p className="text-xs text-gray-400 mt-0.5">{subtitle}</p>}
      </div>
      <div className="flex-1 min-h-[280px] flex items-center justify-center">
        {loading ? (
          <div className="w-full h-[260px] bg-navy-700/70 animate-pulse rounded-xl" />
        ) : isEmpty ? (
          <EmptyState
            icon={BarChart2}
            title="No analytics data available"
            description="Metrics will populate automatically once report telemetry is recorded."
            className="py-6"
          />
        ) : (
          <div className="w-full h-[280px]">{children}</div>
        )}
      </div>
    </div>
  )
}

export default function Analytics() {
  const categoryQuery = useQuery({
    queryKey: ['analytics-category-distribution'],
    queryFn: async () => unwrapList(await analyticsAPI.categoryDistribution(), ['categories', 'distribution', 'items']),
  })

  const trendsQuery = useQuery({
    queryKey: ['analytics-monthly-trends'],
    queryFn: async () => unwrapList(await analyticsAPI.monthlyTrends(), ['trends', 'months', 'items']),
  })

  const areaQuery = useQuery({
    queryKey: ['analytics-area-distribution'],
    queryFn: async () => unwrapList(await analyticsAPI.areaDistribution(), ['areas', 'distribution', 'items']),
  })

  const resolutionQuery = useQuery({
    queryKey: ['analytics-resolution-performance'],
    queryFn: async () => unwrapList(await analyticsAPI.resolutionPerformance(), ['performance', 'months', 'items']),
  })

  const riskQuery = useQuery({
    queryKey: ['analytics-risk-distribution'],
    queryFn: async () => unwrapList(await analyticsAPI.riskDistribution(), ['risks', 'distribution', 'items']),
  })

  const deptQuery = useQuery({
    queryKey: ['analytics-department-performance'],
    queryFn: async () => unwrapList(await analyticsAPI.departmentPerformance(), ['departments', 'performance', 'items']),
  })

  useQueryErrorToast(categoryQuery.isError, categoryQuery.error, 'Failed to load category analytics')
  useQueryErrorToast(trendsQuery.isError, trendsQuery.error, 'Failed to load monthly trends')
  useQueryErrorToast(areaQuery.isError, areaQuery.error, 'Failed to load area distribution')
  useQueryErrorToast(resolutionQuery.isError, resolutionQuery.error, 'Failed to load resolution performance')
  useQueryErrorToast(riskQuery.isError, riskQuery.error, 'Failed to load risk distribution')
  useQueryErrorToast(deptQuery.isError, deptQuery.error, 'Failed to load department performance')

  const categoryData = useMemo(() => {
    return (categoryQuery.data || [])
      .map((item, idx) => {
        const meta = getCategoryMeta(item.category || item.name || item.label, idx)
        return {
          name: meta.label,
          icon: meta.icon,
          value: Number(item.count ?? item.value ?? item.total ?? 0),
          color: meta.color || CHART_COLORS[idx % CHART_COLORS.length],
        }
      })
      .filter((d) => d.value > 0)
  }, [categoryQuery.data])

  const trendsData = useMemo(() => {
    return (trendsQuery.data || []).map((item) => ({
      month: item.month || item.label || item.period || '—',
      filed: Number(item.filed ?? item.total ?? item.reported ?? item.count ?? 0),
      resolved: Number(item.resolved ?? item.closed ?? item.resolved_count ?? 0),
    }))
  }, [trendsQuery.data])

  const areaData = useMemo(() => {
    return (areaQuery.data || [])
      .slice(0, 10)
      .map((item) => ({
        area: item.area || item.location || item.address || item.name || 'Unknown Area',
        count: Number(item.count ?? item.total ?? item.value ?? 0),
      }))
  }, [areaQuery.data])

  const resolutionData = useMemo(() => {
    return (resolutionQuery.data || []).map((item) => ({
      month: item.month || item.label || item.period || '—',
      avgDays: Number(
        item.avgDays ?? item.avg_days ?? item.average_days ?? item.days ?? 0
      ),
    }))
  }, [resolutionQuery.data])

  const riskData = useMemo(() => {
    return (riskQuery.data || []).map((item) => {
      const rawLevel = item.risk_category || item.risk || item.level || item.name || 'low'
      const key = normalizeRiskKey(rawLevel)
      return {
        level: key.charAt(0).toUpperCase() + key.slice(1),
        count: Number(item.count ?? item.value ?? item.total ?? 0),
        color: RISK_COLOR_MAP[key] || '#3b82f6',
      }
    })
  }, [riskQuery.data])

  const deptData = useMemo(() => {
    return (deptQuery.data || []).map((item) => ({
      department: (item.department || item.name || item.assigned_department || 'Unassigned')
        .replace(/Public Works Department/i, 'PWD')
        .replace(/Authority|Division|Board|Wing/gi, '')
        .trim(),
      assigned: Number(item.assigned ?? item.total ?? item.count ?? 0),
      resolved: Number(item.resolved ?? item.completed ?? item.resolved_count ?? 0),
    }))
  }, [deptQuery.data])

  const isRefreshing =
    categoryQuery.isFetching ||
    trendsQuery.isFetching ||
    areaQuery.isFetching ||
    resolutionQuery.isFetching ||
    riskQuery.isFetching ||
    deptQuery.isFetching

  const refreshAll = () => {
    categoryQuery.refetch()
    trendsQuery.refetch()
    areaQuery.refetch()
    resolutionQuery.refetch()
    riskQuery.refetch()
    deptQuery.refetch()
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-white tracking-tight">Infrastructure Analytics</h2>
          <p className="text-sm text-gray-400 mt-0.5">
            Longitudinal trends, hotspot distribution, and municipal SLA metrics
          </p>
        </div>
        <button
          type="button"
          onClick={refreshAll}
          disabled={isRefreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-navy-800 hover:bg-navy-700 border border-navy-600 text-xs font-semibold text-gray-200 transition-colors disabled:opacity-50"
        >
          <RefreshCw size={14} className={isRefreshing ? 'animate-spin text-cyan-400' : 'text-cyan-400'} />
          <span>Refresh All Charts</span>
        </button>
      </div>

      {/* Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* 1. Monthly Trends (Full Width AreaChart) */}
        <ChartCard
          title="Monthly Complaint Trends"
          subtitle="Filed vs. Resolved civic infrastructure incidents over time"
          loading={trendsQuery.isLoading}
          isEmpty={trendsData.length === 0}
          fullWidth
        >
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendsData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <defs>
                <linearGradient id="filedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="resolvedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d50" />
              <XAxis dataKey="month" tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" allowDecimals={false} />
              <Tooltip contentStyle={DARK_TOOLTIP_STYLE} />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#9ca3af' }} />
              <Area
                type="monotone"
                dataKey="filed"
                name="Filed"
                stroke="#3b82f6"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#filedGrad)"
              />
              <Area
                type="monotone"
                dataKey="resolved"
                name="Resolved"
                stroke="#10b981"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#resolvedGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 2. Category Distribution (PieChart with Emoji Legend) */}
        <ChartCard
          title="Category Distribution"
          subtitle="Breakdown by infrastructure failure type"
          loading={categoryQuery.isLoading}
          isEmpty={categoryData.length === 0}
        >
          <div className="h-full flex flex-col sm:flex-row items-center gap-4">
            <div className="w-full sm:w-1/2 h-60">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={categoryData}
                    dataKey="value"
                    nameKey="name"
                    cx="50%"
                    cy="50%"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={3}
                    stroke="#0d1526"
                    strokeWidth={2}
                  >
                    {categoryData.map((entry, idx) => (
                      <Cell key={entry.name + idx} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip contentStyle={DARK_TOOLTIP_STYLE} itemStyle={{ color: '#e2e8f0' }} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="w-full sm:w-1/2 space-y-2 max-h-60 overflow-y-auto pr-1">
              {categoryData.map((item) => (
                <div
                  key={item.name}
                  className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-navy-900/60 border border-navy-600/70 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: item.color }}
                    />
                    <span className="truncate text-gray-200">
                      {item.icon} {item.name}
                    </span>
                  </div>
                  <span className="font-mono font-bold text-white ml-2">{item.value}</span>
                </div>
              ))}
            </div>
          </div>
        </ChartCard>

        {/* 3. Area Distribution (Horizontal BarChart - Top 10 Areas) */}
        <ChartCard
          title="Top 10 Areas by Issue Volume"
          subtitle="High-density complaint zones across the city"
          loading={areaQuery.isLoading}
          isEmpty={areaData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={areaData} layout="vertical" margin={{ top: 5, right: 20, left: 20, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d50" horizontal={false} />
              <XAxis type="number" tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" allowDecimals={false} />
              <YAxis
                type="category"
                dataKey="area"
                width={110}
                tick={{ fill: '#9ca3af', fontSize: 11 }}
                stroke="#1e2d50"
              />
              <Tooltip contentStyle={DARK_TOOLTIP_STYLE} cursor={{ fill: 'rgba(30, 45, 80, 0.3)' }} />
              <Bar dataKey="count" name="Complaints" fill="#06b6d4" radius={[0, 6, 6, 0]} barSize={16} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 4. Resolution Performance (LineChart) */}
        <ChartCard
          title="Resolution Turnaround Performance"
          subtitle="Average days from report filing to verified closure"
          loading={resolutionQuery.isLoading}
          isEmpty={resolutionData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={resolutionData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d50" />
              <XAxis dataKey="month" tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" unit="d" />
              <Tooltip
                contentStyle={DARK_TOOLTIP_STYLE}
                formatter={(val) => [`${val} days`, 'Avg Resolution']}
              />
              <Line
                type="monotone"
                dataKey="avgDays"
                name="Avg Resolution Days"
                stroke="#8b5cf6"
                strokeWidth={3}
                dot={{ r: 4, fill: '#8b5cf6', stroke: '#0d1526', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#06b6d4' }}
              />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 5. Risk Distribution (Color-coded BarChart) */}
        <ChartCard
          title="Risk Severity Distribution"
          subtitle="Incidents segmented by AI-calculated hazard severity"
          loading={riskQuery.isLoading}
          isEmpty={riskData.length === 0}
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={riskData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d50" vertical={false} />
              <XAxis dataKey="level" tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" allowDecimals={false} />
              <Tooltip contentStyle={DARK_TOOLTIP_STYLE} cursor={{ fill: 'rgba(30, 45, 80, 0.3)' }} />
              <Bar dataKey="count" name="Reports" radius={[6, 6, 0, 0]} barSize={44}>
                {riskData.map((entry, idx) => (
                  <Cell key={entry.level + idx} fill={entry.color} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>

        {/* 6. Department Performance (Grouped BarChart) */}
        <ChartCard
          title="Department Resolution Efficiency"
          subtitle="Assigned vs. Resolved workload by municipal department"
          loading={deptQuery.isLoading}
          isEmpty={deptData.length === 0}
          fullWidth
        >
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={deptData} margin={{ top: 10, right: 20, left: 0, bottom: 5 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1e2d50" vertical={false} />
              <XAxis dataKey="department" tick={{ fill: '#9ca3af', fontSize: 11 }} stroke="#1e2d50" />
              <YAxis tick={{ fill: '#9ca3af', fontSize: 12 }} stroke="#1e2d50" allowDecimals={false} />
              <Tooltip contentStyle={DARK_TOOLTIP_STYLE} cursor={{ fill: 'rgba(30, 45, 80, 0.3)' }} />
              <Legend wrapperStyle={{ fontSize: '12px', color: '#9ca3af' }} />
              <Bar dataKey="assigned" name="Assigned" fill="#06b6d4" radius={[6, 6, 0, 0]} barSize={26} />
              <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[6, 6, 0, 0]} barSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </ChartCard>
      </div>
    </div>
  )
}
