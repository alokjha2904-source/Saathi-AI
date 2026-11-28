import React, { useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { AlertCircle, Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { authAPI } from '../services/api'
import { useAuthStore } from '../store/authStore'
import { CivicEyeLogo } from '../components/layout/Sidebar'
import LoadingSpinner from '../components/ui/LoadingSpinner'
import { getApiErrorMessage, unwrapResponse } from '../utils/constants'

export default function Login() {
  const navigate = useNavigate()
  const { token, setAuth } = useAuthStore()

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  if (token) {
    return <Navigate to="/" replace />
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')

    if (!email.trim() || !password) {
      setError('Please enter both email and password.')
      return
    }

    setLoading(true)
    try {
      const res = await authAPI.login({ email: email.trim(), password })
      const payload = unwrapResponse(res)
      const jwtToken = payload?.token || payload?.accessToken || res?.data?.token
      const userData = payload?.user || res?.data?.user || { email: email.trim(), role: 'admin' }

      if (!jwtToken) {
        throw new Error('Authentication token missing from server response.')
      }

      setAuth(jwtToken, userData)
      toast.success(`Welcome back, ${userData.name || 'Administrator'}`)
      navigate('/', { replace: true })
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Invalid credentials or server unreachable.')
      setError(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  const fillDemo = () => {
    setEmail('admin@civiceye.in')
    setPassword('admin123')
    setError('')
  }

  return (
    <div className="min-h-screen bg-navy-900 bg-command-grid flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-navy-800 border border-navy-600 rounded-2xl p-8 sm:p-10 shadow-2xl shadow-black/60">
        {/* Brand Logo */}
        <div className="flex flex-col items-center text-center mb-8">
          <div className="p-3 rounded-2xl bg-navy-900/90 border border-navy-500 shadow-lg mb-4">
            <CivicEyeLogo size={42} />
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight text-white">
            CivicEye <span className="text-cyan-400">AI</span>
          </h1>
          <p className="text-sm text-gray-400 mt-1">Infrastructure Intelligence Platform</p>
        </div>

        {/* Error Alert */}
        {error && (
          <div className="mb-5 p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 flex items-start gap-2.5 text-xs text-red-400">
            <AlertCircle size={16} className="shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <label htmlFor="email" className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Admin Email
            </label>
            <div className="relative">
              <Mail size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@civiceye.in"
                className="w-full pl-10 pr-4 py-2.5 bg-navy-700 border border-navy-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="block text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Password
            </label>
            <div className="relative">
              <Lock size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
              <input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="w-full pl-10 pr-11 py-2.5 bg-navy-700 border border-navy-600 rounded-lg text-sm text-white placeholder-gray-500 focus:outline-none focus:border-blue-500 transition-colors"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-white transition-colors"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold shadow-lg shadow-blue-600/25 transition-all disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <LoadingSpinner size="xs" color="text-white" />
                <span>Authenticating...</span>
              </>
            ) : (
              <span>Sign In to Command Center</span>
            )}
          </button>
        </form>

        {/* Demo Credentials Note */}
        <div className="mt-6 pt-5 border-t border-navy-600 flex items-center justify-between gap-2 text-xs text-gray-400">
          <span>Demo: admin@civiceye.in / admin123</span>
          <button
            type="button"
            onClick={fillDemo}
            className="text-cyan-400 hover:text-cyan-300 font-semibold whitespace-nowrap transition-colors"
          >
            Auto-fill
          </button>
        </div>
      </div>
    </div>
  )
}
