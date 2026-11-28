package com.saathi.app.ui.components

import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.LocalHospital
import androidx.compose.material.icons.filled.MedicalServices
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Shield
import androidx.compose.material3.*
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.sp
import androidx.navigation.NavController
import androidx.navigation.NavGraph.Companion.findStartDestination
import androidx.navigation.compose.currentBackStackEntryAsState
import com.saathi.app.Screen
import com.saathi.app.util.SaathiStrings

data class SaathiNavTab(
    val route: String,
    val label: String,
    val icon: ImageVector
)

@Composable
fun SaathiBottomBar(
    navController: NavController,
    isHi: Boolean
) {
    val tabs = listOf(
        SaathiNavTab(Screen.Home.route, SaathiStrings.tabSafety(isHi), Icons.Default.Shield),
        SaathiNavTab(Screen.Healthcare.route, SaathiStrings.tabHealthcare(isHi), Icons.Default.LocalHospital),
        SaathiNavTab(Screen.SmartHospital.route, SaathiStrings.tabSmartHospital(isHi), Icons.Default.MedicalServices),
        SaathiNavTab(Screen.Profile.route, SaathiStrings.tabProfile(isHi), Icons.Default.Person)
    )

    val navBackStackEntry by navController.currentBackStackEntryAsState()
    val currentRoute = navBackStackEntry?.destination?.route

    NavigationBar(
        containerColor = MaterialTheme.colorScheme.surface,
        contentColor = MaterialTheme.colorScheme.primary
    ) {
        tabs.forEach { tab ->
            val selected = currentRoute == tab.route || (tab.route == Screen.Home.route && currentRoute == "Home")
            NavigationBarItem(
                selected = selected,
                onClick = {
                    if (!selected) {
                        navController.navigate(tab.route) {
                            popUpTo(navController.graph.findStartDestination().id) {
                                saveState = true
                            }
                            launchSingleTop = true
                            restoreState = true
                        }
                    }
                },
                icon = {
                    Icon(
                        imageVector = tab.icon,
                        contentDescription = tab.label
                    )
                },
                label = {
                    Text(
                        text = tab.label,
                        fontSize = 11.sp,
                        fontWeight = if (selected) FontWeight.Bold else FontWeight.Medium,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }
            )
        }
    }
}
