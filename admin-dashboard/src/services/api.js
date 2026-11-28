import axios from 'axios'
import { useAuthStore } from '../store/authStore'

export const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001'

const api = axios.create({
  baseURL: BASE_URL,
  timeout: 30000,
})

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401) {
      useAuthStore.getState().logout()
    }
    return Promise.reject(err)
  }
)

/**
 * Resolve relative upload paths returned by the backend against BASE_URL.
 */
export function resolveAssetUrl(url) {
  if (!url) return ''
  if (/^(https?:|data:|blob:)/i.test(url)) return url
  const normalizedBase = BASE_URL.replace(/\/+$/, '')
  const normalizedPath = url.startsWith('/') ? url : `/${url}`
  return `${normalizedBase}${normalizedPath}`
}

// Auth
export const authAPI = {
  login: (data) => api.post('/api/auth/login', data),
  profile: () => api.get('/api/auth/profile'),
}

// Reports
export const reportsAPI = {
  getAll: (params) => api.get('/api/admin/reports', { params }),
  getById: (id) => api.get(`/api/admin/reports/${id}`),
  updateStatus: (id, data) => api.patch(`/api/admin/reports/${id}/status`, data),
  verifyResolution: (id, data) => api.patch(`/api/admin/reports/${id}/verify-resolution`, data),
  getDuplicates: () => api.get('/api/admin/duplicates'),
  getDepartments: () => api.get('/api/admin/departments'),
}

// Stats
export const statsAPI = {
  getStats: () => api.get('/api/admin/stats'),
}

// Analytics
export const analyticsAPI = {
  categoryDistribution: () => api.get('/api/analytics/category-distribution'),
  monthlyTrends: () => api.get('/api/analytics/monthly-trends'),
  areaDistribution: () => api.get('/api/analytics/area-distribution'),
  resolutionPerformance: () => api.get('/api/analytics/resolution-performance'),
  riskDistribution: () => api.get('/api/analytics/risk-distribution'),
  departmentPerformance: () => api.get('/api/analytics/department-performance'),
}

// AI Reports
export const aiReportsAPI = {
  weekly: () => api.get('/api/ai-reports/weekly'),
  critical: () => api.get('/api/ai-reports/critical'),
  area: (area) => api.get(`/api/ai-reports/area/${encodeURIComponent(area)}`),
}

// Map data (all reports for map)
export const mapAPI = {
  getAllReports: (params) => api.get('/api/reports', { params }),
}

// Notifications
export const notificationsAPI = {
  unreadCount: () => api.get('/api/notifications/unread-count'),
  list: (params) => api.get('/api/notifications', { params }),
  markRead: (id) => api.patch(`/api/notifications/${id}/read`),
  markAllRead: () => api.patch('/api/notifications/read-all'),
}

// Health check
export const healthAPI = {
  check: () => api.get('/api/health'),
}

export default api
