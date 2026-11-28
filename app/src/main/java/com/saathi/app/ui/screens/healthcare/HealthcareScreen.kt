package com.saathi.app.ui.screens.healthcare

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Geocoder
import android.net.Uri
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import com.saathi.app.util.LocationHelper
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.CompareArrows
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import com.saathi.app.Screen
import com.saathi.app.data.local.PreferencesManager
import com.saathi.app.data.model.*
import com.saathi.app.data.remote.SaathiApiClient
import com.saathi.app.data.repository.HealthcareRepository
import com.saathi.app.ui.theme.ErrorSOS
import com.saathi.app.ui.theme.PrimaryTeal
import com.saathi.app.ui.theme.SafeGreen
import com.saathi.app.ui.theme.SecondaryAmber
import com.saathi.app.util.SaathiStrings
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun HealthcareScreen(navController: NavController) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val preferencesManager = remember { PreferencesManager(context) }
    val language by preferencesManager.language.collectAsState(initial = "English")
    val userName by preferencesManager.userName.collectAsState(initial = "")
    val userPhone by preferencesManager.userPhone.collectAsState(initial = "")
    val isHi = SaathiStrings.isHindi(language)
    val isBackendConnected by HealthcareRepository.isBackendConnected.collectAsState()

    var searchQuery by remember { mutableStateOf("") }
    var selectedDeptFilter by remember { mutableStateOf("All") }
    val deptFilters = listOf("All", "General Medicine", "Emergency & Trauma", "Cardiology", "Pediatrics", "Orthopedics")

    var selectedCity by remember { mutableStateOf("All Cities") }
    var customCityInput by remember { mutableStateOf("") }
    var showCityDialog by remember { mutableStateOf(false) }
    var userLat by remember { mutableStateOf<Double?>(null) }
    var userLng by remember { mutableStateOf<Double?>(null) }
    var gpsCityLabel by remember { mutableStateOf<String?>(null) }
    var isFetchingGps by remember { mutableStateOf(false) }

    fun fetchCurrentGpsLocation() {
        isFetchingGps = true
        scope.launch {
            val loc = LocationHelper.getFreshLocation(context, timeoutMs = 4000L)
            if (loc != null) {
                userLat = loc.latitude
                userLng = loc.longitude
                selectedCity = "Near Me (GPS)"
                // Try reverse geocoding city name for display
                withContext(Dispatchers.IO) {
                    try {
                        @Suppress("DEPRECATION")
                        val addresses = Geocoder(context, Locale.getDefault()).getFromLocation(loc.latitude, loc.longitude, 1)
                        val locality = addresses?.firstOrNull()?.locality ?: addresses?.firstOrNull()?.subAdminArea
                        withContext(Dispatchers.Main) {
                            gpsCityLabel = locality ?: "${"%.3f".format(loc.latitude)}, ${"%.3f".format(loc.longitude)}"
                        }
                    } catch (_: Exception) {
                        withContext(Dispatchers.Main) {
                            gpsCityLabel = "${"%.3f".format(loc.latitude)}, ${"%.3f".format(loc.longitude)}"
                        }
                    }
                }
            }
            isFetchingGps = false
        }
    }

    val locationPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { perms ->
        val granted = perms[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
            perms[Manifest.permission.ACCESS_COARSE_LOCATION] == true
        if (granted) {
            fetchCurrentGpsLocation()
        }
    }

    var hospitals by remember { mutableStateOf<List<HospitalInfo>>(emptyList()) }
    var isLoading by remember { mutableStateOf(true) }

    // Booking flow state
    var selectedHospital by remember { mutableStateOf<HospitalInfo?>(null) }
    var selectedDepartment by remember { mutableStateOf<DepartmentInfo?>(null) }
    var doctors by remember { mutableStateOf<List<DoctorInfo>>(emptyList()) }
    var selectedDoctor by remember { mutableStateOf<DoctorInfo?>(null) }
    var smartSlots by remember { mutableStateOf<List<SmartSlotInfo>>(emptyList()) }
    var selectedSlot by remember { mutableStateOf<SmartSlotInfo?>(null) }
    var selectedDate by remember { mutableStateOf(SimpleDateFormat("yyyy-MM-dd", Locale.US).format(Date())) }
    var bookingFeedback by remember { mutableStateOf<String?>(null) }
    var bookedToken by remember { mutableStateOf<QueueTokenInfo?>(null) }

    // Load Balancing Comparison Dialog
    var showCompareDialog by remember { mutableStateOf(false) }
    var comparisons by remember { mutableStateOf<List<HospitalComparisonInfo>>(emptyList()) }

    // Backend Server URL Dialog (for syncing real phone with Doctor/Hospital Website)
    var showServerDialog by remember { mutableStateOf(false) }
    var serverUrlInput by remember { mutableStateOf(SaathiApiClient.baseUrl) }

    LaunchedEffect(searchQuery, selectedDeptFilter, selectedCity, userLat, userLng, gpsCityLabel) {
        isLoading = true
        hospitals = HealthcareRepository.fetchHospitals(
            query = searchQuery,
            department = selectedDeptFilter,
            city = selectedCity,
            lat = userLat,
            lng = userLng,
            gpsCityLabel = gpsCityLabel
        )
        isLoading = false
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(horizontal = 16.dp)
    ) {
        Spacer(modifier = Modifier.height(12.dp))

        // Header
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = SaathiStrings.healthcareHubTitle(isHi),
                    fontSize = 22.sp,
                    fontWeight = FontWeight.Black,
                    color = PrimaryTeal
                )
                Text(
                    text = if (isBackendConnected) "Live API Connected • Demo Dataset" else "Offline Demo Mode • Sample Hospital Data",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
            Row(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(onClick = { showServerDialog = true }) {
                    Icon(
                        Icons.Default.CloudSync,
                        contentDescription = "Server Sync URL",
                        tint = if (isBackendConnected) SafeGreen else PrimaryTeal
                    )
                }
                FilledTonalButton(
                    onClick = {
                        scope.launch {
                            val dept = if (selectedDeptFilter == "All") "General Medicine" else selectedDeptFilter
                            comparisons = HealthcareRepository.compareHospitals(dept, hospitals)
                            showCompareDialog = true
                        }
                    }
                ) {
                    Icon(Icons.AutoMirrored.Filled.CompareArrows, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(if (isHi) "तुलना करें" else "Compare", fontSize = 12.sp)
                }
            }
        }

        Spacer(modifier = Modifier.height(10.dp))

        // City / Location Selector Bar
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(8.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Surface(
                onClick = { showCityDialog = true },
                shape = RoundedCornerShape(12.dp),
                color = PrimaryTeal.copy(alpha = 0.10f),
                border = androidx.compose.foundation.BorderStroke(1.dp, PrimaryTeal.copy(alpha = 0.35f)),
                modifier = Modifier.weight(1f)
            ) {
                Row(
                    modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Icon(
                        Icons.Default.LocationCity,
                        contentDescription = null,
                        tint = PrimaryTeal,
                        modifier = Modifier.size(18.dp)
                    )
                    Spacer(Modifier.width(8.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (isHi) "शहर / स्थान चुनें" else "City / Location",
                            fontSize = 10.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = if (selectedCity == "Near Me (GPS)" && gpsCityLabel != null) {
                                "Near Me ($gpsCityLabel)"
                            } else {
                                selectedCity
                            },
                            fontSize = 13.sp,
                            fontWeight = FontWeight.Bold,
                            color = PrimaryTeal,
                            maxLines = 1
                        )
                    }
                    Icon(
                        Icons.Default.KeyboardArrowDown,
                        contentDescription = null,
                        tint = PrimaryTeal,
                        modifier = Modifier.size(18.dp)
                    )
                }
            }

            FilledTonalIconButton(
                onClick = {
                    val hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    val hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                    if (hasFine || hasCoarse) {
                        fetchCurrentGpsLocation()
                    } else {
                        locationPermissionLauncher.launch(
                            arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
                        )
                    }
                },
                modifier = Modifier.size(46.dp)
            ) {
                if (isFetchingGps) {
                    CircularProgressIndicator(modifier = Modifier.size(18.dp), strokeWidth = 2.dp, color = PrimaryTeal)
                } else {
                    Icon(
                        Icons.Default.MyLocation,
                        contentDescription = if (isHi) "मेरा GPS स्थान" else "Use GPS Location",
                        tint = PrimaryTeal
                    )
                }
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        // Search
        OutlinedTextField(
            value = searchQuery,
            onValueChange = { searchQuery = it },
            modifier = Modifier.fillMaxWidth(),
            placeholder = { Text(if (isHi) "अस्पताल या स्थान खोजें..." else "Search hospitals by name or area...") },
            leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
            singleLine = true,
            shape = RoundedCornerShape(14.dp)
        )

        // Department Filter Chips
        LazyRow(
            modifier = Modifier.padding(vertical = 8.dp),
            horizontalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            items(deptFilters) { dept ->
                FilterChip(
                    selected = selectedDeptFilter == dept,
                    onClick = { selectedDeptFilter = dept },
                    label = { Text(dept, fontSize = 12.sp) }
                )
            }
        }

        // Urgent Care Disclaimer Banner
        Surface(
            color = SecondaryAmber.copy(alpha = 0.16f),
            shape = RoundedCornerShape(10.dp),
            modifier = Modifier.fillMaxWidth()
        ) {
            Row(
                modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Icon(Icons.Default.Info, contentDescription = null, tint = Color(0xFF8A5300), modifier = Modifier.size(16.dp))
                Spacer(Modifier.width(8.dp))
                Text(
                    text = "AI wait-time estimates help optimize OPD visits. Never delay urgent medical care—use SOS or call 112 in emergencies.",
                    fontSize = 11.sp,
                    color = Color(0xFF6D4200)
                )
            }
        }

        Spacer(modifier = Modifier.height(8.dp))

        if (isLoading) {
            Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                CircularProgressIndicator(color = PrimaryTeal)
            }
        } else if (hospitals.isEmpty()) {
            Box(modifier = Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Icon(Icons.Default.LocationOff, contentDescription = null, modifier = Modifier.size(44.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                    Spacer(Modifier.height(10.dp))
                    Text(
                        text = if (isHi) "\"$selectedCity\" में कोई अस्पताल नहीं मिला" else "No hospitals found in \"$selectedCity\"",
                        fontWeight = FontWeight.Bold,
                        fontSize = 15.sp
                    )
                    Spacer(Modifier.height(6.dp))
                    TextButton(onClick = {
                        selectedCity = "All Cities"
                        searchQuery = ""
                        selectedDeptFilter = "All"
                    }) {
                        Text(if (isHi) "सभी शहर दिखाएँ" else "Show All Cities")
                    }
                }
            }
        } else {
            LazyColumn(
                verticalArrangement = Arrangement.spacedBy(12.dp),
                contentPadding = PaddingValues(bottom = 90.dp)
            ) {
                items(hospitals) { hospital ->
                    HospitalCard(
                        hospital = hospital,
                        isHi = isHi,
                        onNavigateMaps = {
                            val uri = Uri.parse("geo:${hospital.latitude},${hospital.longitude}?q=${hospital.latitude},${hospital.longitude}(${Uri.encode(hospital.name)})")
                            context.startActivity(Intent(Intent.ACTION_VIEW, uri))
                        },
                        onBookClick = {
                            selectedHospital = hospital
                            val firstDept = hospital.departments.firstOrNull()
                            selectedDepartment = firstDept
                            selectedDoctor = null
                            selectedSlot = null
                            bookingFeedback = null
                            scope.launch {
                                doctors = HealthcareRepository.fetchDoctors(hospital.id, firstDept?.id)
                            }
                        }
                    )
                }
            }
        }
    }

    // Appointment Booking & Smart Wait-Time Optimization Modal
    if (selectedHospital != null) {
        val hosp = selectedHospital!!
        AlertDialog(
            onDismissRequest = { selectedHospital = null },
            title = {
                Column {
                    Text(hosp.name, fontWeight = FontWeight.Bold, fontSize = 17.sp)
                    Text("📍 ${hosp.city} • ${hosp.address}", fontSize = 11.sp, color = PrimaryTeal, fontWeight = FontWeight.Medium)
                    Text("Demo Appointment & Smart Slot Optimizer", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 430.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Text("1. Select Department", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    LazyRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        items(hosp.departments) { dept ->
                            FilterChip(
                                selected = selectedDepartment?.id == dept.id,
                                onClick = {
                                    selectedDepartment = dept
                                    selectedDoctor = null
                                    selectedSlot = null
                                    scope.launch {
                                        doctors = HealthcareRepository.fetchDoctors(hosp.id, dept.id)
                                    }
                                },
                                label = { Text(dept.name, fontSize = 11.sp) }
                            )
                        }
                    }

                    Text("2. Select Available Doctor", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                    doctors.forEach { doc ->
                        val isDocSelected = selectedDoctor?.id == doc.id
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    selectedDoctor = doc
                                    selectedSlot = null
                                    scope.launch {
                                        smartSlots = HealthcareRepository.fetchSmartSlots(doc.id, selectedDate)
                                    }
                                }
                                .border(
                                    width = if (isDocSelected) 2.dp else 1.dp,
                                    color = if (isDocSelected) PrimaryTeal else MaterialTheme.colorScheme.outlineVariant,
                                    shape = RoundedCornerShape(10.dp)
                                ),
                            shape = RoundedCornerShape(10.dp)
                        ) {
                            Column(modifier = Modifier.padding(10.dp)) {
                                Text(doc.name, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                Text("${doc.specialization} • ${doc.qualification}", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Text("Timings: ${doc.consultationTimings}", fontSize = 11.sp, color = PrimaryTeal)
                            }
                        }
                    }

                    if (selectedDoctor != null) {
                        Text("3. Smart Wait-Time Slot Optimization ($selectedDate)", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                        smartSlots.forEach { slot ->
                            val crowdColor = when (slot.crowdLevel) {
                                "LOW" -> SafeGreen
                                "MODERATE" -> Color(0xFFE65100)
                                else -> ErrorSOS
                            }
                            val isSelected = selectedSlot?.slotTime == slot.slotTime
                            Surface(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .clickable(enabled = slot.isAvailable) { selectedSlot = slot }
                                    .border(
                                        width = if (isSelected) 2.dp else 1.dp,
                                        color = if (isSelected) PrimaryTeal else MaterialTheme.colorScheme.outlineVariant,
                                        shape = RoundedCornerShape(10.dp)
                                    ),
                                shape = RoundedCornerShape(10.dp),
                                color = if (!slot.isAvailable) MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)
                                else if (slot.isRecommended) SafeGreen.copy(alpha = 0.08f)
                                else MaterialTheme.colorScheme.surface
                            ) {
                                Row(
                                    modifier = Modifier.padding(10.dp),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column {
                                        Row(verticalAlignment = Alignment.CenterVertically) {
                                            Text(slot.slotTime, fontWeight = FontWeight.Bold, fontSize = 13.sp)
                                            if (slot.isRecommended) {
                                                Spacer(Modifier.width(6.dp))
                                                Text(
                                                    "AI RECOMMENDED",
                                                    fontSize = 9.sp,
                                                    fontWeight = FontWeight.Black,
                                                    color = SafeGreen
                                                )
                                            }
                                        }
                                        Text(
                                            if (slot.isAvailable) "Est. wait ~${slot.predictedWaitMinutes} min" else "Already Booked",
                                            fontSize = 11.sp,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Text(
                                        text = "${slot.crowdLevel} CROWD",
                                        fontSize = 11.sp,
                                        fontWeight = FontWeight.Bold,
                                        color = crowdColor
                                    )
                                }
                            }
                        }
                    }

                    if (bookingFeedback != null) {
                        Text(bookingFeedback!!, color = ErrorSOS, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = selectedDoctor != null && selectedSlot != null && selectedDepartment != null,
                    onClick = {
                        scope.launch {
                            val res = HealthcareRepository.bookAppointment(
                                patientName = userName.ifBlank { "Priya Sharma" },
                                patientPhone = userPhone.ifBlank { "+919876543210" },
                                hospital = hosp,
                                department = selectedDepartment!!,
                                doctor = selectedDoctor!!,
                                appointmentDate = selectedDate,
                                slotTime = selectedSlot!!.slotTime
                            )
                            res.onSuccess { tok ->
                                bookedToken = tok
                                selectedHospital = null
                            }.onFailure { err ->
                                bookingFeedback = err.message ?: "Unable to book slot"
                            }
                        }
                    }
                ) {
                    Text(SaathiStrings.bookAppointment(isHi))
                }
            },
            dismissButton = {
                TextButton(onClick = { selectedHospital = null }) {
                    Text(SaathiStrings.cancel(isHi))
                }
            }
        )
    }

    // Confirmation + Digital Token Generated Dialog
    if (bookedToken != null) {
        val tok = bookedToken!!
        AlertDialog(
            onDismissRequest = { bookedToken = null },
            title = { Text("Appointment Confirmed!", fontWeight = FontWeight.Bold, color = SafeGreen) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text("Appointment ID: ${tok.appointmentCode}", fontWeight = FontWeight.Bold)
                    Text("Digital Token: ${tok.tokenNumber}", fontSize = 20.sp, fontWeight = FontWeight.Black, color = PrimaryTeal)
                    Text("Hospital: ${tok.hospitalName}")
                    Text("Department: ${tok.departmentName}")
                    Text("Doctor: ${tok.doctorName}")
                    Text("Queue Position: #${tok.queuePosition} (${tok.patientsAhead} ahead)")
                    Text("Estimated Wait: ~${tok.estimatedWaitMinutes} mins (Estimated, not guaranteed)", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
            },
            confirmButton = {
                Button(onClick = {
                    bookedToken = null
                    navController.navigate(Screen.SmartHospital.route)
                }) {
                    Text("View Live Queue")
                }
            },
            dismissButton = {
                TextButton(onClick = { bookedToken = null }) {
                    Text("Close")
                }
            }
        )
    }

    // Hospital Load Balancing Comparison Dialog
    if (showCompareDialog) {
        AlertDialog(
            onDismissRequest = { showCompareDialog = false },
            title = { Text("Hospital Load Balancing Comparison", fontWeight = FontWeight.Bold, fontSize = 16.sp) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Comparing distance, available doctors & predicted wait times:", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    comparisons.forEach { c ->
                        Card(
                            shape = RoundedCornerShape(10.dp),
                            colors = CardDefaults.cardColors(
                                containerColor = if (c.recommendedForLowWait) SafeGreen.copy(alpha = 0.1f) else MaterialTheme.colorScheme.surfaceVariant
                            )
                        ) {
                            Column(modifier = Modifier.fillMaxWidth().padding(10.dp)) {
                                Row(horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                                    Text(c.hospitalName, fontWeight = FontWeight.Bold, fontSize = 13.sp, modifier = Modifier.weight(1f))
                                    if (c.recommendedForLowWait) {
                                        Text("LOWEST LOAD", fontSize = 10.sp, fontWeight = FontWeight.Black, color = SafeGreen)
                                    }
                                }
                                Text(
                                    "${c.distanceKm ?: "-"} km • ${c.availableDoctors} doctors • Est. wait ~${c.estimatedWaitMinutes}m (${c.crowdLevel})",
                                    fontSize = 11.sp
                                )
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showCompareDialog = false }) { Text("Done") }
            }
        )
    }

    // City & Location Picker Dialog
    if (showCityDialog) {
        AlertDialog(
            onDismissRequest = { showCityDialog = false },
            title = {
                Text(
                    if (isHi) "शहर या स्थान चुनें" else "Choose City or Location",
                    fontWeight = FontWeight.Bold,
                    fontSize = 17.sp
                )
            },
            text = {
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(max = 380.dp)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = customCityInput,
                        onValueChange = { customCityInput = it },
                        modifier = Modifier.fillMaxWidth(),
                        placeholder = { Text(if (isHi) "कोई शहर या क्षेत्र लिखें..." else "Type any city or area...") },
                        leadingIcon = { Icon(Icons.Default.Search, contentDescription = null) },
                        trailingIcon = {
                            if (customCityInput.isNotBlank()) {
                                TextButton(onClick = {
                                    selectedCity = customCityInput.trim()
                                    customCityInput = ""
                                    showCityDialog = false
                                }) {
                                    Text(if (isHi) "चुनें" else "Apply", fontWeight = FontWeight.Bold)
                                }
                            }
                        },
                        singleLine = true,
                        shape = RoundedCornerShape(12.dp)
                    )

                    HorizontalDivider(modifier = Modifier.padding(vertical = 4.dp))

                    HealthcareRepository.availableCities.forEach { cityOption ->
                        val isSelected = selectedCity == cityOption
                        val isGpsOption = cityOption == "Near Me (GPS)"
                        Card(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable {
                                    if (isGpsOption) {
                                        val hasFine = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
                                        val hasCoarse = ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_COARSE_LOCATION) == PackageManager.PERMISSION_GRANTED
                                        if (hasFine || hasCoarse) {
                                            fetchCurrentGpsLocation()
                                        } else {
                                            locationPermissionLauncher.launch(
                                                arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION)
                                            )
                                        }
                                    } else {
                                        selectedCity = cityOption
                                    }
                                    showCityDialog = false
                                },
                            colors = CardDefaults.cardColors(
                                containerColor = if (isSelected) PrimaryTeal.copy(alpha = 0.14f) else MaterialTheme.colorScheme.surfaceVariant
                            )
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth().padding(horizontal = 12.dp, vertical = 10.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        imageVector = if (isGpsOption) Icons.Default.MyLocation else Icons.Default.LocationOn,
                                        contentDescription = null,
                                        tint = if (isSelected || isGpsOption) PrimaryTeal else MaterialTheme.colorScheme.onSurfaceVariant,
                                        modifier = Modifier.size(18.dp)
                                    )
                                    Spacer(Modifier.width(10.dp))
                                    Text(
                                        text = if (isGpsOption && gpsCityLabel != null) "Near Me ($gpsCityLabel)" else cityOption,
                                        fontWeight = if (isSelected) FontWeight.Bold else FontWeight.Medium,
                                        fontSize = 14.sp
                                    )
                                }
                                if (isSelected) {
                                    Icon(Icons.Default.CheckCircle, contentDescription = null, tint = PrimaryTeal, modifier = Modifier.size(18.dp))
                                }
                            }
                        }
                    }
                }
            },
            confirmButton = {
                TextButton(onClick = { showCityDialog = false }) {
                    Text(if (isHi) "बंद करें" else "Close")
                }
            }
        )
    }

    // Backend Server Sync Dialog
    if (showServerDialog) {
        AlertDialog(
            onDismissRequest = { showServerDialog = false },
            title = { Text("Hospital Portal Live Sync URL", fontWeight = FontWeight.Bold, fontSize = 16.sp) },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        text = "Enter your FastAPI backend URL so appointments booked here appear live on the Doctor & Hospital Website.",
                        fontSize = 12.sp,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Text(
                        text = "• Emulator: http://10.0.2.2:8000\n• Real Phone (same Wi-Fi): http://<YOUR-PC-IP>:8000",
                        fontSize = 11.sp,
                        color = PrimaryTeal
                    )
                    OutlinedTextField(
                        value = serverUrlInput,
                        onValueChange = { serverUrlInput = it },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth(),
                        label = { Text("Backend URL") },
                        shape = RoundedCornerShape(10.dp)
                    )
                }
            },
            confirmButton = {
                Button(onClick = {
                    val cleaned = serverUrlInput.trim().ifBlank { "http://10.0.2.2:8000" }
                    SaathiApiClient.baseUrl = cleaned
                    showServerDialog = false
                    scope.launch {
                        isLoading = true
                        hospitals = HealthcareRepository.fetchHospitals(
                            query = searchQuery,
                            department = selectedDeptFilter,
                            city = selectedCity,
                            lat = userLat,
                            lng = userLng,
                            gpsCityLabel = gpsCityLabel
                        )
                        isLoading = false
                    }
                }) {
                    Text("Connect & Sync")
                }
            },
            dismissButton = {
                TextButton(onClick = { showServerDialog = false }) { Text("Cancel") }
            }
        )
    }
}

@Composable
private fun HospitalCard(
    hospital: HospitalInfo,
    isHi: Boolean,
    onNavigateMaps: () -> Unit,
    onBookClick: () -> Unit
) {
    Card(
        shape = RoundedCornerShape(16.dp),
        elevation = CardDefaults.cardElevation(defaultElevation = 2.dp),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(14.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.Top
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(hospital.name, fontWeight = FontWeight.Bold, fontSize = 15.sp)
                    Text("📍 ${hospital.city} • ${hospital.address}", fontSize = 12.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                }
                if (hospital.distanceKm != null) {
                    AssistChip(
                        onClick = onNavigateMaps,
                        label = { Text("${hospital.distanceKm} km", fontSize = 11.sp, fontWeight = FontWeight.Bold) }
                    )
                }
            }

            Spacer(modifier = Modifier.height(8.dp))

            Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
                Text("⏱ Est. Wait: ~${hospital.estimatedWaitMinutes}m", fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = PrimaryTeal)
                Text("👨‍⚕️ ${hospital.availableDoctorsCount} Doctors", fontSize = 12.sp, color = SafeGreen, fontWeight = FontWeight.SemiBold)
                Text("🕒 ${hospital.operatingHoursLabel}", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }

            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Services: ${hospital.services.take(4).joinToString(" • ")}",
                fontSize = 11.sp,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )

            Spacer(modifier = Modifier.height(10.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                OutlinedButton(
                    onClick = onNavigateMaps,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Icon(Icons.Default.Directions, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(if (isHi) "रास्ता देखें" else "Navigate", fontSize = 12.sp)
                }
                Button(
                    onClick = onBookClick,
                    modifier = Modifier.weight(1f),
                    shape = RoundedCornerShape(10.dp)
                ) {
                    Icon(Icons.Default.EventAvailable, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(4.dp))
                    Text(SaathiStrings.bookAppointment(isHi), fontSize = 12.sp)
                }
            }
        }
    }
}
