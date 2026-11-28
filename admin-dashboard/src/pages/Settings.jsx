import React, { useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import {
  Activity,
  Cpu,
  Info,
  Server,
  Shield,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react'
import { useAuthStore } from '../store/authStore'
import { BASE_URL, healthAPI, statsAPI } from '../services/api'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { getApiErrorMessage } from '../utils/constants'

const TECH_STACK = [
  'React 18',
  'Vite 5',
  'Tailwind CSS 3',
  'TanStack Query v5',
  'Zustand',
  'Recharts',
  'Leaflet & OpenStreetMap',
  'Axios',
]

export default function Settings() {
  const user = useAuthStore((s) => s.user)
  const [connectionResult, setConnectionResult] = useState(null)

  const healthQuery = useQuery({
    queryKey: ['api-connection-test'],
    queryFn: async () => {
      const started = performance.now()
      try {
        const res = await healthAPI.check()
        const latencyMs = Math.round(performance.now() - started)
        return {
          ok: true,
          status: res.status,
          latencyMs,
          endpoint: '/api/health',
          details: res.data?.status || res.data?.message || 'Service healthy',
        }
      } catch (healthErr) {
        if (healthErr?.response?.status === 404) {
          const fallbackStart = performance.now()
          const statsRes = await statsAPI.getStats()
          const latencyMs = Math.round(performance.now() - fallbackStart)
          return {
            ok: true,
            status: statsRes.status,
            latencyMs,
            endpoint: '/api/admin/stats',
            details: 'API reachable and authenticated',
          }
        }
        throw healthErr
      }
    },
    enabled: false,
    retry: false,
  })

  const handleTestConnection = async () => {
    const result = await healthQuery.refetch()
    if (result.isSuccess && result.data) {
      setConnectionResult(result.data)
      toast.success(`Connected to API (${result.data.latencyMs}ms)`)
    } else if (result.error) {
      const msg = getApiErrorMessage(result.error, 'Connection test failed')
      setConnectionResult({
        ok: false,
        status: result.error?.response?.status || 'ERR',
        details: msg,
      })
      toast.error(msg)
    }
  }

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h2 className="text-2xl font-bold text-white tracking-tight">System Settings</h2>
        <p className="text-sm text-gray-400 mt-0.5">
          Command center configuration, API diagnostics, and operator profile
        </p>
      </div>

      {/* Admin Profile Section (Read-Only) */}
      <section className="bg-navy-800 border border-navy-600 rounded-xl p-6 shadow-lg shadow-black/20">
        <div className="flex items-center gap-2.5 mb-5">
          <div className="p-2 rounded-lg bg-blue-500/10 text-blue-400 border border-blue-500/20">
            <User size={18} />
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Administrator Profile</h3>
            <p className="text-xs text-gray-400">Authenticated command center session details (read-only)</p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-600">
            <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">Officer Name</p>
            <p className="text-sm font-semibold text-white mt-1">
              {user?.name || 'System Administrator'}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-600">
            <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">Email Address</p>
            <p className="text-sm font-semibold text-white mt-1 truncate">
              {user?.email || 'admin@civiceye.in'}
            </p>
          </div>
          <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-600">
            <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">Access Role</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 uppercase">
                <Shield size={11} />
                {user?.role || 'admin'}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* API Configuration Section */}
      <section className="bg-navy-800 border border-navy-600 rounded-xl p-6 shadow-lg shadow-black/20 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-cyan-500/10 text-cyan-400 border border-cyan-500/20">
              <Server size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">API Configuration</h3>
              <p className="text-xs text-gray-400">Backend endpoint and live connectivity verification</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleTestConnection}
            disabled={healthQuery.isFetching}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold transition-colors disabled:opacity-60"
          >
            {healthQuery.isFetching ? (
              <>
                <LoadingSpinner size="xs" color="text-white" />
                <span>Testing...</span>
              </>
            ) : (
              <>
                <Activity size={14} />
                <span>Test Connection</span>
              </>
            )}
          </button>
        </div>

        <div className="p-4 rounded-xl bg-navy-900/70 border border-navy-600 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <p className="text-[11px] uppercase tracking-wider text-gray-400 font-semibold">Configured Base URL</p>
            <p className="text-sm font-mono text-cyan-300 mt-1">{BASE_URL}</p>
          </div>
          <span className="text-xs text-gray-400">
            Env key: <code className="text-gray-200 font-mono">VITE_API_URL</code>
          </span>
        </div>

        {connectionResult && (
          <div
            className={`p-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 text-xs ${
              connectionResult.ok
                ? 'bg-green-500/10 border-green-500/30 text-green-300'
                : 'bg-red-500/10 border-red-500/30 text-red-300'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {connectionResult.ok ? <Wifi size={16} /> : <WifiOff size={16} />}
              <div>
                <p className="font-semibold">
                  {connectionResult.ok ? 'Backend API Reachable' : 'Backend API Unreachable'}
                </p>
                <p className="opacity-85 mt-0.5">{connectionResult.details}</p>
              </div>
            </div>
            <div className="font-mono text-xs">
              HTTP {connectionResult.status}
              {connectionResult.latencyMs !== undefined && ` • ${connectionResult.latencyMs}ms`}
            </div>
          </div>
        )}
      </section>

      {/* About Section */}
      <section className="bg-navy-800 border border-navy-600 rounded-xl p-6 shadow-lg shadow-black/20 space-y-5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-purple-500/10 text-purple-400 border border-purple-500/20">
              <Info size={18} />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">About CivicEye AI</h3>
              <p className="text-xs text-gray-400">Platform release metadata and AI inference modes</p>
            </div>
          </div>
          <span className="px-2.5 py-1 rounded-full bg-navy-700 border border-navy-500 text-xs font-mono font-semibold text-cyan-400">
            v1.0.0
          </span>
        </div>

        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2.5">
            Technology Stack
          </p>
          <div className="flex flex-wrap gap-2">
            {TECH_STACK.map((tech) => (
              <span
                key={tech}
                className="px-3 py-1 rounded-lg bg-navy-900/70 border border-navy-600 text-xs font-medium text-gray-200"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>

        <div className="p-4 rounded-xl bg-navy-900/70 border border-yellow-500/25 flex items-start gap-3 text-xs text-gray-300 leading-relaxed">
          <Cpu size={18} className="text-yellow-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-white mb-1">AI Processing Modes Disclaimer</p>
            <p>
              CivicEye AI automatically adapts based on backend service availability. Visual hazard detection
              runs on YOLOv8 / Python AI microservices when online and falls back to rule-based heuristic scoring
              if unavailable. Executive briefings use AWS Bedrock Claude when AWS credentials are configured, or
              structured local analytical templates otherwise. Always review AI verdicts before finalizing
              municipal dispatch or resolution closure.
            </p>
          </div>
        </div>
      </section>
    </div>
  )
}
