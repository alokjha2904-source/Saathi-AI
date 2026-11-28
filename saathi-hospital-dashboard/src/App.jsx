import React, { useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BellRing,
  Brain,
  CalendarCheck,
  CheckCircle2,
  Clock,
  Droplets,
  MapPin,
  Moon,
  Phone,
  Plus,
  RefreshCw,
  ShieldAlert,
  Stethoscope,
  Sun,
  UserPlus,
  Users,
} from "lucide-react";
import { api } from "./api/client";

const NAV_ITEMS = [
  { id: "overview", label: "Hospital Overview", icon: Activity },
  { id: "appointments", label: "Doctor Appointments", icon: CalendarCheck },
  { id: "bloodbank", label: "Blood Bank", icon: Droplets },
  { id: "forecast", label: "AI Crowd Forecast", icon: Brain },
  { id: "queue", label: "Queue Management", icon: Users },
  { id: "doctors", label: "Doctor Management", icon: Stethoscope },
  { id: "analytics", label: "Analytics", icon: BarChart3 },
  { id: "emergency", label: "SOS Coordination", icon: ShieldAlert },
];

const CROWD_BADGE = {
  LOW: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300",
  MODERATE: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300",
  HIGH: "bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300",
};

const BLOOD_GROUPS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"];

const DEMO_BLOOD_BANK = {
  "A+": [
    { hospital: "KIMS Hospital", city: "Bhubaneswar", units: 12, phone: "+916742381000", address: "Patia, Bhubaneswar, Odisha 751024", available: true },
    { hospital: "AIIMS Rishikesh", city: "Rishikesh", units: 8, phone: "+911334300000", address: "Virbhadra Marg, Rishikesh, Uttarakhand 249203", available: true },
    { hospital: "Roorkee Civil Hospital", city: "Roorkee", units: 3, phone: "+911332271531", address: "Civil Lines, Roorkee, Uttarakhand 247667", available: true },
    { hospital: "Fortis Hospital", city: "Delhi", units: 0, phone: "+911141277777", address: "Sector B, Pocket 1, Aruna Asaf Ali Marg, Delhi 110070", available: false },
  ],
  "A-": [
    { hospital: "SCB Medical College", city: "Cuttack", units: 5, phone: "+916712501000", address: "Mangalabag, Cuttack, Odisha 753007", available: true },
    { hospital: "Max Hospital", city: "Delhi", units: 7, phone: "+911126515050", address: "1, Press Enclave Road, Saket, Delhi 110017", available: true },
    { hospital: "Haridwar District Hospital", city: "Haridwar", units: 2, phone: "+911334227090", address: "Jwalapur, Haridwar, Uttarakhand 249407", available: true },
  ],
  "B+": [
    { hospital: "Apollo Hospitals", city: "Delhi", units: 15, phone: "+911126825858", address: "Sarita Vihar, Delhi Mathura Road, Delhi 110076", available: true },
    { hospital: "KIMS Hospital", city: "Bhubaneswar", units: 10, phone: "+916742381000", address: "Patia, Bhubaneswar, Odisha 751024", available: true },
    { hospital: "IIT Roorkee Hospital", city: "Roorkee", units: 4, phone: "+911332285311", address: "IIT Campus, Roorkee, Uttarakhand 247667", available: true },
    { hospital: "Medanta – The Medicity", city: "Gurugram", units: 20, phone: "+911244141414", address: "CH Baktawar Singh Rd, Sector 38, Gurugram 122001", available: true },
  ],
  "B-": [
    { hospital: "Fortis Escorts", city: "Jaipur", units: 6, phone: "+911412547000", address: "Jawahar Lal Nehru Marg, Malviya Nagar, Jaipur 302017", available: true },
    { hospital: "Narayana Health", city: "Bengaluru", units: 9, phone: "+918067801234", address: "258/A, Bommasandra, Bengaluru 560099", available: true },
    { hospital: "SCB Medical College", city: "Cuttack", units: 0, phone: "+916712501000", address: "Mangalabag, Cuttack, Odisha 753007", available: false },
  ],
  "AB+": [
    { hospital: "AIIMS Delhi", city: "Delhi", units: 18, phone: "+911126588500", address: "Ansari Nagar, New Delhi 110029", available: true },
    { hospital: "Apollo Hospitals", city: "Mumbai", units: 11, phone: "+912266202000", address: "Navi Mumbai, Maharashtra 400614", available: true },
    { hospital: "KIMS Hospital", city: "Bhubaneswar", units: 6, phone: "+916742381000", address: "Patia, Bhubaneswar, Odisha 751024", available: true },
    { hospital: "Roorkee Civil Hospital", city: "Roorkee", units: 2, phone: "+911332271531", address: "Civil Lines, Roorkee, Uttarakhand 247667", available: true },
  ],
  "AB-": [
    { hospital: "Medanta – The Medicity", city: "Gurugram", units: 4, phone: "+911244141414", address: "CH Baktawar Singh Rd, Sector 38, Gurugram 122001", available: true },
    { hospital: "Max Hospital", city: "Delhi", units: 3, phone: "+911126515050", address: "1, Press Enclave Road, Saket, Delhi 110017", available: true },
    { hospital: "Narayana Health", city: "Bengaluru", units: 0, phone: "+918067801234", address: "258/A, Bommasandra, Bengaluru 560099", available: false },
  ],
  "O+": [
    { hospital: "AIIMS Rishikesh", city: "Rishikesh", units: 22, phone: "+911334300000", address: "Virbhadra Marg, Rishikesh, Uttarakhand 249203", available: true },
    { hospital: "Fortis Hospital", city: "Delhi", units: 14, phone: "+911141277777", address: "Sector B, Pocket 1, Aruna Asaf Ali Marg, Delhi 110070", available: true },
    { hospital: "KIMS Hospital", city: "Bhubaneswar", units: 17, phone: "+916742381000", address: "Patia, Bhubaneswar, Odisha 751024", available: true },
    { hospital: "Roorkee Civil Hospital", city: "Roorkee", units: 5, phone: "+911332271531", address: "Civil Lines, Roorkee, Uttarakhand 247667", available: true },
    { hospital: "Haridwar District Hospital", city: "Haridwar", units: 8, phone: "+911334227090", address: "Jwalapur, Haridwar, Uttarakhand 249407", available: true },
  ],
  "O-": [
    { hospital: "AIIMS Delhi", city: "Delhi", units: 7, phone: "+911126588500", address: "Ansari Nagar, New Delhi 110029", available: true },
    { hospital: "SCB Medical College", city: "Cuttack", units: 4, phone: "+916712501000", address: "Mangalabag, Cuttack, Odisha 753007", available: true },
    { hospital: "Apollo Hospitals", city: "Delhi", units: 0, phone: "+911126825858", address: "Sarita Vihar, Delhi Mathura Road, Delhi 110076", available: false },
    { hospital: "Medanta – The Medicity", city: "Gurugram", units: 5, phone: "+911244141414", address: "CH Baktawar Singh Rd, Sector 38, Gurugram 122001", available: true },
  ],
};

