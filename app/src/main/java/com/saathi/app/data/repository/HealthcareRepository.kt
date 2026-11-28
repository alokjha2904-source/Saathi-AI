package com.saathi.app.data.repository

import com.saathi.app.data.model.*
import com.saathi.app.data.remote.SaathiApiClient
import com.saathi.app.util.LocationHelper
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.UUID
import kotlin.math.roundToInt

/**
 * Unified repository for Smart Healthcare, AI Crowd Forecast, Digital Queue Tokens,
 * and Consent-Based Emergency-to-Hospital Coordination.
 * Syncs with FastAPI backend when reachable and provides clearly-labelled local Demo Mode fallback.
 */
object HealthcareRepository {

    private val _myTokens = MutableStateFlow<List<QueueTokenInfo>>(emptyList())
    val myTokens = _myTokens.asStateFlow()

    private val _emergencyRequests = MutableStateFlow<List<EmergencyHospitalRequestInfo>>(emptyList())
    val emergencyRequests = _emergencyRequests.asStateFlow()

    private val _isBackendConnected = MutableStateFlow(false)
    val isBackendConnected = _isBackendConnected.asStateFlow()

    val availableCities = listOf(
        "All Cities",
        "Near Me (GPS)",
        "Bhubaneswar",
        "Cuttack",
        "Roorkee",
        "Delhi",
        "Mumbai",
        "Bengaluru"
    )

    private fun generateCityDemoHospitals(
        cityName: String,
        baseLat: Double? = null,
        baseLng: Double? = null
    ): List<HospitalInfo> {
        val cleanCity = cityName.trim().replaceFirstChar { it.uppercase() }
        val idBase = (cleanCity.lowercase().hashCode() and 0x0FFF) + 1000
        val lat0 = baseLat ?: 29.8543
        val lng0 = baseLng ?: 77.8880

        return listOf(
            HospitalInfo(
                id = idBase + 1,
                name = "$cleanCity Civil & Smart Hospital (Demo)",
                address = "Civil Lines, $cleanCity",
                city = cleanCity,
                latitude = lat0 + 0.008,
                longitude = lng0 + 0.006,
                distanceKm = 1.2,
                phone = "+91 1800 112 001",
                services = listOf("24x7 Emergency", "Trauma Care", "General Medicine", "Cardiology", "Pediatrics", "Pharmacy"),
                operatingHoursLabel = "24x7 Open (Demo)",
                departments = listOf(
                    DepartmentInfo(idBase * 10 + 1, "General Medicine", "GEN", "Ground Floor", 10),
                    DepartmentInfo(idBase * 10 + 2, "Emergency & Trauma", "EMG", "Wing A", 8),
                    DepartmentInfo(idBase * 10 + 3, "Cardiology", "CRD", "2nd Floor", 15),
                    DepartmentInfo(idBase * 10 + 4, "Pediatrics", "PED", "1st Floor", 12),
                    DepartmentInfo(idBase * 10 + 5, "Orthopedics", "ORT", "3rd Floor", 14)
                ),
                availableDoctorsCount = 6,
                currentWaitingPatients = 3,
                estimatedWaitMinutes = 12,
                isDemo = true
            ),
            HospitalInfo(
                id = idBase + 2,
                name = "Apollo Care $cleanCity (Demo)",
                address = "Main Station Road, $cleanCity",
                city = cleanCity,
                latitude = lat0 - 0.014,
                longitude = lng0 + 0.012,
                distanceKm = 2.6,
                phone = "+91 1800 112 002",
                services = listOf("24x7 Emergency", "ICU", "Orthopedics", "General Medicine", "Cardiology"),
                operatingHoursLabel = "24x7 Open (Demo)",
                departments = listOf(
                    DepartmentInfo(idBase * 10 + 6, "General Medicine", "GEN", "Ground Floor", 11),
                    DepartmentInfo(idBase * 10 + 7, "Emergency & Trauma", "EMG", "Wing A", 8),
                    DepartmentInfo(idBase * 10 + 8, "Cardiology", "CRD", "2nd Floor", 15),
                    DepartmentInfo(idBase * 10 + 9, "Orthopedics", "ORT", "3rd Floor", 14)
                ),
                availableDoctorsCount = 5,
                currentWaitingPatients = 2,
                estimatedWaitMinutes = 9,
                isDemo = true
            ),
            HospitalInfo(
                id = idBase + 3,
                name = "SAATHI Multi-Specialty $cleanCity (Demo)",
                address = "Central Highway, $cleanCity",
                city = cleanCity,
                latitude = lat0 + 0.021,
                longitude = lng0 - 0.018,
                distanceKm = 4.1,
                phone = "+91 1800 112 003",
                services = listOf("Emergency", "General Medicine", "Pediatrics", "Gynecology"),
                operatingHoursLabel = "24x7 Open (Demo)",
                departments = listOf(
                    DepartmentInfo(idBase * 10 + 10, "General Medicine", "GEN", "Ground Floor", 12),
                    DepartmentInfo(idBase * 10 + 11, "Emergency & Trauma", "EMG", "Ground Floor", 9),
                    DepartmentInfo(idBase * 10 + 12, "Pediatrics", "PED", "1st Floor", 12)
                ),
                availableDoctorsCount = 5,
                currentWaitingPatients = 4,
                estimatedWaitMinutes = 16,
                isDemo = true
            )
        )
    }

