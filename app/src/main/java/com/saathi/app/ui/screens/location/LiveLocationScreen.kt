package com.saathi.app.ui.screens.location

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.location.Geocoder
import android.net.Uri
import android.os.Looper
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import androidx.navigation.NavController
import com.google.android.gms.location.*
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.util.*
import java.text.SimpleDateFormat

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun LiveLocationScreen(navController: NavController) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()

    var hasLocationPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestMultiplePermissions()
    ) { permissions ->
        hasLocationPermission = permissions[Manifest.permission.ACCESS_FINE_LOCATION] == true ||
                                permissions[Manifest.permission.ACCESS_COARSE_LOCATION] == true
    }

    var latitude by remember { mutableStateOf<Double?>(null) }
    var longitude by remember { mutableStateOf<Double?>(null) }
    var address by remember { mutableStateOf<String?>(null) }
    var accuracy by remember { mutableStateOf<Float?>(null) }
    var lastUpdate by remember { mutableStateOf<String?>(null) }
    var status by remember { mutableStateOf("Searching") }
    var isSharing by remember { mutableStateOf(false) }
    var updateCount by remember { mutableIntStateOf(0) }
    var speed by remember { mutableStateOf<Float?>(null) }

    val fusedLocationClient = remember { LocationServices.getFusedLocationProviderClient(context) }
    val geocoder = remember { Geocoder(context, Locale.getDefault()) }

    // Hold the active LocationCallback so we can remove it on dispose or toggle off
    var activeCallback by remember { mutableStateOf<LocationCallback?>(null) }

    // Continuous live location tracking with real-time updates
    @SuppressLint("MissingPermission")
    fun startContinuousTracking() {
        if (!hasLocationPermission) return

        // Remove any previous callback first
        activeCallback?.let { fusedLocationClient.removeLocationUpdates(it) }

        status = "Searching"

        val locationRequest = LocationRequest.Builder(Priority.PRIORITY_HIGH_ACCURACY, 3000)
            .setMinUpdateIntervalMillis(1500)
            .setWaitForAccurateLocation(false)
            .build()

        val callback = object : LocationCallback() {
            override fun onLocationResult(result: LocationResult) {
                result.lastLocation?.let { loc ->
                    latitude = loc.latitude
                    longitude = loc.longitude
                    accuracy = loc.accuracy
                    speed = if (loc.hasSpeed()) loc.speed else null
                    lastUpdate = SimpleDateFormat("HH:mm:ss", Locale.getDefault()).format(Date(loc.time))
                    status = "Live"
                    updateCount++

                    // Reverse geocode (every 5th update to avoid overload)
                    if (updateCount % 5 == 1) {
                        scope.launch(Dispatchers.IO) {
                            try {
                                val addresses = geocoder.getFromLocation(loc.latitude, loc.longitude, 1)
                                if (!addresses.isNullOrEmpty()) {
                                    val addr = addresses[0]
                                    val addrText = (0..addr.maxAddressLineIndex).joinToString(", ") { addr.getAddressLine(it) }
                                    withContext(Dispatchers.Main) {
                                        address = addrText
                                    }
                                }
                            } catch (_: Exception) {
                                // Geocoding failed silently
                            }
                        }
                    }

                    // If not in continuous sharing mode, stop after first good fix
                    if (!isSharing) {
                        // Keep tracking - we always stay live now, user can toggle off via back button
                    }
                }
            }
        }

        activeCallback = callback
        fusedLocationClient.requestLocationUpdates(locationRequest, callback, Looper.getMainLooper())
    }

    @SuppressLint("MissingPermission")
    fun stopContinuousTracking() {
        activeCallback?.let {
            fusedLocationClient.removeLocationUpdates(it)
        }
        activeCallback = null
        status = if (latitude != null) "Paused" else "Stopped"
    }

    // Start tracking when permission is granted, stop on dispose
    LaunchedEffect(hasLocationPermission) {
        if (hasLocationPermission) {
            startContinuousTracking()
        }
    }

    // Cleanup: stop tracking when screen is disposed
    DisposableEffect(Unit) {
        onDispose {
            activeCallback?.let {
                try {
                    fusedLocationClient.removeLocationUpdates(it)
                } catch (_: Exception) {}
            }
            activeCallback = null
        }
    }

    Scaffold(
        topBar = {
            TopAppBar(
                title = { Text("Your Location") },
                navigationIcon = {
                    IconButton(onClick = {
                        stopContinuousTracking()
                        navController.navigateUp()
                    }) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                }
            )
        }
    ) { padding ->
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(padding)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            if (!hasLocationPermission) {
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.errorContainer)
                ) {
                    Column(
                        modifier = Modifier.padding(24.dp),
                        horizontalAlignment = Alignment.CenterHorizontally
                    ) {
                        Icon(Icons.Default.LocationOff, contentDescription = null, modifier = Modifier.size(48.dp), tint = MaterialTheme.colorScheme.onErrorContainer)
                        Spacer(modifier = Modifier.height(16.dp))
                        Text("Location permission required", style = MaterialTheme.typography.titleMedium, color = MaterialTheme.colorScheme.onErrorContainer)
                        Spacer(modifier = Modifier.height(16.dp))
                        Button(
                            onClick = {
                                permissionLauncher.launch(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION))
                            }
                        ) {
                            Text("Grant Permission")
                        }
                    }
                }
            } else if (latitude == null) {
                Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        CircularProgressIndicator()
                        Spacer(modifier = Modifier.height(16.dp))
                        Text("Acquiring live location...")
                    }
                }
            } else {
                // Live status indicator
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(
                        containerColor = when (status) {
                            "Live" -> Color(0xFF1B5E20).copy(alpha = 0.15f)
                            "Paused" -> Color(0xFFF57F17).copy(alpha = 0.15f)
                            else -> MaterialTheme.colorScheme.surfaceVariant
                        }
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 10.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Box(
                            modifier = Modifier
                                .size(10.dp)
                                .clip(CircleShape)
                                .background(
                                    when (status) {
                                        "Live" -> Color(0xFF4CAF50)
                                        "Paused" -> Color(0xFFFFA000)
                                        else -> Color.Gray
                                    }
                                )
                        )
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(
                            text = when (status) {
                                "Live" -> "● LIVE TRACKING ACTIVE"
                                "Paused" -> "⏸ TRACKING PAUSED"
                                else -> "○ SEARCHING..."
                            },
                            style = MaterialTheme.typography.labelLarge,
                            fontWeight = FontWeight.Bold,
                            color = when (status) {
                                "Live" -> Color(0xFF4CAF50)
                                "Paused" -> Color(0xFFFFA000)
                                else -> MaterialTheme.colorScheme.onSurfaceVariant
                            }
                        )
                        Spacer(modifier = Modifier.weight(1f))
                        Text(
                            text = "$updateCount updates",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }

                // Main location card
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    elevation = CardDefaults.cardElevation(defaultElevation = 4.dp)
                ) {
                    Column(modifier = Modifier.padding(24.dp)) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Default.LocationOn, contentDescription = null, tint = Color(0xFF4CAF50))
                            Spacer(modifier = Modifier.width(8.dp))
                            Text(status, style = MaterialTheme.typography.titleMedium, color = Color(0xFF4CAF50), fontWeight = FontWeight.Bold)
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        Text(
                            text = "${"%.6f".format(latitude)}, ${"%.6f".format(longitude)}",
                            style = MaterialTheme.typography.headlineSmall,
                            fontWeight = FontWeight.Bold
                        )

                        if (address != null) {
                            Spacer(modifier = Modifier.height(8.dp))
                            Text(address!!, style = MaterialTheme.typography.bodyMedium)
                        }

                        Spacer(modifier = Modifier.height(16.dp))

                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text("Accuracy: ±${accuracy?.toInt() ?: 0}m", style = MaterialTheme.typography.bodySmall)
                            if (speed != null && speed!! > 0.5f) {
                                Text("Speed: ${"%.1f".format(speed!! * 3.6f)} km/h", style = MaterialTheme.typography.bodySmall)
                            }
                            Text("Updated: $lastUpdate", style = MaterialTheme.typography.bodySmall)
                        }
                    }
                }

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceEvenly
                ) {
                    LocationStatusIndicator(Icons.Default.ShareLocation, "GPS", status == "Live")
                    LocationStatusIndicator(Icons.Default.SignalCellularAlt, "Network", status == "Live")
                    LocationStatusIndicator(Icons.Default.BatteryFull, "Battery", true)
                }

                Button(
                    onClick = {
                        val uri = Uri.parse("geo:$latitude,$longitude?q=$latitude,$longitude(My Location)")
                        val intent = Intent(Intent.ACTION_VIEW, uri)
                        intent.setPackage("com.google.android.apps.maps")
                        if (intent.resolveActivity(context.packageManager) != null) {
                            context.startActivity(intent)
                        } else {
                            val webIntent = Intent(Intent.ACTION_VIEW, Uri.parse("https://maps.google.com/?q=$latitude,$longitude"))
                            context.startActivity(webIntent)
                        }
                    },
                    modifier = Modifier.fillMaxWidth().height(56.dp)
                ) {
                    Icon(Icons.Default.Map, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("View on Google Maps")
                }

                Button(
                    onClick = {
                        val mapsLink = "https://maps.google.com/?q=$latitude,$longitude"
                        val intent = Intent(Intent.ACTION_SEND).apply {
                            type = "text/plain"
                            putExtra(Intent.EXTRA_TEXT, "My current live location: $mapsLink\n\nAccuracy: ±${accuracy?.toInt() ?: 0}m\nUpdated: $lastUpdate\n\nShared via SAATHI AI")
                        }
                        context.startActivity(Intent.createChooser(intent, "Share Location"))
                    },
                    modifier = Modifier.fillMaxWidth().height(56.dp)
                ) {
                    Icon(Icons.Default.Share, contentDescription = null)
                    Spacer(modifier = Modifier.width(8.dp))
                    Text("Share Location")
                }

                // Live Tracking Toggle
                Card(
                    modifier = Modifier.fillMaxWidth(),
                    colors = CardDefaults.cardColors(
                        containerColor = if (status == "Live") Color(0xFF4CAF50).copy(alpha = 0.1f) else MaterialTheme.colorScheme.surfaceVariant
                    )
                ) {
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 12.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Icon(
                            if (status == "Live") Icons.Default.MyLocation else Icons.Default.LocationSearching,
                            contentDescription = null,
                            tint = if (status == "Live") Color(0xFF4CAF50) else MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.width(12.dp))
                        Column(modifier = Modifier.weight(1f)) {
                            Text(
                                "Continuous Live Tracking",
                                style = MaterialTheme.typography.titleMedium,
                                fontWeight = FontWeight.SemiBold
                            )
                            Text(
                                if (status == "Live") "Location updates every 3 seconds" else "Tap to resume live tracking",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                        Switch(
                            checked = status == "Live",
                            onCheckedChange = { enabled ->
                                if (enabled) {
                                    isSharing = true
                                    startContinuousTracking()
                                } else {
                                    isSharing = false
                                    stopContinuousTracking()
                                }
                            }
                        )
                    }
                }
            }
        }
    }
}

@Composable
fun LocationStatusIndicator(icon: androidx.compose.ui.graphics.vector.ImageVector, label: String, active: Boolean) {
    Column(horizontalAlignment = Alignment.CenterHorizontally) {
        Box(
            modifier = Modifier
                .size(48.dp)
                .clip(CircleShape)
                .background(if (active) MaterialTheme.colorScheme.primaryContainer else MaterialTheme.colorScheme.surfaceVariant),
            contentAlignment = Alignment.Center
        ) {
            Icon(
                imageVector = icon,
                contentDescription = label,
                tint = if (active) MaterialTheme.colorScheme.onPrimaryContainer else MaterialTheme.colorScheme.onSurfaceVariant
            )
        }
        Spacer(modifier = Modifier.height(4.dp))
        Text(label, style = MaterialTheme.typography.labelSmall)
    }
}