export default function App() {
  const [darkMode, setDarkMode] = useState(true);
  const [activeTab, setActiveTab] = useState("overview");
  const [hospitals, setHospitals] = useState([]);
  const [hospitalId, setHospitalId] = useState(1);
  const [analytics, setAnalytics] = useState(null);
  const [forecast, setForecast] = useState(null);
  const [evaluation, setEvaluation] = useState(null);
  const [queue, setQueue] = useState([]);
  const [appointments, setAppointments] = useState([]);
  const [apptScopeAll, setApptScopeAll] = useState(true);
  const [apptDoctorFilter, setApptDoctorFilter] = useState("ALL");
  const [apptStatusFilter, setApptStatusFilter] = useState("ALL");
  const [seenApptCodes, setSeenApptCodes] = useState(null);
  const [newApptAlert, setNewApptAlert] = useState(null);
  const [doctors, setDoctors] = useState([]);
  const [emergencies, setEmergencies] = useState([]);
  const [selectedBloodGroup, setSelectedBloodGroup] = useState(null);
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem("saathi_admin_user");
    return saved ? JSON.parse(saved) : null;
  });
  const [loginForm, setLoginForm] = useState({ username: "admin_kims", password: "" });
  const [statusMsg, setStatusMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Walk-in & Doctor forms
  const [walkIn, setWalkIn] = useState({ patient_name: "", patient_phone: "+919876543210", department_id: "" });
  const [newDoc, setNewDoc] = useState({ name: "", specialization: "", department_id: "", consultation_timings: "09:00 AM - 02:00 PM" });

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const loadDashboardData = async (hid = hospitalId, scopeAll = apptScopeAll) => {
    setLoading(true);
    try {
      const [hRes, aRes, fRes, eRes, qRes, dRes, emRes, apptRes] = await Promise.all([
        api.getHospitals(),
        api.getAnalytics(hid),
        api.getCrowdForecast(hid),
        api.getModelEvaluation(),
        api.getQueueTokens(hid),
        api.getDoctors(hid),
        api.getEmergencyRequests(hid),
        api.getAppointments(scopeAll ? 0 : hid, 0),
      ]);
      setHospitals(hRes.hospitals || []);
      setAnalytics(aRes);
      setForecast(fRes);
      setEvaluation(eRes);
      setQueue(qRes.tokens || []);
      setDoctors(dRes.doctors || []);
      setEmergencies(emRes.requests || []);
      const appts = apptRes.appointments || [];
      setAppointments(appts);

      const currentCodes = new Set(appts.map((a) => a.appointment_code));
      setSeenApptCodes((prev) => {
        if (prev !== null) {
          const newest = appts.find((a) => !prev.has(a.appointment_code) && a.status === "BOOKED");
          if (newest) {
            setNewApptAlert(newest);
          }
        }
        return currentCodes;
      });

      if (!walkIn.department_id && aRes.department_load?.length) {
        const firstDeptId = String(aRes.department_load[0].department_id);
        setWalkIn((w) => ({ ...w, department_id: firstDeptId }));
        setNewDoc((d) => ({ ...d, department_id: firstDeptId }));
      }
      setStatusMsg("");
    } catch (err) {
      setStatusMsg(`Backend connection notice: ${err.message}. Start FastAPI on port 8000.`);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDashboardData(hospitalId, apptScopeAll);
    const interval = setInterval(() => loadDashboardData(hospitalId, apptScopeAll), 5000);
    return () => clearInterval(interval);
  }, [hospitalId, apptScopeAll]);

  const handleLogin = async (e) => {
    e.preventDefault();
    try {
      const res = await api.login(loginForm.username, loginForm.password);
      localStorage.setItem("saathi_admin_token", res.access_token);
      localStorage.setItem("saathi_admin_user", JSON.stringify(res.user));
      setUser(res.user);
      setStatusMsg(`Signed in as ${res.user.full_name} (${res.user.role})`);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleWalkInSubmit = async (e) => {
    e.preventDefault();
    if (!walkIn.patient_name.trim()) return;
    try {
      await api.registerWalkIn({
        patient_name: walkIn.patient_name,
        patient_phone: walkIn.patient_phone,
        hospital_id: hospitalId,
        department_id: Number(walkIn.department_id),
        is_demo: true,
      });
      setWalkIn((w) => ({ ...w, patient_name: "" }));
      await loadDashboardData(hospitalId);
      setStatusMsg("Walk-in patient registered and digital token generated.");
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleTokenStatus = async (tokenId, status) => {
    try {
      await api.updateTokenStatus(tokenId, status);
      await loadDashboardData(hospitalId);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleToggleDoctor = async (doc) => {
    if (!user) {
      setStatusMsg("Please sign in as Hospital Admin (demo: admin_kims / admin123) to modify doctors.");
      return;
    }
    try {
      await api.updateDoctor(doc.id, { is_available: !doc.is_available });
      await loadDashboardData(hospitalId);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleAddDoctor = async (e) => {
    e.preventDefault();
    if (!user) {
      setStatusMsg("Sign in as Hospital Admin first.");
      return;
    }
    try {
      await api.createDoctor({
        hospital_id: hospitalId,
        department_id: Number(newDoc.department_id),
        name: newDoc.name,
        specialization: newDoc.specialization,
        consultation_timings: newDoc.consultation_timings,
      });
      setNewDoc((d) => ({ ...d, name: "", specialization: "" }));
      await loadDashboardData(hospitalId);
      setStatusMsg("Doctor added to hospital roster.");
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleEmergencyAction = async (requestCode, status) => {
    try {
      const note =
        status === "ACKNOWLEDGED"
          ? "Emergency bay & triage team alerted via SAATHI Command Center."
          : status === "ASSISTANCE_COORDINATED"
          ? "Ambulance / trauma desk coordinated."
          : "Case closed by hospital coordinator.";
      await api.updateEmergencyStatus(requestCode, status, note);
      await loadDashboardData(hospitalId);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const handleAppointmentStatus = async (appointmentCode, status) => {
    try {
      await api.updateAppointmentStatus(appointmentCode, status);
      await loadDashboardData(hospitalId, apptScopeAll);
    } catch (err) {
      setStatusMsg(err.message);
    }
  };

  const pendingEmergencies = emergencies.filter((e) => e.status === "SENT_TO_HOSPITAL").length;
  const bookedAppointmentsCount = appointments.filter((a) => a.status === "BOOKED").length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 flex flex-col md:flex-row">
      {/* Sidebar */}
      <aside className="w-full md:w-64 bg-white dark:bg-slate-900 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 p-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-xl font-black tracking-tight text-saathi-teal">SAATHI AI</h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">Hospital Command Center</p>
            </div>
            <button
              onClick={() => setDarkMode(!darkMode)}
              className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:opacity-80"
              aria-label="Toggle theme"
            >
              {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
            </button>
          </div>

          <label className="block text-xs font-semibold text-slate-500 mb-1">Active Hospital</label>
          <select
            value={hospitalId}
            onChange={(e) => setHospitalId(Number(e.target.value))}
            className="w-full mb-5 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm"
          >
            {hospitals.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name}
              </option>
            ))}
          </select>

          <nav className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition ${
                    active
                      ? "bg-saathi-teal text-white shadow-sm"
                      : "text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    {item.label}
                  </span>
                  {item.id === "appointments" && bookedAppointmentsCount > 0 && (
                    <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-emerald-600 text-white">
                      {bookedAppointmentsCount}
                    </span>
                  )}
                  {item.id === "emergency" && pendingEmergencies > 0 && (
                    <span className="px-2 py-0.5 text-xs font-bold rounded-full bg-rose-600 text-white">
                      {pendingEmergencies}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Staff Auth Box */}
        <div className="mt-6 pt-4 border-t border-slate-200 dark:border-slate-800">
          {user ? (
            <div className="text-xs space-y-2">
              <p className="font-bold text-emerald-500">{user.full_name}</p>
              <p className="text-slate-400">Role: {user.role}</p>
              <button
                onClick={() => {
                  localStorage.removeItem("saathi_admin_token");
                  localStorage.removeItem("saathi_admin_user");
                  setUser(null);
                }}
                className="w-full py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 font-semibold"
              >
                Sign Out
              </button>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="space-y-2">
              <p className="text-xs font-bold text-slate-400">Staff RBAC Sign-In (Demo: admin_kims / admin123)</p>
              <input
                type="text"
                placeholder="Username"
                value={loginForm.username}
                onChange={(e) => setLoginForm({ ...loginForm, username: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <input
                type="password"
                placeholder="Password"
                value={loginForm.password}
                onChange={(e) => setLoginForm({ ...loginForm, password: e.target.value })}
                className="w-full px-2.5 py-1.5 text-xs rounded-lg border dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
              />
              <button type="submit" className="w-full py-1.5 rounded-lg bg-saathi-teal text-white text-xs font-bold">
                Sign In
              </button>
            </form>
          )}
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 p-6 overflow-y-auto space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-500 mb-1">
              DEMONSTRATION ENVIRONMENT • SYNTHETIC & DEMO DATA LABELLED
            </span>
            <h2 className="text-2xl font-black">{NAV_ITEMS.find((n) => n.id === activeTab)?.label}</h2>
          </div>
          <button
            onClick={() => loadDashboardData(hospitalId)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-sm font-semibold hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
            Refresh Live Data
          </button>
        </header>

        {statusMsg && (
          <div className="p-3 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-300 text-sm font-medium">
            {statusMsg}
          </div>
        )}

        {newApptAlert && (
          <div className="p-4 rounded-2xl bg-emerald-500/15 border border-emerald-500/40 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <BellRing className="w-5 h-5 text-emerald-500 animate-bounce" />
              <div>
                <p className="font-bold text-sm text-emerald-700 dark:text-emerald-300">
                  New Appointment Booked! ({newApptAlert.token_number || newApptAlert.appointment_code})
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  Patient: <span className="font-semibold">{newApptAlert.patient_name}</span> • {newApptAlert.doctor_name} • {newApptAlert.hospital_name} ({newApptAlert.hospital_city}) • {newApptAlert.appointment_date} {newApptAlert.slot_time}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => {
                  setActiveTab("appointments");
                  setNewApptAlert(null);
                }}
                className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
              >
                Open Appointments
              </button>
              <button
                onClick={() => setNewApptAlert(null)}
                className="px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-800 text-xs font-semibold"
              >
                Dismiss
              </button>
            </div>
          </div>
        )}

        {/* 1.5 DOCTOR & HOSPITAL APPOINTMENTS INBOX */}
        {activeTab === "appointments" && (() => {
          const doctorOptions = Array.from(new Set(appointments.map((a) => a.doctor_name).filter(Boolean)));
          const visibleAppointments = appointments.filter((a) => {
            const matchDoc = apptDoctorFilter === "ALL" || a.doctor_name === apptDoctorFilter;
            const matchStatus = apptStatusFilter === "ALL" || a.status === apptStatusFilter;
            return matchDoc && matchStatus;
          });
          return (
            <div className="space-y-4">
              {/* Filter Bar */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    onClick={() => setApptScopeAll(!apptScopeAll)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border ${
                      apptScopeAll
                        ? "bg-saathi-teal text-white border-saathi-teal"
                        : "bg-slate-100 dark:bg-slate-800 border-slate-200 dark:border-slate-700"
                    }`}
                  >
                    {apptScopeAll ? "Showing: All Hospitals & Cities" : "Showing: Selected Hospital Only"}
                  </button>

                  <select
                    value={apptDoctorFilter}
                    onChange={(e) => setApptDoctorFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="ALL">All Doctors ({doctorOptions.length})</option>
                    {doctorOptions.map((dName) => (
                      <option key={dName} value={dName}>
                        {dName}
                      </option>
                    ))}
                  </select>

                  <select
                    value={apptStatusFilter}
                    onChange={(e) => setApptStatusFilter(e.target.value)}
                    className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs font-semibold"
                  >
                    <option value="ALL">All Statuses</option>
                    {["BOOKED", "CHECKED_IN", "WAITING", "IN_CONSULTATION", "COMPLETED", "CANCELLED"].map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="text-xs text-slate-500 font-semibold">
                  Auto-syncing every 5s • {visibleAppointments.length} appointment(s)
                </div>
              </div>

              {visibleAppointments.length === 0 ? (
                <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-slate-500">
                  No appointments match the current filter. Book one in the SAATHI Android app and it will appear here automatically!
                </div>
              ) : (
                <div className="space-y-3">
                  {visibleAppointments.map((appt) => (
                    <div
                      key={appt.appointment_code}
                      className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                    >
                      <div className="space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          {appt.token_number && (
                            <span className="px-2.5 py-0.5 rounded-lg bg-saathi-teal/15 text-saathi-teal font-black text-xs">
                              Token {appt.token_number}
                            </span>
                          )}
                          <span className="font-mono text-xs text-slate-500">{appt.appointment_code}</span>
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold ${
                              appt.status === "BOOKED"
                                ? "bg-amber-500/20 text-amber-500"
                                : appt.status === "IN_CONSULTATION"
                                ? "bg-emerald-500/20 text-emerald-500"
                                : appt.status === "COMPLETED"
                                ? "bg-slate-500/20 text-slate-400"
                                : appt.status === "CANCELLED"
                                ? "bg-rose-500/20 text-rose-500"
                                : "bg-sky-500/20 text-sky-400"
                            }`}
                          >
                            {appt.status}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                          <span className="font-bold text-base">{appt.patient_name}</span>
                          <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                            <Phone className="w-3.5 h-3.5" />
                            {appt.patient_phone}
                          </span>
                        </div>

                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                          <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-200">
                            <Stethoscope className="w-3.5 h-3.5 text-saathi-teal" />
                            {appt.doctor_name} ({appt.department_name})
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-rose-400" />
                            {appt.hospital_name}
                            {appt.hospital_city ? ` • ${appt.hospital_city}` : ""}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-3.5 h-3.5 text-amber-500" />
                            {appt.appointment_date} at {appt.slot_time}
                          </span>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {[
                          { st: "CHECKED_IN", label: "Check In", cls: "bg-sky-600 text-white" },
                          { st: "IN_CONSULTATION", label: "Start Consult", cls: "bg-emerald-600 text-white" },
                          { st: "COMPLETED", label: "Complete", cls: "bg-slate-700 text-white" },
                          { st: "CANCELLED", label: "Cancel", cls: "bg-rose-600/15 text-rose-500" },
                        ].map((btn) => (
                          <button
                            key={btn.st}
                            onClick={() => handleAppointmentStatus(appt.appointment_code, btn.st)}
                            disabled={appt.status === btn.st}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition ${
                              appt.status === btn.st ? "opacity-40 cursor-not-allowed bg-slate-300 dark:bg-slate-800" : btn.cls
                            }`}
                          >
                            {btn.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        })()}

        {/* 1. OVERVIEW */}
        {activeTab === "overview" && analytics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <KpiCard title="Total Appointments" value={analytics.total_appointments} sub="Active & scheduled" />
              <KpiCard title="Waiting Patients" value={analytics.waiting_patients} sub={`Avg wait ~${analytics.average_wait_minutes} min`} />
              <KpiCard title="In Consultation" value={analytics.in_consultation} sub={`${analytics.available_doctors}/${analytics.total_doctors} doctors active`} />
              <KpiCard
                title="Emergency Requests"
                value={analytics.active_emergency_requests}
                sub={pendingEmergencies > 0 ? `${pendingEmergencies} awaiting ack` : "All acknowledged"}
                highlight={pendingEmergencies > 0}
              />
            </div>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="font-bold text-lg mb-4">Department-Wise Live Load</h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {analytics.department_load.map((d) => (
                  <div key={d.department_id} className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700">
                    <div className="flex justify-between items-center mb-2">
                      <span className="font-bold">{d.department_name}</span>
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-saathi-teal/15 text-saathi-teal">{d.department_code}</span>
                    </div>
                    <p className="text-sm text-slate-500 dark:text-slate-400">
                      Waiting: <strong className="text-slate-900 dark:text-white">{d.waiting_patients}</strong> • In Consult:{" "}
                      <strong className="text-slate-900 dark:text-white">{d.in_consultation}</strong>
                    </p>
                    <p className="text-xs text-saathi-teal font-semibold mt-1">Est. Wait: ~{d.avg_wait_minutes} mins</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* 2. AI CROWD FORECAST */}
        {activeTab === "forecast" && forecast && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <KpiCard title="Next 1-Hour Forecast" value={`${forecast.next_1h_total_patients} pts`} sub="All departments" />
              <KpiCard title="Next 3-Hour Forecast" value={`${forecast.next_3h_total_patients} pts`} sub="Cumulative load" />
              <KpiCard title="Predicted Peak Hours" value={forecast.peak_hours.join(", ")} sub="Highest OPD rush" />
              <KpiCard title="Selected ML Model" value={`RMSE ${forecast.model_rmse}`} sub={`${forecast.model_name} (MAE ${forecast.model_mae})`} />
            </div>

            {/* Hourly Trend Chart */}
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <div className="flex flex-wrap justify-between items-center mb-4">
                <div>
                  <h3 className="font-bold text-lg">Hourly Crowd Trend Forecast</h3>
                  <p className="text-xs text-slate-500">{forecast.data_source_label}</p>
                </div>
              </div>
              <div className="flex items-end gap-2 h-48 pt-6">
                {forecast.hourly_curve.map((pt) => {
                  const pct = Math.min(100, Math.round((pt.predicted_total_patients / 100) * 100));
                  const barColor =
                    pt.crowd_level === "HIGH" ? "bg-rose-500" : pt.crowd_level === "MODERATE" ? "bg-amber-500" : "bg-emerald-500";
                  return (
                    <div key={pt.hour_label} className="flex-1 flex flex-col items-center gap-1 h-full justify-end">
                      <span className="text-[10px] font-bold">{Math.round(pt.predicted_total_patients)}</span>
                      <div className={`w-full rounded-t-md ${barColor}`} style={{ height: `${Math.max(12, pct)}%` }} />
                      <span className="text-[10px] text-slate-500">{pt.hour_label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Department Predictions & Model Evaluation */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                <h3 className="font-bold text-lg mb-3">Department-Wise Crowd Forecast</h3>
                <div className="space-y-3">
                  {forecast.departments.map((d) => (
                    <div key={d.department_code} className="flex items-center justify-between p-3 rounded-xl bg-slate-50 dark:bg-slate-800/70">
                      <div>
                        <p className="font-bold text-sm">{d.department_name}</p>
                        <p className="text-xs text-slate-500">
                          1h: {d.next_1h_patients} pts (CI: {d.confidence_interval[0]}–{d.confidence_interval[1]}) • 3h: {d.next_3h_patients} pts
                        </p>
                      </div>
                      <div className="text-right">
                        <span className={`px-2.5 py-1 rounded-full text-xs font-bold ${CROWD_BADGE[d.crowd_level]}`}>{d.crowd_level}</span>
                        <p className="text-xs text-slate-500 mt-1">~{d.estimated_wait_minutes}m wait</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {evaluation && (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
                  <h3 className="font-bold text-lg mb-1">ML Model Evaluation (Time-Based Split)</h3>
                  <p className="text-xs text-slate-500 mb-3">
                    {evaluation.split_strategy} • Train: {evaluation.training_rows} rows, Test: {evaluation.test_rows} rows
                  </p>
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-slate-500 border-b dark:border-slate-800">
                        <th className="pb-2">Model</th>
                        <th className="pb-2">MAE</th>
                        <th className="pb-2">RMSE</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y dark:divide-slate-800">
                      {evaluation.models.map((m) => (
                        <tr key={m.model_name}>
                          <td className="py-2.5 font-medium">
                            {m.model_name}
                            {m.model_name === evaluation.selected_model && (
                              <span className="ml-2 text-[10px] px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 font-bold">ACTIVE</span>
                            )}
                          </td>
                          <td className="py-2.5 font-mono">{m.mae}</td>
                          <td className="py-2.5 font-mono">{m.rmse}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 3. QUEUE MANAGEMENT */}
        {activeTab === "queue" && (
          <div className="space-y-6">
            <form onSubmit={handleWalkInSubmit} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Walk-In Patient Name</label>
                <input
                  type="text"
                  required
                  value={walkIn.patient_name}
                  onChange={(e) => setWalkIn({ ...walkIn, patient_name: e.target.value })}
                  placeholder="e.g. Suresh Mohanty"
                  className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Phone</label>
                <input
                  type="text"
                  value={walkIn.patient_phone}
                  onChange={(e) => setWalkIn({ ...walkIn, patient_phone: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Department</label>
                <select
                  value={walkIn.department_id}
                  onChange={(e) => setWalkIn({ ...walkIn, department_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {(analytics?.department_load || []).map((d) => (
                    <option key={d.department_id} value={d.department_id}>
                      {d.department_name}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-saathi-teal text-white font-bold text-sm">
                <UserPlus className="w-4 h-4" /> Register Walk-In Token
              </button>
            </form>

            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 overflow-x-auto">
              <h3 className="font-bold text-lg mb-4">Live Digital Queue ({queue.length})</h3>
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs text-slate-500 border-b dark:border-slate-800">
                    <th className="pb-2">Token</th>
                    <th className="pb-2">Patient</th>
                    <th className="pb-2">Department</th>
                    <th className="pb-2">Doctor</th>
                    <th className="pb-2">Est. Wait</th>
                    <th className="pb-2">Status</th>
                    <th className="pb-2">Update Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y dark:divide-slate-800">
                  {queue.map((t) => (
                    <tr key={t.id}>
                      <td className="py-3 font-black text-saathi-teal">{t.token_number}</td>
                      <td className="py-3">
                        {t.patient_display_name}{" "}
                        {t.is_walk_in && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-500 font-bold">WALK-IN</span>}
                      </td>
                      <td className="py-3">{t.department_name}</td>
                      <td className="py-3 text-xs">{t.doctor_name}</td>
                      <td className="py-3">~{t.estimated_wait_minutes}m</td>
                      <td className="py-3 font-bold text-xs">{t.status}</td>
                      <td className="py-3 flex flex-wrap gap-1.5">
                        {["CHECKED_IN", "WAITING", "IN_CONSULTATION", "COMPLETED", "CANCELLED"].map((st) => (
                          <button
                            key={st}
                            onClick={() => handleTokenStatus(t.id, st)}
                            disabled={t.status === st}
                            className={`px-2 py-1 rounded text-[10px] font-bold ${
                              t.status === st
                                ? "bg-saathi-teal text-white"
                                : "bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700"
                            }`}
                          >
                            {st.replace("_", " ")}
                          </button>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 4. DOCTOR MANAGEMENT */}
        {activeTab === "doctors" && (
          <div className="space-y-6">
            <form onSubmit={handleAddDoctor} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-semibold mb-1">Doctor Name</label>
                <input
                  type="text"
                  required
                  value={newDoc.name}
                  onChange={(e) => setNewDoc({ ...newDoc, name: e.target.value })}
                  placeholder="Dr. Priya Patel"
                  className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Specialization</label>
                <input
                  type="text"
                  required
                  value={newDoc.specialization}
                  onChange={(e) => setNewDoc({ ...newDoc, specialization: e.target.value })}
                  placeholder="General Physician"
                  className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Department</label>
                <select
                  value={newDoc.department_id}
                  onChange={(e) => setNewDoc({ ...newDoc, department_id: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-sm"
                >
                  {(analytics?.department_load || []).map((d) => (
                    <option key={d.department_id} value={d.department_id}>
                      {d.department_name}
                    </option>
                  ))}
                </select>
              </div>
              <button type="submit" className="inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-saathi-teal text-white font-bold text-sm">
                <Plus className="w-4 h-4" /> Add Doctor
              </button>
            </form>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {doctors.map((doc) => (
                <div key={doc.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold">{doc.name}</h4>
                    <p className="text-xs text-slate-500">
                      {doc.specialization} • {doc.department_name}
                    </p>
                    <p className="text-xs text-saathi-teal mt-1">
                      <Clock className="inline w-3 h-3 mr-1" />
                      {doc.consultation_timings} (Cap: {doc.max_daily_patients}/day)
                    </p>
                  </div>
                  <button
                    onClick={() => handleToggleDoctor(doc)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-bold ${
                      doc.is_available ? "bg-emerald-500/20 text-emerald-500" : "bg-rose-500/20 text-rose-500"
                    }`}
                  >
                    {doc.is_available ? "Available" : "Unavailable"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 5. ANALYTICS */}
        {activeTab === "analytics" && analytics && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <KpiCard title="Completed Consultations" value={analytics.completed_today} sub="Today" />
              <KpiCard title="Cancellation Rate" value={`${analytics.cancellation_rate_percent}%`} sub="Appointments cancelled" />
              <KpiCard title="Average Wait Time" value={`${analytics.average_wait_minutes} min`} sub="Across active departments" />
            </div>
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5">
              <h3 className="font-bold text-lg mb-1">Weekly Patient Volume (Demo Trend)</h3>
              <p className="text-xs text-slate-500 mb-4">Appointments vs Walk-In Registrations</p>
              <div className="grid grid-cols-7 gap-3 items-end h-44 pt-4">
                {analytics.weekly_volume_demo.map((d) => (
                  <div key={d.day} className="flex flex-col items-center gap-1 h-full justify-end">
                    <span className="text-[10px] font-bold">{d.appointments + d.walk_ins}</span>
                    <div className="w-full flex flex-col justify-end h-32 gap-0.5">
                      <div className="w-full bg-amber-400 rounded-t" style={{ height: `${Math.round((d.walk_ins / 130) * 100)}%` }} title={`Walk-ins: ${d.walk_ins}`} />
                      <div className="w-full bg-saathi-teal rounded-b" style={{ height: `${Math.round((d.appointments / 130) * 100)}%` }} title={`Appointments: ${d.appointments}`} />
                    </div>
                    <span className="text-xs font-semibold">{d.day}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* BLOOD BANK */}
        {activeTab === "bloodbank" && (() => {
          const results = selectedBloodGroup ? (DEMO_BLOOD_BANK[selectedBloodGroup] || []) : [];
          const available = results.filter((h) => h.available);
          const unavailable = results.filter((h) => !h.available);
          return (
            <div className="space-y-6">
              {/* Blood Group Selector */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6">
                <div className="flex items-center gap-3 mb-4">
                  <Droplets className="w-6 h-6 text-rose-500" />
                  <div>
                    <h3 className="font-bold text-lg">Select Blood Group</h3>
                    <p className="text-xs text-slate-500">Choose a blood group to find available hospitals near you (Demo Data)</p>
                  </div>
                </div>
                <div className="grid grid-cols-4 sm:grid-cols-8 gap-3">
                  {BLOOD_GROUPS.map((bg) => (
                    <button
                      key={bg}
                      onClick={() => setSelectedBloodGroup(selectedBloodGroup === bg ? null : bg)}
                      className={`py-3 rounded-2xl font-black text-lg transition-all shadow-sm border-2 ${
                        selectedBloodGroup === bg
                          ? "bg-rose-600 text-white border-rose-600 scale-105 shadow-rose-500/30 shadow-lg"
                          : "bg-rose-50 dark:bg-rose-950/30 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-800 hover:border-rose-500 hover:bg-rose-100 dark:hover:bg-rose-900/40"
                      }`}
                    >
                      {bg}
                    </button>
                  ))}
                </div>
              </div>

              {/* Results */}
              {!selectedBloodGroup && (
                <div className="p-10 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                  <Droplets className="w-12 h-12 text-rose-300 mx-auto mb-3" />
                  <p className="font-semibold text-slate-500">Select a blood group above to see available hospitals</p>
                  <p className="text-xs text-slate-400 mt-1">Demo data covers major hospitals across Roorkee, Rishikesh, Delhi, Bhubaneswar, Cuttack, Bengaluru & more</p>
                </div>
              )}

              {selectedBloodGroup && (
                <div className="space-y-4">
                  {/* Summary bar */}
                  <div className="flex flex-wrap items-center gap-3 p-4 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                    <span className="px-4 py-2 rounded-xl bg-rose-600 text-white font-black text-xl">{selectedBloodGroup}</span>
                    <div>
                      <p className="font-bold text-sm">{available.length} hospital(s) with stock available</p>
                      <p className="text-xs text-slate-500">{unavailable.length} hospital(s) currently out of stock</p>
                    </div>
                    <span className="ml-auto px-3 py-1 rounded-full bg-amber-500/15 text-amber-600 dark:text-amber-400 text-xs font-bold">DEMO DATA</span>
                  </div>

                  {/* Available */}
                  {available.length > 0 && (
                    <div>
                      <h4 className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mb-2 px-1">✅ Available ({available.length})</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {available.map((h, idx) => (
                          <div key={idx} className="bg-white dark:bg-slate-900 rounded-2xl border border-emerald-200 dark:border-emerald-800/50 p-5 space-y-3">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-base">{h.hospital}</h4>
                                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                                  {h.city}
                                </p>
                              </div>
                              <span className="shrink-0 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-600 dark:text-emerald-400 font-black text-sm">
                                {h.units} units
                              </span>
                            </div>
                            <p className="text-xs text-slate-500">{h.address}</p>
                            <div className="flex flex-wrap gap-2">
                              <a
                                href={`tel:${h.phone}`}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-saathi-teal text-white text-xs font-bold hover:opacity-90"
                              >
                                <Phone className="w-3.5 h-3.5" />
                                Call Blood Bank
                              </a>
                              <button
                                onClick={() => {
                                  navigator.clipboard.writeText(h.phone);
                                  alert(`Copied: ${h.phone}`);
                                }}
                                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:opacity-80"
                              >
                                Copy Number
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Out of Stock */}
                  {unavailable.length > 0 && (
                    <div>
                      <h4 className="text-sm font-bold text-rose-500 mb-2 px-1">⚠️ Out of Stock ({unavailable.length})</h4>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {unavailable.map((h, idx) => (
                          <div key={idx} className="bg-slate-50 dark:bg-slate-900/50 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 opacity-60 space-y-2">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <h4 className="font-bold text-base">{h.hospital}</h4>
                                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                                  <MapPin className="w-3.5 h-3.5 text-rose-400" />
                                  {h.city}
                                </p>
                              </div>
                              <span className="shrink-0 px-3 py-1 rounded-full bg-rose-500/20 text-rose-500 font-bold text-xs">Out of Stock</span>
                            </div>
                            <p className="text-xs text-slate-500">{h.address}</p>
                            <a
                              href={`tel:${h.phone}`}
                              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 text-xs font-bold hover:opacity-80"
                            >
                              <Phone className="w-3.5 h-3.5" />
                              Enquire
                            </a>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {results.length === 0 && (
                    <div className="p-10 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                      <p className="font-semibold text-slate-500">No demo data for this blood group yet.</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })()}

        {/* 6. CONSENT-BASED SOS EMERGENCY COORDINATION */}
        {activeTab === "emergency" && (
          <div className="space-y-4">
            {emergencies.length === 0 ? (
              <div className="p-8 text-center bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800">
                No incoming SOS hospital coordination requests.
              </div>
            ) : (
              emergencies.map((req) => (
                <div key={req.request_code} className="bg-white dark:bg-slate-900 rounded-2xl border border-rose-500/30 p-5 flex flex-col md:flex-row justify-between gap-4">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <AlertTriangle className="w-5 h-5 text-rose-500" />
                      <span className="font-black text-base">{req.request_code}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-rose-500/15 text-rose-500 font-bold">{req.urgency}</span>
                      <span className="text-xs px-2 py-0.5 rounded-full bg-slate-200 dark:bg-slate-800 font-bold">{req.status}</span>
                    </div>
                    <p className="text-sm font-semibold">
                      SAATHI Event: {req.saathi_event_id} • Incident: {req.incident_type}
                    </p>
                    <p className="text-xs text-slate-500">
                      Patient: {req.patient_label} • Consent Given: {req.user_consent_given ? "YES (Explicit)" : "NO"} • Location:{" "}
                      {req.latitude ? `${req.latitude.toFixed(4)}, ${req.longitude.toFixed(4)}` : "Pending"}
                    </p>
                    {req.acknowledged_by && (
                      <p className="text-xs text-emerald-500 font-semibold">
                        <CheckCircle2 className="inline w-3.5 h-3.5 mr-1" />
                        Acknowledged by {req.acknowledged_by} — {req.hospital_notes}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => handleEmergencyAction(req.request_code, "ACKNOWLEDGED")}
                      className="px-3 py-2 rounded-xl bg-amber-500 text-black font-bold text-xs"
                    >
                      Acknowledge
                    </button>
                    <button
                      onClick={() => handleEmergencyAction(req.request_code, "ASSISTANCE_COORDINATED")}
                      className="px-3 py-2 rounded-xl bg-emerald-600 text-white font-bold text-xs"
                    >
                      Coordinate Assistance
                    </button>
                    <button
                      onClick={() => handleEmergencyAction(req.request_code, "CLOSED")}
                      className="px-3 py-2 rounded-xl bg-slate-200 dark:bg-slate-800 font-bold text-xs"
                    >
                      Close
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function KpiCard({ title, value, sub, highlight = false }) {
  return (
    <div
      className={`rounded-2xl p-5 border ${
        highlight
          ? "bg-rose-500/10 border-rose-500/40"
          : "bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800"
      }`}
    >
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">{title}</p>
      <p className="text-2xl font-black mt-1">{value}</p>
      <p className="text-xs text-slate-500 mt-1">{sub}</p>
    </div>
  );
}
