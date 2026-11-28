import React, { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileText,
  ImageOff,
  RotateCcw,
  Search,
} from 'lucide-react'
import RiskBadge from '../components/ui/RiskBadge'
import StatusBadge from '../components/ui/StatusBadge'
import EmptyState from '../components/ui/EmptyState'
import ComplaintDetailModal from '../components/complaints/ComplaintDetailModal'
import { reportsAPI, resolveAssetUrl } from '../services/api'
import { useDebounce } from '../hooks/useDebounce'
import { useQueryErrorToast } from '../hooks/useQueryErrorToast'
import {
  CATEGORY_META,
  RISK_OPTIONS,
  STATUS_OPTIONS,
  formatDate,
  getCategoryMeta,
  truncateId,
  unwrapResponse,
} from '../utils/constants'

const PAGE_SIZE = 10

const FILTER_CATEGORIES = Object.entries(CATEGORY_META)
  .filter(([key]) => !['roads', 'water', 'sanitation', 'electrical', 'footpath', 'road_damage', 'waterlogging'].includes(key))
  .map(([value, meta]) => ({ value, label: `${meta.icon} ${meta.label}` }))

export default function Complaints() {
  const [searchParams, setSearchParams] = useSearchParams()
  const initialQuery = searchParams.get('search') || ''

  const [search, setSearch] = useState(initialQuery)
  const debouncedSearch = useDebounce(search, 350)

  const [category, setCategory] = useState('')
  const [status, setStatus] = useState('')
  const [risk, setRisk] = useState('')
  const [startDate, setStartDate] = useState('')
  const [endDate, setEndDate] = useState('')
  const [sortBy, setSortBy] = useState('created_at')
  const [sortOrder, setSortOrder] = useState('desc')
  const [page, setPage] = useState(1)
  const [selectedReport, setSelectedReport] = useState(null)

  useEffect(() => {
    const paramSearch = searchParams.get('search') || ''
    if (paramSearch !== search) {
      setSearch(paramSearch)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams])

  useEffect(() => {
    setPage(1)
  }, [debouncedSearch, category, status, risk, startDate, endDate, sortBy, sortOrder])

  const queryParams = useMemo(() => {
    const params = {
      page,
      limit: PAGE_SIZE,
      sortBy,
      order: sortOrder,
    }
    if (debouncedSearch.trim()) params.search = debouncedSearch.trim()
    if (category) params.category = category
    if (status) params.status = status
    if (risk) params.risk_category = risk
    if (startDate) params.startDate = startDate
    if (endDate) params.endDate = endDate
    return params
  }, [page, debouncedSearch, category, status, risk, startDate, endDate, sortBy, sortOrder])

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['admin-reports', queryParams],
    queryFn: async () => {
      const res = await reportsAPI.getAll(queryParams)
      const payload = unwrapResponse(res)
      if (Array.isArray(payload)) {
        return {
          items: payload,
          total: payload.length,
          totalPages: Math.max(1, Math.ceil(payload.length / PAGE_SIZE)),
          clientPaginated: true,
        }
      }
      const items = payload?.reports || payload?.items || payload?.results || payload?.rows || []
      const pagination = payload?.pagination || res?.data?.pagination || {}
      const total = Number(payload?.total ?? pagination.total ?? items.length)
      const totalPages = Number(
        payload?.totalPages ?? pagination.totalPages ?? Math.max(1, Math.ceil(total / PAGE_SIZE))
      )
      return {
        items,
        total,
        totalPages,
        clientPaginated: false,
      }
    },
    placeholderData: keepPreviousData,
  })

  useQueryErrorToast(isError, error, 'Failed to load complaints')

  const displayedReports = useMemo(() => {
    const items = data?.items || []
    if (data?.clientPaginated && items.length > PAGE_SIZE) {
      const start = (page - 1) * PAGE_SIZE
      return items.slice(start, start + PAGE_SIZE)
    }
    return items
  }, [data, page])

  const totalCount = data?.total ?? 0
  const totalPages = Math.max(1, data?.totalPages ?? 1)

  const toggleSort = (field) => {
    if (sortBy === field) {
      setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortBy(field)
      setSortOrder('desc')
    }
  }

  const renderSortIcon = (field) => {
    if (sortBy !== field) return <ArrowUpDown size={13} className="text-gray-500" />
    return sortOrder === 'asc' ? (
      <ArrowUp size={13} className="text-cyan-400" />
    ) : (
      <ArrowDown size={13} className="text-cyan-400" />
    )
  }

  const hasFilters = Boolean(search || category || status || risk || startDate || endDate)

  const resetFilters = () => {
    setSearch('')
    setCategory('')
    setStatus('')
    setRisk('')
    setStartDate('')
    setEndDate('')
    if (searchParams.has('search')) {
      setSearchParams({})
    }
  }

  return (
    <div className="space-y-5">
      {/* Search + Filter Controls Card */}
      <div className="bg-navy-800 border border-navy-600 rounded-xl p-5 space-y-4 shadow-lg shadow-black/20">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          {/* Debounced Search */}
          <div className="relative flex-1 max-w-xl">
            <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by complaint description, area, landmark or ID..."
              className="w-full pl-10 pr-4 py-2.5 bg-navy-700 border border-navy-600 rounded-lg text-sm text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 transition-colors"
            />
          </div>

          {/* Sort Buttons */}
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-gray-400 mr-1">Sort by:</span>
            <button
              type="button"
              onClick={() => toggleSort('created_at')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                sortBy === 'created_at'
                  ? 'bg-navy-600 border-blue-500 text-white'
                  : 'bg-navy-700 border-navy-600 text-gray-300 hover:text-white'
              }`}
            >
              <span>Date</span>
              {renderSortIcon('created_at')}
            </button>
            <button
              type="button"
              onClick={() => toggleSort('risk_score')}
              className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                sortBy === 'risk_score'
                  ? 'bg-navy-600 border-blue-500 text-white'
                  : 'bg-navy-700 border-navy-600 text-gray-300 hover:text-white'
              }`}
            >
              <span>Risk Score</span>
              {renderSortIcon('risk_score')}
            </button>
          </div>
        </div>

        {/* Filter Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter by category"
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
          >
            <option value="">All Categories</option>
            {FILTER_CATEGORIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filter by status"
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
          >
            <option value="">All Statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            value={risk}
            onChange={(e) => setRisk(e.target.value)}
            aria-label="Filter by risk level"
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
          >
            <option value="">All Risk Levels</option>
            {RISK_OPTIONS.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            aria-label="Start date"
            className="px-3 py-2 bg-navy-700 border border-navy-600 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
          />

          <div className="flex items-center gap-2">
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              aria-label="End date"
              className="flex-1 min-w-0 px-3 py-2 bg-navy-700 border border-navy-600 rounded-lg text-xs text-white focus:outline-none focus:border-blue-500"
            />
            {hasFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title="Clear all filters"
                className="p-2 rounded-lg bg-navy-700 hover:bg-navy-600 border border-navy-600 text-gray-300 hover:text-white transition-colors shrink-0"
              >
                <RotateCcw size={14} />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Complaints Table Card */}
      <div className="bg-navy-800 border border-navy-600 rounded-xl overflow-hidden shadow-lg shadow-black/20">
        <div className="px-6 py-3.5 border-b border-navy-600 flex flex-wrap items-center justify-between gap-2 bg-navy-900/40">
          <p className="text-xs font-medium text-gray-400">
            Showing <span className="text-white font-semibold">{displayedReports.length}</span> of{' '}
            <span className="text-white font-semibold">{totalCount}</span> complaints
          </p>
          <p className="text-xs text-gray-400">
            Page <span className="text-white font-semibold">{page}</span> of{' '}
            <span className="text-white font-semibold">{totalPages}</span>
          </p>
        </div>

        {isLoading ? (
          <div className="p-6 space-y-3">
            {[...Array(6)].map((_, idx) => (
              <div key={idx} className="h-14 bg-navy-700 animate-pulse rounded-lg" />
            ))}
          </div>
        ) : displayedReports.length === 0 ? (
          <EmptyState
            icon={FileText}
            title="No complaints match your filters"
            description="Adjust your search query or filter selections, or wait for new field submissions."
            action={
              hasFilters ? (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white transition-colors"
                >
                  Clear Filters
                </button>
              ) : null
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-navy-600 bg-navy-900/60 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
                  <th className="py-3 px-4">Thumbnail</th>
                  <th className="py-3 px-4">ID</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Risk Score</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-navy-600/60 text-sm">
                {displayedReports.map((report) => {
                  const cat = getCategoryMeta(report.category)
                  const thumb = resolveAssetUrl(report.image_url)
                  const score = Number(report.risk_score ?? 0)

                  return (
                    <tr
                      key={report.id}
                      onClick={() => setSelectedReport(report)}
                      className="hover:bg-navy-700/70 cursor-pointer transition-colors"
                    >
                      <td className="py-3 px-4">
                        <div className="w-12 h-10 rounded-lg overflow-hidden bg-navy-900 border border-navy-600 flex items-center justify-center shrink-0">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={cat.label}
                              className="w-full h-full object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = 'none'
                              }}
                            />
                          ) : (
                            <ImageOff size={15} className="text-gray-500" />
                          )}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-xs font-semibold text-cyan-400 whitespace-nowrap">
                        {truncateId(report.id)}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2 font-medium text-white">
                          <span>{cat.icon}</span>
                          <span>{cat.label}</span>
                        </div>
                      </td>
                      <td className="py-3 px-4 max-w-[230px]">
                        <p className="text-gray-200 truncate text-xs font-medium">
                          {report.address || report.area || 'Address unavailable'}
                        </p>
                        {report.latitude !== undefined && report.longitude !== undefined && (
                          <p className="text-[11px] font-mono text-gray-500 mt-0.5">
                            {Number(report.latitude).toFixed(4)}, {Number(report.longitude).toFixed(4)}
                          </p>
                        )}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-white text-xs w-7">{score}</span>
                          <RiskBadge level={report.risk_category || report.risk_level} />
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <StatusBadge status={report.status} />
                      </td>
                      <td className="py-3 px-4 text-xs text-gray-400 whitespace-nowrap">
                        {formatDate(report.created_at)}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation()
                            setSelectedReport(report)
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-700 hover:bg-blue-600 border border-navy-500 hover:border-blue-500 text-xs font-semibold text-gray-200 hover:text-white transition-colors"
                        >
                          <Eye size={13} />
                          <span>Inspect</span>
                        </button>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination Footer */}
        {totalPages > 1 && (
          <div className="px-6 py-4 border-t border-navy-600 flex items-center justify-between gap-4 bg-navy-900/40">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-600 border border-navy-600 text-xs font-semibold text-gray-200 disabled:opacity-40 transition-colors"
            >
              <ChevronLeft size={14} />
              Previous
            </button>
            <div className="flex items-center gap-1.5">
              {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                const startPage = Math.max(1, Math.min(page - 2, totalPages - 4))
                const pageNum = startPage + i
                if (pageNum > totalPages) return null
                return (
                  <button
                    key={pageNum}
                    type="button"
                    onClick={() => setPage(pageNum)}
                    className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${
                      page === pageNum
                        ? 'bg-blue-600 text-white'
                        : 'bg-navy-700 hover:bg-navy-600 text-gray-300'
                    }`}
                  >
                    {pageNum}
                  </button>
                )
              })}
            </div>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-navy-700 hover:bg-navy-600 border border-navy-600 text-xs font-semibold text-gray-200 disabled:opacity-40 transition-colors"
            >
              Next
              <ChevronRight size={14} />
            </button>
          </div>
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
