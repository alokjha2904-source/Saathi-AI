package com.saathi.app.ui.screens.healthcare

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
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
import com.saathi.app.data.model.CrowdForecastInfo
import com.saathi.app.data.model.QueueTokenInfo
import com.saathi.app.data.repository.HealthcareRepository
import com.saathi.app.ui.theme.ErrorSOS
import com.saathi.app.ui.theme.PrimaryTeal
import com.saathi.app.ui.theme.SafeGreen
import com.saathi.app.ui.theme.SecondaryAmber
import com.saathi.app.util.SaathiStrings
import kotlinx.coroutines.launch

@Composable
fun SmartHospitalScreen(navController: NavController) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val preferencesManager = remember { PreferencesManager(context) }
    val language by preferencesManager.language.collectAsState(initial = "English")
    val userPhone by preferencesManager.userPhone.collectAsState(initial = "")
    val isHi = SaathiStrings.isHindi(language)

    val myTokens by HealthcareRepository.myTokens.collectAsState()
    var liveQueue by remember { mutableStateOf<List<QueueTokenInfo>>(emptyList()) }
    var forecast by remember { mutableStateOf<CrowdForecastInfo?>(null) }
    var isRefreshing by remember { mutableStateOf(false) }

    fun refreshAll() {
        scope.launch {
            isRefreshing = true
            HealthcareRepository.syncMyAppointmentsFromBackend(userPhone.ifBlank { "+919876543210" })
            liveQueue = HealthcareRepository.fetchLiveQueue(hospitalId = 1)
            forecast = HealthcareRepository.fetchCrowdForecast(hospitalId = 1)
            isRefreshing = false
        }
    }

    LaunchedEffect(Unit) {
        refreshAll()
    }

    val activePersonalToken = myTokens.firstOrNull { it.status != "CANCELLED" && it.status != "COMPLETED" }
        ?: liveQueue.firstOrNull()

    LazyColumn(
        modifier = Modifier
            .fillMaxSize()
            .background(MaterialTheme.colorScheme.background)
            .padding(horizontal = 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
        contentPadding = PaddingValues(top = 12.dp, bottom = 90.dp)
    ) {
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text(
                        text = SaathiStrings.smartHospitalTitle(isHi),
                        fontSize = 22.sp,
                        fontWeight = FontWeight.Black,
                        color = PrimaryTeal
                    )
                    Text(
                        text = "Live Token Tracking & AI Crowd Intelligence",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                IconButton(onClick = { refreshAll() }) {
                    Icon(Icons.Default.Refresh, contentDescription = "Refresh Queue")
                }
            }
        }

        if (isRefreshing) {
            item {
                LinearProgressIndicator(modifier = Modifier.fillMaxWidth(), color = PrimaryTeal)
            }
        }

        // Digital Token Card
        if (activePersonalToken != null) {
            item {
                DigitalTokenCard(
                    token = activePersonalToken,
                    onCheckIn = {
                        scope.launch {
                            HealthcareRepository.updateTokenStatus(activePersonalToken.id, "CHECKED_IN")
                            refreshAll()
                        }
                    },
                    onCancel = {
                        scope.launch {
                            HealthcareRepository.updateTokenStatus(activePersonalToken.id, "CANCELLED")
                            refreshAll()
                        }
                    }
                )
            }
        } else {
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(18.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Text("No Active Queue Token", fontWeight = FontWeight.Bold)
                        Spacer(Modifier.height(6.dp))
                        Button(onClick = { navController.navigate(Screen.Healthcare.route) }) {
                            Text(SaathiStrings.bookAppointment(isHi))
                        }
                    }
                }
            }
        }

        // AI Crowd Prediction Summary
        if (forecast != null) {
            val fc = forecast!!
            item {
                Card(
                    shape = RoundedCornerShape(16.dp),
                    colors = CardDefaults.cardColors(containerColor = PrimaryTeal.copy(alpha = 0.08f)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(14.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Default.Analytics, contentDescription = null, tint = PrimaryTeal)
                                Spacer(Modifier.width(6.dp))
                                Text("AI Crowd Forecast", fontWeight = FontWeight.Bold, fontSize = 15.sp, color = PrimaryTeal)
                            }
                            if (fc.isDemoPrediction) {
                                Text("DEMO ML", fontSize = 10.sp, fontWeight = FontWeight.Black, color = Color(0xFF8A5300))
                            }
                        }
                        Text(
                            text = "${fc.hospitalName} • Model: ${fc.modelName}",
                            fontSize = 11.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            ForecastMetric("Next 1h Load", "${fc.next1hTotalPatients.toInt()} pts")
                            ForecastMetric("Next 3h Load", "${fc.next3hTotalPatients.toInt()} pts")
                            ForecastMetric("Peak Hours", fc.peakHours.take(2).joinToString(", "))
                        }
                        fc.departments.take(3).forEach { dept ->
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween
                            ) {
                                Text(dept.departmentName, fontSize = 12.sp)
                                Text(
                                    "${dept.crowdLevel} (~${dept.estimatedWaitMinutes}m)",
                                    fontSize = 12.sp,
                                    fontWeight = FontWeight.Bold,
                                    color = when (dept.crowdLevel) {
                                        "LOW" -> SafeGreen
                                        "MODERATE" -> Color(0xFFE65100)
                                        else -> ErrorSOS
                                    }
                                )
                            }
                        }
                    }
                }
            }
        }

        item {
            Text(
                text = "Live Department Queue (${liveQueue.size})",
                fontWeight = FontWeight.Bold,
                fontSize = 16.sp
            )
        }

        items(liveQueue) { tok ->
            Card(
                shape = RoundedCornerShape(12.dp),
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Text(tok.tokenNumber, fontWeight = FontWeight.Black, color = PrimaryTeal, fontSize = 15.sp)
                            Spacer(Modifier.width(8.dp))
                            Text(tok.patientDisplayName, fontWeight = FontWeight.SemiBold, fontSize = 13.sp)
                            if (tok.isWalkIn) {
                                Spacer(Modifier.width(6.dp))
                                Text("WALK-IN", fontSize = 9.sp, fontWeight = FontWeight.Bold, color = SecondaryAmber)
                            }
                        }
                        Text("${tok.departmentName} • ${tok.doctorName}", fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                    Column(horizontalAlignment = Alignment.End) {
                        StatusBadge(tok.status)
                        Text(
                            if (tok.status == "IN_CONSULTATION") "With Doctor" else "~${tok.estimatedWaitMinutes}m est.",
                            fontSize = 11.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun DigitalTokenCard(
    token: QueueTokenInfo,
    onCheckIn: () -> Unit,
    onCancel: () -> Unit
) {
    Card(
        shape = RoundedCornerShape(18.dp),
        colors = CardDefaults.cardColors(containerColor = PrimaryTeal),
        modifier = Modifier.fillMaxWidth()
    ) {
        Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column {
                    Text("DIGITAL QUEUE TOKEN", fontSize = 11.sp, color = Color.White.copy(alpha = 0.8f), letterSpacing = 1.sp)
                    Text(token.tokenNumber, fontSize = 32.sp, fontWeight = FontWeight.Black, color = Color.White)
                }
                Surface(shape = RoundedCornerShape(20.dp), color = Color.White) {
                    Text(
                        text = token.status.replace("_", " "),
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 5.dp),
                        fontSize = 11.sp,
                        fontWeight = FontWeight.Bold,
                        color = PrimaryTeal
                    )
                }
            }

            Text("${token.hospitalName} • ${token.departmentName}", color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold)
            Text("Doctor: ${token.doctorName} • Slot: ${token.slotTime}", color = Color.White.copy(alpha = 0.9f), fontSize = 12.sp)

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween
            ) {
                Column {
                    Text("Queue Position", fontSize = 11.sp, color = Color.White.copy(alpha = 0.75f))
                    Text("#${token.queuePosition} (${token.patientsAhead} ahead)", color = Color.White, fontWeight = FontWeight.Bold)
                }
                Column(horizontalAlignment = Alignment.End) {
                    Text("Estimated Wait (Not Guaranteed)", fontSize = 11.sp, color = Color.White.copy(alpha = 0.75f))
                    Text("~${token.estimatedWaitMinutes} mins", color = SecondaryAmber, fontWeight = FontWeight.Black, fontSize = 16.sp)
                }
            }

            if (token.status == "BOOKED") {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    Button(
                        onClick = onCheckIn,
                        colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = PrimaryTeal),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Check In Now", fontWeight = FontWeight.Bold, fontSize = 12.sp)
                    }
                    OutlinedButton(
                        onClick = onCancel,
                        colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                        modifier = Modifier.weight(1f)
                    ) {
                        Text("Cancel", fontSize = 12.sp)
                    }
                }
            }
        }
    }
}

@Composable
private fun ForecastMetric(label: String, value: String) {
    Column {
        Text(label, fontSize = 11.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
        Text(value, fontSize = 14.sp, fontWeight = FontWeight.Bold)
    }
}

@Composable
private fun StatusBadge(status: String) {
    val bg = when (status) {
        "IN_CONSULTATION" -> SafeGreen.copy(alpha = 0.16f)
        "WAITING", "CHECKED_IN" -> SecondaryAmber.copy(alpha = 0.22f)
        "CANCELLED" -> ErrorSOS.copy(alpha = 0.16f)
        else -> PrimaryTeal.copy(alpha = 0.14f)
    }
    val fg = when (status) {
        "IN_CONSULTATION" -> SafeGreen
        "WAITING", "CHECKED_IN" -> Color(0xFF8A5300)
        "CANCELLED" -> ErrorSOS
        else -> PrimaryTeal
    }
    Surface(shape = RoundedCornerShape(8.dp), color = bg) {
        Text(
            text = status.replace("_", " "),
            modifier = Modifier.padding(horizontal = 8.dp, vertical = 3.dp),
            fontSize = 10.sp,
            fontWeight = FontWeight.Bold,
            color = fg
        )
    }
}
