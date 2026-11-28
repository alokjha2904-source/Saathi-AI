import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { BottomTabBarButtonProps, createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { Ionicons } from '@expo/vector-icons'
import HomeScreen from '../screens/home/HomeScreen'
import ReportScreen from '../screens/report/ReportScreen'
import MyReportsScreen from '../screens/tracking/MyReportsScreen'
import NearbyAlertsScreen from '../screens/alerts/NearbyAlertsScreen'
import ProfileScreen from '../screens/profile/ProfileScreen'
import { colors, hexToRgba } from '../utils/colors'
import { MainTabParamList } from './types'

const Tab = createBottomTabNavigator<MainTabParamList>()

function CenterReportButton({ onPress, accessibilityState }: BottomTabBarButtonProps) {
  const focused = Boolean(accessibilityState?.selected)
  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={event => onPress?.(event)}
      accessibilityRole="button"
      accessibilityLabel="Report an issue"
      style={styles.centerButtonWrapper}
    >
      <View style={[styles.centerButtonCircle, focused && styles.centerButtonCircleFocused]}>
        <Ionicons name="camera" size={26} color={colors.text.primary} />
      </View>
      <Text style={[styles.centerButtonLabel, focused && styles.centerButtonLabelFocused]}>
        Report
      </Text>
    </TouchableOpacity>
  )
}

export default function TabNavigator() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.accent.blue,
        tabBarInactiveTintColor: colors.text.muted,
        tabBarStyle: styles.tabBar,
        tabBarLabelStyle: styles.tabLabel,
      }}
    >
      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          tabBarLabel: 'Home',
          tabBarIcon: ({ color, size }) => <Ionicons name="home" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="MyReports"
        component={MyReportsScreen}
        options={{
          tabBarLabel: 'My Reports',
          tabBarIcon: ({ color, size }) => <Ionicons name="list" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Report"
        component={ReportScreen}
        options={{
          tabBarLabel: 'Report',
          tabBarButton: props => <CenterReportButton {...props} />,
        }}
      />
      <Tab.Screen
        name="Alerts"
        component={NearbyAlertsScreen}
        options={{
          tabBarLabel: 'Alerts',
          tabBarIcon: ({ color, size }) => <Ionicons name="notifications" size={size} color={color} />,
        }}
      />
      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          tabBarLabel: 'Profile',
          tabBarIcon: ({ color, size }) => <Ionicons name="person" size={size} color={color} />,
        }}
      />
    </Tab.Navigator>
  )
}

const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: colors.bg.card,
    borderTopColor: colors.border,
    borderTopWidth: 1,
    height: 66,
    paddingBottom: 8,
    paddingTop: 6,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
  centerButtonWrapper: {
    top: -16,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 8,
  },
  centerButtonCircle: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: colors.accent.blue,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 3,
    borderColor: colors.bg.primary,
    shadowColor: colors.accent.blue,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.45,
    shadowRadius: 8,
    elevation: 6,
  },
  centerButtonCircleFocused: {
    backgroundColor: colors.accent.cyan,
    shadowColor: colors.accent.cyan,
    borderColor: hexToRgba(colors.accent.blue, 0.35),
  },
  centerButtonLabel: {
    color: colors.text.muted,
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  centerButtonLabelFocused: {
    color: colors.accent.blue,
  },
})
