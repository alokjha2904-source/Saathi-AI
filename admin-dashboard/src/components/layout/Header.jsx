import React, { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Bell, CheckCheck, Menu, Search } from 'lucide-react'
import { format } from 'date-fns'
import { useAuthStore } from '../../store/authStore'
import { notificationsAPI } from '../../services/api'
import { formatRelativeTime, unwrapList, unwrapResponse } from '../../utils/constants'

const PAGE_TITLES = {
  '/': { title: 'Overview', subtitle: 'Real-time Civic Infrastructure Monitoring' },
  '/map': { title: 'Infrastructure Map', subtitle: 'Geospatial Hazard & Incident Intelligence' },
  '/complaints': { title: 'Complaints', subtitle: 'Triage, Assignment & Resolution Verification' },
  '/analytics': { title: 'Analytics', subtitle: 'Trends, SLA Performance & Department Metrics' },
  '/ai-reports': { title: 'AI Reports', subtitle: 'Automated Situational & Executive Briefings' },
  '/settings': { title: 'Settings', subtitle: 'System Configuration & Diagnostics' },
}

export default function Header({ onOpenMobileNav }) {
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const user = useAuthStore((s) => s.user)

  const [searchTerm, setSearchTerm] = useState('')
  const [now, setNow] = useState(() => new Date())
  const [notifOpen, setNotifOpen] = useState(false)
  const notifRef = useRef(null)

  const pageMeta = PAGE_TITLES[location.pathname] || PAGE_TITLES['/']

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])

  useEffect(() => {
    const handleOutside = (e) => {
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [])

  const { data: unreadData } = useQuery({
    queryKey: ['notifications-unread-count'],
    queryFn: async () => {
      const res = await notificationsAPI.unreadCount()
      const data = unwrapResponse(res)
      return Number(data?.count ?? data?.unreadCount ?? data ?? 0) || 0
    },
    retry: false,
    refetchInterval: 45000,
  })

  const { data: notifications = [], isLoading: notifLoading } = useQuery({
    queryKey: ['notifications-list'],
    queryFn: async () => {
      const res = await notificationsAPI.list({ limit: 8 })
      return unwrapList(res, ['notifications', 'items'])
    },
    enabled: notifOpen,
    retry: false,
  })

  const markReadMutation = useMutation({
    mutationFn: (id) => notificationsAPI.markRead(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications-unread-count'] })
      queryClient.invalidateQueries({ queryKey: ['notifications-list'] })
    },
  })

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    const q = searchTerm.trim()
    navigate(q ? `/complaints?search=${encodeURIComponent(q)}` : '/complaints')
  }

  const unreadCount = unreadData || 0
  const initials = (user?.name || user?.email || 'AD')
    .split(/[\s@]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join('')

  return (
    <header className="h-16 bg-navy-800/90 backdrop-blur border-b border-navy-600 px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0 z-30">
      {/* Left: Mobile menu toggle + Page Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileNav}
          className="lg:hidden p-2 rounded-lg text-gray-400 hover:text-white hover:bg-navy-700"
          aria-label="Open navigation"
        >
          <Menu size={20} />
        </button>
        <div className="min-w-0">
          <h1 className="text-lg font-bold text-white truncate">{pageMeta.title}</h1>
          <p className="text-xs text-gray-400 hidden sm:block truncate">{pageMeta.subtitle}</p>
        </div>
      </div>

      {/* Center/Right: Search, Time, Notifications, User */}
      <div className="flex items-center gap-3 sm:gap-4">
        <form onSubmit={handleSearchSubmit} className="hidden md:flex items-center relative">
          <Search size={16} className="absolute left-3 text-gray-400 pointer-events-none" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Search complaints, areas..."
            className="w-56 lg:w-72 pl-9 pr-3 py-1.5 text-sm bg-navy-700 border border-navy-600 rounded-lg text-white placeholder-gray-400 focus:outline-none focus:border-blue-500 transition-colors"
          />
        </form>

        {/* Live Timestamp */}
        <div className="hidden xl:flex items-center gap-2 px-3 py-1.5 rounded-lg bg-navy-900/70 border border-navy-600 text-xs text-gray-300">
          <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse" />
          <span className="font-medium tabular-nums">{format(now, 'dd MMM yyyy • HH:mm')}</span>
        </div>

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => setNotifOpen((prev) => !prev)}
            className="relative p-2 rounded-lg bg-navy-700 border border-navy-600 text-gray-300 hover:text-white hover:border-navy-400 transition-colors"
            aria-label="Notifications"
          >
            <Bell size={18} />
            {unreadCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-red-500 text-white text-[10px] font-bold flex items-center justify-center shadow">
                {unreadCount > 99 ? '99+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-navy-800 border border-navy-500 rounded-xl shadow-2xl shadow-black/60 overflow-hidden z-50">
              <div className="px-4 py-3 border-b border-navy-600 flex items-center justify-between bg-navy-900/60">
                <span className="text-sm font-semibold text-white">Notifications</span>
                <span className="text-xs text-cyan-400 font-medium">{unreadCount} unread</span>
              </div>
              <div className="max-h-72 overflow-y-auto divide-y divide-navy-600/70">
                {notifLoading ? (
                  <div className="p-4 space-y-2">
                    <div className="h-10 bg-navy-700 animate-pulse rounded" />
                    <div className="h-10 bg-navy-700 animate-pulse rounded" />
                  </div>
                ) : notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-400">
                    No recent notifications.
                  </div>
                ) : (
                  notifications.map((n) => (
                    <div
                      key={n.id}
                      onClick={() => {
                        if (!n.is_read) markReadMutation.mutate(n.id)
                      }}
                      className={`p-3.5 cursor-pointer hover:bg-navy-700/60 transition-colors ${
                        !n.is_read ? 'bg-blue-500/5' : ''
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold text-white">{n.title || 'System Alert'}</p>
                        {!n.is_read && <span className="w-2 h-2 rounded-full bg-blue-500 shrink-0 mt-1" />}
                      </div>
                      <p className="text-xs text-gray-400 mt-1 line-clamp-2">{n.body || n.message}</p>
                      <div className="flex items-center justify-between mt-1.5 text-[10px] text-gray-500">
                        <span>{formatRelativeTime(n.created_at)}</span>
                        {n.is_read && (
                          <span className="inline-flex items-center gap-1 text-green-400">
                            <CheckCheck size={11} /> Read
                          </span>
                        )}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* User Avatar */}
        <div
          className="w-9 h-9 rounded-full bg-blue-600 flex items-center justify-center text-white text-xs font-bold border border-blue-400/40 shadow-sm shrink-0"
          title={user?.name || user?.email || 'Administrator'}
        >
          {initials || 'AD'}
        </div>
      </div>
    </header>
  )
}
