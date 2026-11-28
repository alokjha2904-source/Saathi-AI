package com.saathi.app

import com.saathi.app.service.EmergencyDispatcher
import com.saathi.app.ui.screens.home.SafetyStatus
import com.saathi.app.util.SaathiStrings
import org.junit.Assert.*
import org.junit.Test

/**
 * Regression test suite to ensure existing SAATHI SOS, bilingual strings,
 * and safety invariants remain intact during SAATHI AI upgrades.
 */
class SOSRegressionTest {

    @Test
    fun testEmergencyDispatchMessageContainsCoordinatesAndEventId() {
        val msg = EmergencyDispatcher.buildEmergencyMessage(
            userName = "Priya",
            userPhone = "+919876543210",
            latitude = 20.3541,
            longitude = 85.8145,
            accuracyMeters = 12f,
            timestamp = 1700000000000L,
            incidentType = "Medical Emergency",
            eventId = "SOS-101"
        )

        assertTrue(msg.contains("SAATHI EMERGENCY ALERT"))
        assertTrue(msg.contains("Priya"))
        assertTrue(msg.contains("https://maps.google.com/?q=20.3541,85.8145"))
        assertTrue(msg.contains("12 meters"))
        assertTrue(msg.contains("Medical Emergency"))
        assertTrue(msg.contains("SAATHI Event ID: SOS-101"))
    }

    @Test
    fun testEmergencyDispatchMessageHandlesMissingLocationGracefully() {
        val msg = EmergencyDispatcher.buildEmergencyMessage(
            userName = "",
            userPhone = "",
            latitude = null,
            longitude = null,
            accuracyMeters = null,
            timestamp = 1700000000000L,
            incidentType = "",
            eventId = "SOS-102"
        )

        assertTrue(msg.contains("GPS location acquisition pending"))
        assertTrue(msg.contains("Accuracy pending"))
        assertTrue(msg.contains("SOS activated"))
    }

    @Test
    fun testBilingualStringsPreserveHindiAndEnglish() {
        assertTrue(SaathiStrings.isHindi("Hindi"))
        assertTrue(SaathiStrings.isHindi("हिन्दी"))
        assertFalse(SaathiStrings.isHindi("English"))

        assertEquals("SAATHI", SaathiStrings.appName(false))
        assertEquals("साथी (SAATHI)", SaathiStrings.appName(true))
        assertEquals("HOLD FOR SOS", SaathiStrings.holdForSos(false))
        assertEquals("SOS के लिए दबाए रखें", SaathiStrings.holdForSos(true))
    }

    @Test
    fun testSafetyStatusEnumIntegrity() {
        val statuses = SafetyStatus.values().map { it.name }
        assertTrue(statuses.contains("SAFE"))
        assertTrue(statuses.contains("CHECK_IN_ACTIVE"))
        assertTrue(statuses.contains("EMERGENCY_ACTIVE"))
    }
}