    private fun todayStr(): String = SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())

    private fun demoHospitals(): List<HospitalInfo> = listOf(
        HospitalInfo(
            id = 1,
            name = "KIIT KIMS Smart Hospital (Demo)",
            address = "KIIT Campus 5, Patia, Bhubaneswar",
            city = "Bhubaneswar",
            latitude = 20.3541,
            longitude = 85.8145,
            distanceKm = 0.4,
            phone = "+91 674 2725113",
            services = listOf("24x7 Emergency", "Trauma Care", "General OPD", "Cardiology", "Pediatrics", "Pharmacy"),
            operatingHoursLabel = "24x7 Open (Demo)",
            departments = listOf(
                DepartmentInfo(1, "General Medicine", "GEN", "Ground Floor", 10),
                DepartmentInfo(2, "Emergency & Trauma", "EMG", "Wing A", 8),
                DepartmentInfo(3, "Cardiology", "CRD", "2nd Floor", 15),
                DepartmentInfo(4, "Pediatrics", "PED", "1st Floor", 12),
                DepartmentInfo(5, "Orthopedics", "ORT", "3rd Floor", 14)
            ),
            availableDoctorsCount = 6,
            currentWaitingPatients = 4,
            estimatedWaitMinutes = 16,
            isDemo = true
        ),
        HospitalInfo(
            id = 2,
            name = "Apollo Care Bhubaneswar (Demo)",
            address = "Plot 251, Sainik School Road, Unit 15",
            city = "Bhubaneswar",
            latitude = 20.3056,
            longitude = 85.8318,
            distanceKm = 5.6,
            phone = "+91 674 6661016",
            services = listOf("24x7 Emergency", "ICU", "Orthopedics", "General Medicine", "Cardiology"),
            operatingHoursLabel = "24x7 Open (Demo)",
            departments = listOf(
                DepartmentInfo(6, "General Medicine", "GEN", "Ground Floor", 11),
                DepartmentInfo(7, "Emergency & Trauma", "EMG", "Wing A", 8),
                DepartmentInfo(8, "Cardiology", "CRD", "2nd Floor", 15),
                DepartmentInfo(9, "Orthopedics", "ORT", "3rd Floor", 14)
            ),
            availableDoctorsCount = 5,
            currentWaitingPatients = 2,
            estimatedWaitMinutes = 10,
            isDemo = true
        ),
        HospitalInfo(
            id = 3,
            name = "AIIMS Regional Outreach Center (Demo)",
            address = "Sijua, Patrapada, Bhubaneswar",
            city = "Bhubaneswar",
            latitude = 20.2389,
            longitude = 85.7745,
            distanceKm = 13.4,
            phone = "+91 674 2476789",
            services = listOf("Emergency", "General Medicine", "Pediatrics", "Gynecology"),
            operatingHoursLabel = "24x7 Open (Demo)",
            departments = listOf(
                DepartmentInfo(10, "General Medicine", "GEN", "Ground Floor", 12),
                DepartmentInfo(11, "Emergency & Trauma", "EMG", "Ground Floor", 9),
                DepartmentInfo(12, "Pediatrics", "PED", "1st Floor", 12)
            ),
            availableDoctorsCount = 5,
            currentWaitingPatients = 3,
            estimatedWaitMinutes = 14,
            isDemo = true
        ),
        HospitalInfo(
            id = 4,
            name = "SCB Medical & Smart Care (Demo)",
            address = "Mangalabag, Cuttack",
            city = "Cuttack",
            latitude = 20.4686,
            longitude = 85.8891,
            distanceKm = 24.5,
            phone = "+91 671 2414080",
            services = listOf("24x7 Emergency", "Trauma Care", "General Medicine", "Cardiology", "Pediatrics"),
            operatingHoursLabel = "24x7 Open (Demo)",
            departments = listOf(
                DepartmentInfo(13, "General Medicine", "GEN", "Ground Floor", 12),
                DepartmentInfo(14, "Emergency & Trauma", "EMG", "Wing B", 9),
                DepartmentInfo(15, "Cardiology", "CRD", "2nd Floor", 15),
                DepartmentInfo(16, "Pediatrics", "PED", "1st Floor", 12)
            ),
            availableDoctorsCount = 7,
            currentWaitingPatients = 5,
            estimatedWaitMinutes = 18,
            isDemo = true
        ),
        HospitalInfo(
            id = 5,
            name = "Safdarjung Smart Care (Demo)",
            address = "Ansari Nagar West, New Delhi",
            city = "Delhi",
            latitude = 28.5672,
            longitude = 77.2100,
            distanceKm = null,
            phone = "+91 11 26730000",
            services = listOf("24x7 Emergency", "ICU", "General Medicine", "Cardiology", "Orthopedics"),
            operatingHoursLabel = "24x7 Open (Demo)",
            departments = listOf(
                DepartmentInfo(17, "General Medicine", "GEN", "Ground Floor", 11),
                DepartmentInfo(18, "Emergency & Trauma", "EMG", "Block A", 8),
                DepartmentInfo(19, "Cardiology", "CRD", "3rd Floor", 15),
                DepartmentInfo(20, "Orthopedics", "ORT", "2nd Floor", 14)
            ),
            availableDoctorsCount = 8,
            currentWaitingPatients = 6,
            estimatedWaitMinutes = 20,
            isDemo = true
        ),
        HospitalInfo(
            id = 6,
            name = "Lilavati Care Hub (Demo)",
            address = "Bandra West, Mumbai",
            city = "Mumbai",
            latitude = 19.0510,
            longitude = 72.8286,
            distanceKm = null,
            phone = "+91 22 26751000",
            services = listOf("24x7 Emergency", "Cardiology", "Pediatrics", "General Medicine"),
            operatingHoursLabel = "24x7 Open (Demo)",
            departments = listOf(
                DepartmentInfo(21, "General Medicine", "GEN", "1st Floor", 10),
                DepartmentInfo(22, "Emergency & Trauma", "EMG", "Ground Floor", 8),
                DepartmentInfo(23, "Cardiology", "CRD", "4th Floor", 15),
                DepartmentInfo(24, "Pediatrics", "PED", "2nd Floor", 12)
            ),
            availableDoctorsCount = 6,
            currentWaitingPatients = 3,
            estimatedWaitMinutes = 12,
            isDemo = true
        ),
        HospitalInfo(
            id = 7,
            name = "Manipal Smart Hospital (Demo)",
            address = "HAL Old Airport Rd, Bengaluru",
            city = "Bengaluru",
            latitude = 12.9583,
            longitude = 77.6488,
            distanceKm = null,
            phone = "+91 80 25024444",
            services = listOf("24x7 Emergency", "Orthopedics", "Cardiology", "General Medicine", "Pediatrics"),
            operatingHoursLabel = "24x7 Open (Demo)",
            departments = listOf(
                DepartmentInfo(25, "General Medicine", "GEN", "Ground Floor", 10),
                DepartmentInfo(26, "Emergency & Trauma", "EMG", "Wing A", 7),
                DepartmentInfo(27, "Orthopedics", "ORT", "3rd Floor", 14),
                DepartmentInfo(28, "Pediatrics", "PED", "2nd Floor", 12)
            ),
            availableDoctorsCount = 6,
            currentWaitingPatients = 4,
            estimatedWaitMinutes = 15,
            isDemo = true
        )
    )

    private fun demoDoctors(hospitalId: Int, departmentId: Int?): List<DoctorInfo> {
        val all = listOf(
            DoctorInfo(1, hospitalId, departmentId ?: 1, "General Medicine", "GEN", "Dr. Ananya Mohanty (Demo)", "General Physician", "MBBS, MD", "09:00 AM - 02:00 PM", true, true),
            DoctorInfo(2, hospitalId, departmentId ?: 1, "General Medicine", "GEN", "Dr. Rajeshwar Nayak (Demo)", "Internal Medicine", "MBBS, MD", "10:00 AM - 04:00 PM", true, true),
            DoctorInfo(3, hospitalId, departmentId ?: 2, "Emergency & Trauma", "EMG", "Dr. Siddharth Das (Demo)", "Emergency & Trauma", "MBBS, MD", "24x7 Rotational", true, true),
            DoctorInfo(4, hospitalId, departmentId ?: 3, "Cardiology", "CRD", "Dr. Meera Patnaik (Demo)", "Cardiologist", "MBBS, DM", "09:30 AM - 01:30 PM", true, true)
        )
        return if (departmentId == null) all else all.filter { it.departmentId == departmentId }.ifEmpty { all.take(2) }
    }

    suspend fun fetchHospitals(
        query: String = "",
        department: String = "All",
        city: String = "All Cities",
        lat: Double? = null,
        lng: Double? = null,
        gpsCityLabel: String? = null
    ): List<HospitalInfo> {
        val useLat = lat ?: 20.3541
        val useLng = lng ?: 85.8145
        val qParam = if (query.isNotBlank()) "&q=${java.net.URLEncoder.encode(query, "UTF-8")}" else ""
        val dParam = if (department != "All") "&department=${java.net.URLEncoder.encode(department, "UTF-8")}" else ""
        val resp = SaathiApiClient.getJson("/api/v1/hospitals?lat=$useLat&lng=$useLng$qParam$dParam")
        val filterByCity: (HospitalInfo) -> Boolean = { h ->
            city == "All Cities" || city == "All" || city == "Near Me (GPS)" ||
                h.city.contains(city, ignoreCase = true) || h.address.contains(city, ignoreCase = true)
        }
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            _isBackendConnected.value = true
            val arr = resp.optJSONArray("hospitals")
            if (arr != null) {
                val list = mutableListOf<HospitalInfo>()
                for (i in 0 until arr.length()) {
                    val o = arr.getJSONObject(i)
                    val sArr = o.optJSONArray("services")
                    val services = (0 until (sArr?.length() ?: 0)).map { sArr!!.getString(it) }
                    val dArr = o.optJSONArray("departments")
                    val depts = (0 until (dArr?.length() ?: 0)).map { idx ->
                        val d = dArr!!.getJSONObject(idx)
                        DepartmentInfo(d.getInt("id"), d.getString("name"), d.getString("code"), d.optString("floor", "Ground"), d.optInt("avg_consult_minutes", 12))
                    }
                    list.add(
                        HospitalInfo(
                            id = o.getInt("id"),
                            name = o.getString("name"),
                            address = o.getString("address"),
                            city = o.optString("city", "Bhubaneswar"),
                            latitude = o.getDouble("latitude"),
                            longitude = o.getDouble("longitude"),
                            distanceKm = if (o.isNull("distance_km")) null else o.getDouble("distance_km"),
                            phone = o.getString("phone"),
                            services = services,
                            operatingHoursLabel = "24x7 Open",
                            departments = depts,
                            availableDoctorsCount = o.optInt("available_doctors_count", 3),
                            currentWaitingPatients = o.optInt("current_waiting_patients", 2),
                            estimatedWaitMinutes = o.optInt("estimated_wait_minutes", 12),
                            isDemo = o.optBoolean("is_demo", true)
                        )
                    )
                }
                val filtered = list.filter(filterByCity)
                if (filtered.isNotEmpty() || city == "All Cities") {
                    return if (lat != null && lng != null) filtered.sortedBy { it.distanceKm ?: Double.MAX_VALUE } else filtered
                }
            }
        }
        _isBackendConnected.value = false

        val baseList = demoHospitals().map { h ->
            if (lat != null && lng != null) {
                val dist = (LocationHelper.calculateDistanceKm(lat, lng, h.latitude, h.longitude) * 10.0).roundToInt() / 10.0
                h.copy(distanceKm = dist)
            } else {
                h
            }
        }

        val matchedCity = baseList.filter(filterByCity)
        val candidatePool = when {
            city == "Near Me (GPS)" && lat != null && lng != null -> {
                val nearbyPreset = baseList.filter { (it.distanceKm ?: Double.MAX_VALUE) <= 50.0 }
                if (nearbyPreset.isNotEmpty()) {
                    baseList
                } else {
                    val label = gpsCityLabel?.takeIf { it.isNotBlank() && !it.contains(",") } ?: "Your Area"
                    generateCityDemoHospitals(label, lat, lng) + baseList
                }
            }
            matchedCity.isNotEmpty() -> matchedCity
            city != "All Cities" && city != "All" && city.isNotBlank() -> generateCityDemoHospitals(city, lat, lng)
            else -> baseList
        }

        return candidatePool
            .filter { h ->
                (query.isBlank() || h.name.contains(query, true) || h.address.contains(query, true) || h.city.contains(query, true)) &&
                    (department == "All" || h.departments.any { it.name.contains(department, true) })
            }
            .let { list ->
                if (lat != null && lng != null) list.sortedBy { it.distanceKm ?: Double.MAX_VALUE } else list
            }
    }

    suspend fun fetchDoctors(hospitalId: Int, departmentId: Int? = null): List<DoctorInfo> {
        val deptParam = if (departmentId != null) "?department_id=$departmentId" else ""
        val resp = SaathiApiClient.getJson("/api/v1/hospitals/$hospitalId/doctors$deptParam")
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            _isBackendConnected.value = true
            val arr = resp.optJSONArray("doctors")
            if (arr != null) {
                return (0 until arr.length()).map { i ->
                    val o = arr.getJSONObject(i)
                    DoctorInfo(
                        id = o.getInt("id"),
                        hospitalId = o.getInt("hospital_id"),
                        departmentId = o.getInt("department_id"),
                        departmentName = o.optString("department_name", "General"),
                        departmentCode = o.optString("department_code", "GEN"),
                        name = o.getString("name"),
                        specialization = o.getString("specialization"),
                        qualification = o.optString("qualification", "MBBS, MD"),
                        consultationTimings = o.optString("consultation_timings", "09:00 AM - 02:00 PM"),
                        isAvailable = o.optBoolean("is_available", true),
                        isDemo = o.optBoolean("is_demo", true)
                    )
                }
            }
        }
        return demoDoctors(hospitalId, departmentId)
    }

    suspend fun fetchSmartSlots(doctorId: Int, dateStr: String = todayStr()): List<SmartSlotInfo> {
        val resp = SaathiApiClient.getJson("/api/v1/appointments/slots?doctor_id=$doctorId&appointment_date=$dateStr")
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            _isBackendConnected.value = true
            val arr = resp.optJSONArray("slots")
            if (arr != null) {
                return (0 until arr.length()).map { i ->
                    val o = arr.getJSONObject(i)
                    SmartSlotInfo(
                        slotTime = o.getString("slot_time"),
                        isAvailable = o.getBoolean("is_available"),
                        crowdLevel = o.getString("crowd_level"),
                        predictedWaitMinutes = o.getInt("predicted_wait_minutes"),
                        predictedPatients = o.optDouble("predicted_patients", 6.0),
                        isRecommended = o.optBoolean("is_recommended", false),
                        isDemoPrediction = o.optBoolean("is_demo_prediction", true)
                    )
                }
            }
        }
        return listOf(
            SmartSlotInfo("09:00 AM", true, "HIGH", 34, 18.0, false, true),
            SmartSlotInfo("10:30 AM", true, "MODERATE", 21, 12.0, false, true),
            SmartSlotInfo("12:00 PM", true, "LOW", 9, 5.0, true, true),
            SmartSlotInfo("02:00 PM", true, "LOW", 11, 6.0, false, true),
            SmartSlotInfo("03:30 PM", true, "MODERATE", 18, 10.0, false, true),
            SmartSlotInfo("05:00 PM", true, "HIGH", 28, 15.0, false, true)
        )
    }

    suspend fun compareHospitals(
        department: String = "General Medicine",
        currentHospitals: List<HospitalInfo> = emptyList()
    ): List<HospitalComparisonInfo> {
        if (currentHospitals.isNotEmpty()) {
            val minWait = currentHospitals.minOf { it.estimatedWaitMinutes }
            return currentHospitals.sortedBy { it.estimatedWaitMinutes }.map { h ->
                val crowd = when {
                    h.estimatedWaitMinutes <= 10 -> "LOW"
                    h.estimatedWaitMinutes <= 18 -> "MODERATE"
                    else -> "HIGH"
                }
                HospitalComparisonInfo(
                    hospitalId = h.id,
                    hospitalName = h.name,
                    distanceKm = h.distanceKm,
                    departmentName = department,
                    availableDoctors = h.availableDoctorsCount,
                    estimatedWaitMinutes = h.estimatedWaitMinutes,
                    crowdLevel = crowd,
                    recommendedForLowWait = h.estimatedWaitMinutes == minWait
                )
            }
        }
        val resp = SaathiApiClient.getJson("/api/v1/hospitals/compare?department=${java.net.URLEncoder.encode(department, "UTF-8")}")
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            val arr = resp.optJSONArray("hospitals")
            if (arr != null) {
                return (0 until arr.length()).map { i ->
                    val o = arr.getJSONObject(i)
                    HospitalComparisonInfo(
                        hospitalId = o.getInt("hospital_id"),
                        hospitalName = o.getString("hospital_name"),
                        distanceKm = if (o.isNull("distance_km")) null else o.getDouble("distance_km"),
                        departmentName = o.getString("department_name"),
                        availableDoctors = o.getInt("available_doctors"),
                        estimatedWaitMinutes = o.getInt("estimated_wait_minutes"),
                        crowdLevel = o.getString("crowd_level"),
                        recommendedForLowWait = o.optBoolean("recommended_for_low_wait", false)
                    )
                }
            }
        }
        return listOf(
            HospitalComparisonInfo(2, "Apollo Care Bhubaneswar (Demo)", 5.6, department, 5, 10, "LOW", true),
            HospitalComparisonInfo(1, "KIIT KIMS Smart Hospital (Demo)", 0.4, department, 6, 16, "MODERATE", false),
            HospitalComparisonInfo(3, "AIIMS Regional Outreach Center (Demo)", 13.4, department, 5, 14, "LOW", false)
        )
    }

    suspend fun bookAppointment(
        patientName: String,
        patientPhone: String,
        hospital: HospitalInfo,
        department: DepartmentInfo,
        doctor: DoctorInfo,
        appointmentDate: String,
        slotTime: String
    ): Result<QueueTokenInfo> {
        val body = JSONObject().apply {
            put("patient_name", patientName.ifBlank { "SAATHI User" })
            put("patient_phone", patientPhone.ifBlank { "+919876543210" })
            put("hospital_id", hospital.id)
            put("department_id", department.id)
            put("doctor_id", doctor.id)
            put("appointment_date", appointmentDate)
            put("slot_time", slotTime)
            put("is_demo", true)
            put("hospital_name", hospital.name)
            put("hospital_city", hospital.city)
            put("department_name", department.name)
            put("doctor_name", doctor.name)
        }
        val resp = SaathiApiClient.postJson("/api/v1/appointments", body)
        if (resp != null) {
            val code = resp.optInt("_http_code", 0)
            if (code == 409) {
                return Result.failure(IllegalStateException(resp.optString("detail", "Slot already booked")))
            }
            if (code in 200..299) {
                _isBackendConnected.value = true
                val tok = resp.getJSONObject("token")
                val tokenInfo = QueueTokenInfo(
                    id = tok.getInt("id"),
                    tokenNumber = tok.getString("token_number"),
                    appointmentCode = resp.getString("appointment_code"),
                    slotTime = slotTime,
                    hospitalId = hospital.id,
                    hospitalName = hospital.name,
                    departmentId = department.id,
                    departmentName = department.name,
                    doctorName = doctor.name,
                    patientDisplayName = patientName.ifBlank { "SAATHI User" },
                    queueDate = appointmentDate,
                    queuePosition = tok.getInt("queue_position"),
                    patientsAhead = tok.getInt("patients_ahead"),
                    status = tok.getString("status"),
                    estimatedWaitMinutes = tok.getInt("estimated_wait_minutes"),
                    isWalkIn = false,
                    isDemo = true
                )
                _myTokens.value = listOf(tokenInfo) + _myTokens.value
                return Result.success(tokenInfo)
            }
        }

        // Local Demo Fallback (prevent local duplicate slot)
        val duplicate = _myTokens.value.any {
            it.doctorName == doctor.name && it.queueDate == appointmentDate && it.slotTime == slotTime && it.status != "CANCELLED"
        }
        if (duplicate) {
            return Result.failure(IllegalStateException("This slot is already booked in your active queue."))
        }
        val code = "APT-${UUID.randomUUID().toString().take(6).uppercase()}"
        val tokenNum = "${department.code}-${105 + _myTokens.value.size}"
        val fallback = QueueTokenInfo(
            id = (1000 + _myTokens.value.size),
            tokenNumber = tokenNum,
            appointmentCode = code,
            slotTime = slotTime,
            hospitalId = hospital.id,
            hospitalName = hospital.name,
            departmentId = department.id,
            departmentName = department.name,
            doctorName = doctor.name,
            patientDisplayName = patientName.ifBlank { "SAATHI User" },
            queueDate = appointmentDate,
            queuePosition = 3,
            patientsAhead = 2,
            status = "BOOKED",
            estimatedWaitMinutes = 18,
            isWalkIn = false,
            isDemo = true
        )
        _myTokens.value = listOf(fallback) + _myTokens.value
        return Result.success(fallback)
    }

    suspend fun syncMyAppointmentsFromBackend(patientPhone: String) {
        val phoneParam = if (patientPhone.isNotBlank()) "?patient_phone=${java.net.URLEncoder.encode(patientPhone, "UTF-8")}" else ""
        val resp = SaathiApiClient.getJson("/api/v1/appointments$phoneParam")
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            _isBackendConnected.value = true
            val arr = resp.optJSONArray("appointments") ?: return
            val synced = mutableListOf<QueueTokenInfo>()
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                synced.add(
                    QueueTokenInfo(
                        id = if (o.isNull("token_id")) o.getInt("id") else o.getInt("token_id"),
                        tokenNumber = o.optString("token_number", o.getString("appointment_code")),
                        appointmentCode = o.getString("appointment_code"),
                        slotTime = o.getString("slot_time"),
                        hospitalId = o.getInt("hospital_id"),
                        hospitalName = o.optString("hospital_name", "SAATHI Hospital"),
                        departmentId = o.getInt("department_id"),
                        departmentName = o.optString("department_name", "General Medicine"),
                        doctorName = o.optString("doctor_name", "On-Duty Doctor"),
                        patientDisplayName = o.optString("patient_name", "Patient"),
                        queueDate = o.getString("appointment_date"),
                        queuePosition = o.optInt("queue_position", 1),
                        patientsAhead = maxOf(0, o.optInt("queue_position", 1) - 1),
                        status = o.getString("status"),
                        estimatedWaitMinutes = o.optInt("estimated_wait_minutes", 10),
                        isWalkIn = o.optBoolean("is_walk_in", false),
                        isDemo = o.optBoolean("is_demo", true)
                    )
                )
            }
            if (synced.isNotEmpty()) {
                _myTokens.value = synced
            }
        }
    }

    suspend fun fetchLiveQueue(hospitalId: Int = 1): List<QueueTokenInfo> {
        val resp = SaathiApiClient.getJson("/api/v1/queue/tokens?hospital_id=$hospitalId")
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            _isBackendConnected.value = true
            val arr = resp.optJSONArray("tokens")
            if (arr != null) {
                val list = (0 until arr.length()).map { i ->
                    val o = arr.getJSONObject(i)
                    QueueTokenInfo(
                        id = o.getInt("id"),
                        tokenNumber = o.getString("token_number"),
                        appointmentCode = if (o.isNull("appointment_code")) null else o.getString("appointment_code"),
                        slotTime = o.optString("slot_time", "Walk-In"),
                        hospitalId = o.getInt("hospital_id"),
                        hospitalName = o.optString("hospital_name", "Hospital"),
                        departmentId = o.getInt("department_id"),
                        departmentName = o.optString("department_name", "General"),
                        doctorName = o.optString("doctor_name", "Doctor"),
                        patientDisplayName = o.optString("patient_display_name", "Patient"),
                        queueDate = o.optString("queue_date", todayStr()),
                        queuePosition = o.optInt("queue_position", 1),
                        patientsAhead = o.optInt("patients_ahead", 0),
                        status = o.getString("status"),
                        estimatedWaitMinutes = o.optInt("estimated_wait_minutes", 10),
                        isWalkIn = o.optBoolean("is_walk_in", false),
                        isDemo = o.optBoolean("is_demo", true)
                    )
                }
                return list
            }
        }
        return _myTokens.value.ifEmpty {
            listOf(
                QueueTokenInfo(1, "GEN-101", "APT-DEMO-101", "09:00 AM", 1, "KIIT KIMS Smart Hospital (Demo)", 1, "General Medicine", "Dr. Ananya Mohanty (Demo)", "Aarav V.", todayStr(), 1, 0, "IN_CONSULTATION", 0, false, true),
                QueueTokenInfo(2, "GEN-102", "APT-DEMO-102", "09:30 AM", 1, "KIIT KIMS Smart Hospital (Demo)", 1, "General Medicine", "Dr. Ananya Mohanty (Demo)", "Sneha M.", todayStr(), 2, 1, "WAITING", 10, false, true),
                QueueTokenInfo(3, "GEN-103", null, "Walk-In", 1, "KIIT KIMS Smart Hospital (Demo)", 1, "General Medicine", "Dr. Ananya Mohanty (Demo)", "Rohan B.", todayStr(), 3, 2, "CHECKED_IN", 20, true, true)
            )
        }
    }

    suspend fun updateTokenStatus(tokenId: Int, newStatus: String) {
        SaathiApiClient.patchJson("/api/v1/queue/tokens/$tokenId/status", JSONObject().apply {
            put("status", newStatus)
        })
        _myTokens.value = _myTokens.value.map {
            if (it.id == tokenId) it.copy(status = newStatus) else it
        }
    }

    suspend fun fetchCrowdForecast(hospitalId: Int = 1): CrowdForecastInfo {
        val resp = SaathiApiClient.getJson("/api/v1/predictions/hospital/$hospitalId")
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            val peaksArr = resp.optJSONArray("peak_hours")
            val peaks = (0 until (peaksArr?.length() ?: 0)).map { peaksArr!!.getString(it) }
            val deptsArr = resp.optJSONArray("departments")
            val depts = (0 until (deptsArr?.length() ?: 0)).map { idx ->
                val d = deptsArr!!.getJSONObject(idx)
                DeptForecastInfo(
                    departmentCode = d.getString("department_code"),
                    departmentName = d.getString("department_name"),
                    next1hPatients = d.getDouble("next_1h_patients"),
                    next3hPatients = d.getDouble("next_3h_patients"),
                    estimatedWaitMinutes = d.getInt("estimated_wait_minutes"),
                    crowdLevel = d.getString("crowd_level")
                )
            }
            return CrowdForecastInfo(
                hospitalId = hospitalId,
                hospitalName = resp.optString("hospital_name", "KIIT KIMS Smart Hospital (Demo)"),
                modelName = resp.optString("model_name", "Gradient Boosting Regressor"),
                isDemoPrediction = resp.optBoolean("is_demo_prediction", true),
                next1hTotalPatients = resp.optDouble("next_1h_total_patients", 42.0),
                next3hTotalPatients = resp.optDouble("next_3h_total_patients", 118.0),
                peakHours = peaks,
                departments = depts
            )
        }
        return CrowdForecastInfo(
            hospitalId = hospitalId,
            hospitalName = "KIIT KIMS Smart Hospital (Demo)",
            modelName = "Gradient Boosting Regressor (Demo)",
            isDemoPrediction = true,
            next1hTotalPatients = 46.5,
            next3hTotalPatients = 128.0,
            peakHours = listOf("10:00", "11:00", "09:00"),
            departments = listOf(
                DeptForecastInfo("GEN", "General Medicine", 14.2, 39.0, 22, "MODERATE"),
                DeptForecastInfo("EMG", "Emergency & Trauma", 9.5, 27.0, 12, "MODERATE"),
                DeptForecastInfo("CRD", "Cardiology", 7.1, 19.5, 18, "LOW"),
                DeptForecastInfo("PED", "Pediatrics", 9.8, 26.0, 16, "MODERATE"),
                DeptForecastInfo("ORT", "Orthopedics", 5.9, 16.5, 14, "LOW")
            )
        )
    }

    suspend fun sendConsentEmergencyRequest(
        saathiEventId: String,
        hospital: HospitalInfo,
        patientName: String,
        latitude: Double?,
        longitude: Double?,
        incidentType: String,
        isDemo: Boolean
    ): EmergencyHospitalRequestInfo {
        val body = JSONObject().apply {
            put("saathi_event_id", saathiEventId)
            put("hospital_id", hospital.id)
            put("user_consent_given", true)
            put("patient_label", patientName.ifBlank { "SAATHI User" })
            if (latitude != null) put("latitude", latitude)
            if (longitude != null) put("longitude", longitude)
            put("incident_type", incidentType)
            put("urgency", "CRITICAL")
            put("is_demo", isDemo)
        }
        val resp = SaathiApiClient.postJson("/api/v1/emergency/requests", body)
        val item = if (resp != null && resp.optInt("_http_code", 0) in 200..299) {
            EmergencyHospitalRequestInfo(
                requestCode = resp.getString("request_code"),
                saathiEventId = saathiEventId,
                hospitalId = hospital.id,
                hospitalName = hospital.name,
                status = resp.getString("status"),
                userConsentGiven = true,
                isDemo = isDemo
            )
        } else {
            EmergencyHospitalRequestInfo(
                requestCode = "EMR-${UUID.randomUUID().toString().take(6).uppercase()}",
                saathiEventId = saathiEventId,
                hospitalId = hospital.id,
                hospitalName = hospital.name,
                status = "SENT_TO_HOSPITAL",
                userConsentGiven = true,
                isDemo = isDemo
            )
        }
        _emergencyRequests.value = listOf(item) + _emergencyRequests.value
        return item
    }

    suspend fun refreshEmergencyRequestStatus(requestCode: String, saathiEventId: String) {
        val resp = SaathiApiClient.getJson("/api/v1/emergency/requests?saathi_event_id=$saathiEventId")
        if (resp != null && resp.optInt("_http_code", 0) == 200) {
            val arr = resp.optJSONArray("requests") ?: return
            for (i in 0 until arr.length()) {
                val o = arr.getJSONObject(i)
                if (o.getString("request_code") == requestCode) {
                    val updated = EmergencyHospitalRequestInfo(
                        requestCode = requestCode,
                        saathiEventId = saathiEventId,
                        hospitalId = o.getInt("hospital_id"),
                        hospitalName = o.getString("hospital_name"),
                        status = o.getString("status"),
                        userConsentGiven = o.getBoolean("user_consent_given"),
                        acknowledgedBy = if (o.isNull("acknowledged_by")) null else o.getString("acknowledged_by"),
                        hospitalNotes = if (o.isNull("hospital_notes")) null else o.getString("hospital_notes"),
                        isDemo = o.optBoolean("is_demo", true)
                    )
                    _emergencyRequests.value = _emergencyRequests.value.map {
                        if (it.requestCode == requestCode) updated else it
                    }
                }
            }
        }
    }
}
