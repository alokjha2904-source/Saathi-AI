const API_BASE = import.meta.env.VITE_API_BASE_URL || "http://localhost:8000";

async function request(path, options = {}) {
  const token = localStorage.getItem("saathi_admin_token");
  const headers = {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...(options.headers || {}),
  };
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "API request failed");
  }
  return res.json();
}

export const api = {
  login: (username, password) =>
    request("/api/v1/auth/login", { method: "POST", body: JSON.stringify({ username, password }) }),
  getHospitals: () => request("/api/v1/hospitals"),
  getAppointments: (hospitalId = 0, doctorId = 0) =>
    request(`/api/v1/appointments?hospital_id=${hospitalId}&doctor_id=${doctorId}`),
  updateAppointmentStatus: (appointmentCode, status) =>
    request(`/api/v1/appointments/${appointmentCode}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    }),
  getNotifications: () => request("/api/v1/notifications"),
  getAnalytics: (hospitalId = 1) => request(`/api/v1/analytics/overview?hospital_id=${hospitalId}`),
  getCrowdForecast: (hospitalId = 1) => request(`/api/v1/predictions/hospital/${hospitalId}`),
  getModelEvaluation: () => request("/api/v1/predictions/evaluation"),
  getQueueTokens: (hospitalId = 1) => request(`/api/v1/queue/tokens?hospital_id=${hospitalId}`),
  registerWalkIn: (payload) => request("/api/v1/queue/walk-in", { method: "POST", body: JSON.stringify(payload) }),
  updateTokenStatus: (tokenId, status, doctorId = null) =>
    request(`/api/v1/queue/tokens/${tokenId}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, doctor_id: doctorId }),
    }),
  getDoctors: (hospitalId = 1) => request(`/api/v1/hospitals/${hospitalId}/doctors`),
  createDoctor: (payload) => request("/api/v1/doctors", { method: "POST", body: JSON.stringify(payload) }),
  updateDoctor: (doctorId, payload) =>
    request(`/api/v1/doctors/${doctorId}`, { method: "PATCH", body: JSON.stringify(payload) }),
  getEmergencyRequests: (hospitalId = 1) => request(`/api/v1/emergency/requests?hospital_id=${hospitalId}`),
  updateEmergencyStatus: (requestCode, status, hospitalNotes = "") =>
    request(`/api/v1/emergency/requests/${requestCode}/status`, {
      method: "PATCH",
      body: JSON.stringify({ status, hospital_notes: hospitalNotes }),
    }),
};
