import api from './api'

export interface ReportHistoryEntry {
  status?: string
  new_status?: string
  remark?: string
  created_at: string
}

export interface Report {
  id: string
  category: string
  description?: string
  status: string
  risk_score: number
  risk_category: string
  risk_factors: Array<{ factor: string; contribution: number }>
  recommended_action: string
  latitude: number
  longitude: number
  address?: string
  image_url?: string
  ai_detections: Array<Record<string, unknown>>
  ai_mode: string
  created_at: string
  updated_at: string
  admin_remarks?: string
  assigned_department?: string
  duplicate_of?: string
  duplicate_probability?: number
  distance?: number
  history?: ReportHistoryEntry[]
  status_history?: ReportHistoryEntry[]
}

export interface AnalyzeImageResponse {
  mode?: string
  ai_mode?: string
  detections?: Array<Record<string, unknown>>
  suggested_category?: string
  category?: string
  disclaimer?: string
  [key: string]: unknown
}

export interface PlatformStats {
  total_reports: number
  resolved_reports?: number
  active_reports?: number
}

export async function submitReport(formData: FormData): Promise<Report> {
  const res = await api.post('/api/reports', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data.report
}

export async function analyzeImage(imageUri: string, category?: string): Promise<AnalyzeImageResponse> {
  const form = new FormData()
  const filename = imageUri.split('/').pop() || 'image.jpg'
  const match = /\.(\w+)$/.exec(filename)
  const ext = match ? match[1].toLowerCase() : 'jpeg'
  const mimeSubtype = ext === 'jpg' ? 'jpeg' : ext
  const type = `image/${mimeSubtype}`

  form.append('image', { uri: imageUri, name: filename, type } as unknown as Blob)
  if (category) {
    form.append('category', category)
  }

  const res = await api.post('/api/reports/analyze', form, {
    headers: { 'Content-Type': 'multipart/form-data' },
  })
  return res.data
}

export async function getMyReports(): Promise<Report[]> {
  const res = await api.get('/api/reports/my')
  return res.data.reports ?? []
}

export async function getReportById(id: string): Promise<Report> {
  const res = await api.get(`/api/reports/${id}`)
  return res.data.report
}

export async function getNearbyReports(lat: number, lng: number, radius = 5000): Promise<Report[]> {
  const res = await api.get('/api/reports/nearby', { params: { lat, lng, radius } })
  return res.data.reports ?? []
}

export async function getPlatformStats(): Promise<PlatformStats | null> {
  try {
    const res = await api.get('/api/reports/stats')
    const stats = res.data?.stats ?? res.data
    if (typeof stats?.total_reports === 'number') {
      return stats as PlatformStats
    }
    if (typeof stats?.total === 'number') {
      return {
        total_reports: stats.total,
        resolved_reports: stats.resolved,
        active_reports: stats.active,
      }
    }
    return null
  } catch {
    return null
  }
}
