import axios from 'axios'
import AsyncStorage from '@react-native-async-storage/async-storage'

// In dev: use your local machine IP. 10.0.2.2 is Android emulator host.
export const BASE_URL = __DEV__ ? 'http://10.0.2.2:3001' : 'https://api.civiceye.in'

const api = axios.create({ baseURL: BASE_URL, timeout: 30000 })

api.interceptors.request.use(async config => {
  const token = await AsyncStorage.getItem('civiceye_token')
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

api.interceptors.response.use(
  res => res,
  async err => {
    if (err.response?.status === 401) {
      await AsyncStorage.removeItem('civiceye_token')
    }
    return Promise.reject(err)
  }
)

export function resolveMediaUrl(url?: string | null): string | undefined {
  if (!url) return undefined
  if (/^(https?:|file:|data:|content:)/i.test(url)) {
    return url
  }
  const normalizedPath = url.startsWith('/') ? url : `/${url}`
  return `${BASE_URL}${normalizedPath}`
}

export function extractApiError(error: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as Record<string, unknown> | undefined
    const message = data?.message ?? data?.error
    if (typeof message === 'string' && message.trim()) {
      return message
    }
    if (error.code === 'ECONNABORTED') {
      return 'Request timed out. Please check your connection and try again.'
    }
    if (!error.response) {
      return 'Unable to reach CivicEye server. Please verify your network connection.'
    }
  }
  if (error instanceof Error && error.message) {
    return error.message
  }
  return fallback
}

export default api
