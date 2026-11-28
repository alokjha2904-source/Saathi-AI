import React from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard,
  Map,
  FileText,
  BarChart2,
  Sparkles,
  Settings,
  LogOut,
  X,
} from 'lucide-react'
import toast from 'react-hot-toast'
import { useAuthStore } from '../../store/authStore'

const NAV_ITEMS = [
  { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
  { to: '/map', label: 'Infrastructure Map', icon: Map },
  { to: '/complaints', label: 'Complaints', icon: FileText },
  { to: '/analytics', label: 'Analytics', icon: BarChart2 },
  { to: '/ai-reports', label: 'AI Reports', icon: Sparkles },
  { to: '/settings', label: 'Settings', icon: Settings },
]

export function CivicEyeLogo({ size = 34 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M18 3L5 8.5V17.5C5 25.8 10.55 33.45 18 35.5C25.45 33.45 31 25.8 31 17.5V8.5L18 3Z"
        fill="#111d35"
        stroke="#3b82f6"
        strokeWidth="2.2"
      />
      <circle cx="18" cy="18" r="5.5" stroke="#06b6d4" strokeWidth="2" />
      <circle cx="18" cy="18" r="2.2" fill="#3b82f6" />
    </svg>
  )
}

export default function Sidebar({ mobileOpen = false, onClose }) {
  const { user, logout } = useAuthStore()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    toast.success('Signed out of CivicEye AI')
    navigate('/login')
  }

  const sidebarContent = (
    <aside className="w-64 h-full bg-navy-800 border-r border-navy-600 flex flex-col shrink-0">
      {/* Brand Header */}
      <div className="px-5 py-5 border-b border-navy-600 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <CivicEyeLogo size={34} />
          <div>
            <div className="flex items-center gap-1.5">
              <span className="text-base font-bold tracking-tight text-white">CivicEye</span>
              <span className="text-xs font-bold px-1.5 py-0.5 rounded bg-blue-500/20 text-cyan-400 border border-blue-500/30">
                AI
              </span>
            </div>
            <p className="text-[11px] text-gray-400 font-medium">Smart Command Center</p>
          </div>
        </div>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="lg:hidden p-1.5 rounded-lg text-gray-400 hover:text-white hover:bg-navy-700"
            aria-label="Close navigation"
          >
            <X size={18} />
          </button>
        )}
      </div>

      {/* Navigation Links */}
      <nav className="flex-1 py-4 px-3 space-y-1 overflow-y-auto">
        <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-gray-500">
          Operations
        </p>
        {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            onClick={onClose}
            className={({ isActive }) =>
              `flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all duration-150 ${
                isActive
                  ? 'bg-navy-600 text-white border-l-2 border-blue-500 shadow-sm'
                  : 'text-gray-400 hover:bg-navy-700 hover:text-gray-100 border-l-2 border-transparent'
              }`
            }
          >
            <Icon size={18} className="shrink-0" />
            <span className="truncate">{label}</span>
          </NavLink>
        ))}
      </nav>

      {/* Bottom Admin User Panel */}
      <div className="p-4 border-t border-navy-600 bg-navy-900/40">
        <div className="flex items-center gap-3 mb-3">
          <div className="w-9 h-9 rounded-full bg-blue-600/20 border border-blue-500/40 flex items-center justify-center text-blue-400 font-bold text-sm shrink-0">
            {(user?.name || user?.email || 'A').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-white truncate">
              {user?.name || 'System Administrator'}
            </p>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="inline-block w-1.5 h-1.5 rounded-full bg-green-400" />
              <span className="text-[11px] uppercase tracking-wider font-semibold text-cyan-400">
                {user?.role || 'Admin'}
              </span>
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-semibold text-gray-300 bg-navy-700 hover:bg-red-500/15 hover:text-red-400 border border-navy-600 hover:border-red-500/30 transition-colors"
        >
          <LogOut size={15} />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  )

  return (
    <>
      {/* Desktop Permanent Sidebar */}
      <div className="hidden lg:block h-full">{sidebarContent}</div>

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  )
}
