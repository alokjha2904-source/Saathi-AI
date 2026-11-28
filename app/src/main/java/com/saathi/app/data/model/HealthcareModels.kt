package com.saathi.app.data.model

data class DepartmentInfo(
    val id: Int,
    val name: String,
    val code: String,
    val floor: String,
    val avgConsultMinutes: Int
)

data class HospitalInfo(
    val id: Int,
    val name: String,
    val address: String,
    val city: String,
    val latitude: Double,
    val longitude: Double,
    val distanceKm: Double?,
    val phone: String,
    val services: List<String>,
    val operatingHoursLabel: String,
    val departments: List<DepartmentInfo>,
    val availableDoctorsCount: Int,
    val currentWaitingPatients: Int,
    val estimatedWaitMinutes: Int,
    val isDemo: Boolean = true
)

data class DoctorInfo(
    val id: Int,
    val hospitalId: Int,
    val departmentId: Int,
    val departmentName: String,
    val departmentCode: String,
    val name: String,
    val specialization: String,
    val qualification: String,
    val consultationTimings: String,
    val isAvailable: Boolean,
    val isDemo: Boolean = true
)

data class SmartSlotInfo(
    val slotTime: String,
    val isAvailable: Boolean,
    val crowdLevel: String, // LOW, MODERATE, HIGH
    val predictedWaitMinutes: Int,
    val predictedPatients: Double,
    val isRecommended: Boolean,
    val isDemoPrediction: Boolean = true
)

data class QueueTokenInfo(
    val id: Int,
    val tokenNumber: String,
    val appointmentCode: String?,
    val slotTime: String,
    val hospitalId: Int,
    val hospitalName: String,
    val departmentId: Int,
    val departmentName: String,
    val doctorName: String,
    val patientDisplayName: String,
    val queueDate: String,
    val queuePosition: Int,
    val patientsAhead: Int,
    val status: String, // BOOKED, CHECKED_IN, WAITING, IN_CONSULTATION, COMPLETED, CANCELLED
    val estimatedWaitMinutes: Int,
    val isWalkIn: Boolean = false,
    val isDemo: Boolean = true
)

data class HospitalComparisonInfo(
    val hospitalId: Int,
    val hospitalName: String,
    val distanceKm: Double?,
    val departmentName: String,
    val availableDoctors: Int,
    val estimatedWaitMinutes: Int,
    val crowdLevel: String,
    val recommendedForLowWait: Boolean
)

data class DeptForecastInfo(
    val departmentCode: String,
    val departmentName: String,
    val next1hPatients: Double,
    val next3hPatients: Double,
    val estimatedWaitMinutes: Int,
    val crowdLevel: String
)

data class CrowdForecastInfo(
    val hospitalId: Int,
    val hospitalName: String,
    val modelName: String,
    val isDemoPrediction: Boolean,
    val next1hTotalPatients: Double,
    val next3hTotalPatients: Double,
    val peakHours: List<String>,
    val departments: List<DeptForecastInfo>
)

data class EmergencyHospitalRequestInfo(
    val requestCode: String,
    val saathiEventId: String,
    val hospitalId: Int,
    val hospitalName: String,
    val status: String, // EMERGENCY_REQUEST_CREATED, SENT_TO_HOSPITAL, ACKNOWLEDGED, ASSISTANCE_COORDINATED, CLOSED
    val userConsentGiven: Boolean,
    val acknowledgedBy: String? = null,
    val hospitalNotes: String? = null,
    val isDemo: Boolean = true
)
