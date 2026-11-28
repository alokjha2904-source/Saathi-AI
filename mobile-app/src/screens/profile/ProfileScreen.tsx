import React, { useCallback, useEffect, useState } from 'react'
import {
  Alert,
  Modal,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import Constants from 'expo-constants'
import * as Notifications from 'expo-notifications'
import { Ionicons } from '@expo/vector-icons'
import { useAuthStore } from '../../store/authStore'
import { extractApiError } from '../../services/api'
import { getProfile, logout, saveStoredUser } from '../../services/auth'
import { getMyReports, Report } from '../../services/reports'
import { colors, hexToRgba } from '../../utils/colors'
import { validateIndianPhone, validateName } from '../../utils/validators'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'

const NOTIF_PREFS_KEY = 'civiceye_notif_prefs'

interface NotificationPrefs {
  nearbyCritical: boolean
  statusUpdates: boolean
  aiVerification: boolean
}

const DEFAULT_PREFS: NotificationPrefs = {
  nearbyCritical: true,
  statusUpdates: true,
  aiVerification: true,
}

function getInitials(name?: string): string {
  if (!name) return 'CE'
  const parts = name.trim().split(/\s+/).filter(Boolean)
  if (parts.length === 0) return 'CE'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

export default function ProfileScreen() {
  const { user, updateUser, logout: clearStoreAuth } = useAuthStore()
  const [reports, setReports] = useState<Report[]>([])
  const [editModalVisible, setEditModalVisible] = useState(false)
  const [notifModalVisible, setNotifModalVisible] = useState(false)
  const [aboutModalVisible, setAboutModalVisible] = useState(false)

  const [editName, setEditName] = useState(user?.name || '')
  const [editPhone, setEditPhone] = useState(user?.phone || '')
  const [savingProfile, setSavingProfile] = useState(false)
  const [prefs, setPrefs] = useState<NotificationPrefs>(DEFAULT_PREFS)

  const appVersion = Constants.expoConfig?.version || '1.0.0'

  useEffect(() => {
    AsyncStorage.getItem(NOTIF_PREFS_KEY)
      .then(raw => {
        if (raw) {
          setPrefs({ ...DEFAULT_PREFS, ...(JSON.parse(raw) as Partial<NotificationPrefs>) })
        }
      })
      .catch(() => {})
  }, [])

  const loadStatsAndProfile = useCallback(async () => {
    try {
      const [myReports, freshProfile] = await Promise.all([
        getMyReports(),
        getProfile().catch(() => null),
      ])
      setReports(myReports)
      if (freshProfile) {
        updateUser(freshProfile)
        await saveStoredUser(freshProfile)
      }
    } catch (err) {
      Alert.alert('Profile Sync Notice', extractApiError(err, 'Could not refresh report statistics.'))
    }
  }, [updateUser])

  useFocusEffect(
    useCallback(() => {
      loadStatsAndProfile()
    }, [loadStatsAndProfile])
  )

  const totalReports = reports.length
  const resolvedReports = reports.filter(
    r => (r.status || '').toLowerCase() === 'resolved'
  ).length
  const pendingReports = reports.filter(r => {
    const s = (r.status || '').toLowerCase()
    return s !== 'resolved' && s !== 'rejected'
  }).length

  const openEditProfile = () => {
    setEditName(user?.name || '')
    setEditPhone(user?.phone || '')
    setEditModalVisible(true)
  }

  const handleSaveProfile = async () => {
    const nameErr = validateName(editName)
    if (nameErr) {
      Alert.alert('Invalid Name', nameErr)
      return
    }
    if (editPhone.trim()) {
      const phoneErr = validateIndianPhone(editPhone)
      if (phoneErr) {
        Alert.alert('Invalid Phone', phoneErr)
        return
      }
    }
    if (!user) return

    setSavingProfile(true)
    try {
      const updated = {
        ...user,
        name: editName.trim(),
        phone: editPhone.trim() || undefined,
      }
      await saveStoredUser(updated)
      updateUser(updated)
      setEditModalVisible(false)
      Alert.alert('Profile Updated', 'Your display profile details have been updated.')
    } catch (err) {
      Alert.alert('Update Failed', extractApiError(err, 'Unable to save profile changes.'))
    } finally {
      setSavingProfile(false)
    }
  }

  const togglePref = async (key: keyof NotificationPrefs, nextValue: boolean) => {
    try {
      if (nextValue) {
        const { status } = await Notifications.requestPermissionsAsync()
        if (status !== 'granted') {
          Alert.alert(
            'Notifications Disabled',
            'Please grant notification permission in system settings to receive real-time alerts.'
          )
        }
      }
      const nextPrefs = { ...prefs, [key]: nextValue }
      setPrefs(nextPrefs)
      await AsyncStorage.setItem(NOTIF_PREFS_KEY, JSON.stringify(nextPrefs))
    } catch (err) {
      Alert.alert('Preference Error', extractApiError(err, 'Unable to update notification preference.'))
    }
  }

  const handleLogout = () => {
    Alert.alert('Sign Out', 'Are you sure you want to log out of CivicEye AI?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          try {
            await logout()
            clearStoreAuth()
          } catch (err) {
            Alert.alert('Logout Error', extractApiError(err, 'Could not sign out cleanly.'))
          }
        },
      },
    ])
  }

  const roleLabel = (user?.role || 'citizen').toLowerCase() === 'admin' ? 'Admin' : 'Citizen'

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.profileHeader}>
          <View style={styles.avatarCircle}>
            <Text style={styles.avatarInitials}>{getInitials(user?.name)}</Text>
          </View>
          <Text style={styles.name}>{user?.name || 'CivicEye User'}</Text>
          <Text style={styles.contactText}>{user?.email || 'citizen@civiceye.in'}</Text>
          {user?.phone ? <Text style={styles.contactText}>{user.phone}</Text> : null}

          <View style={styles.roleBadge}>
            <Text style={styles.roleText}>{roleLabel}</Text>
          </View>
        </View>

        <Card style={styles.statsCard}>
          <View style={styles.statBox}>
            <Text style={styles.statNumber}>{totalReports}</Text>
            <Text style={styles.statLabel}>Total Reports</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, styles.resolvedColor]}>{resolvedReports}</Text>
            <Text style={styles.statLabel}>Resolved</Text>
          </View>
          <View style={styles.statDivider} />
          <View style={styles.statBox}>
            <Text style={[styles.statNumber, styles.pendingColor]}>{pendingReports}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
        </Card>

        <Card style={styles.menuCard}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={openEditProfile}
            style={styles.menuItem}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="person-circle-outline" size={22} color={colors.accent.blue} />
              <Text style={styles.menuLabel}>Edit Profile</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setNotifModalVisible(true)}
            style={styles.menuItem}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="notifications-outline" size={22} color={colors.accent.cyan} />
              <Text style={styles.menuLabel}>Notification Preferences</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setAboutModalVisible(true)}
            style={styles.menuItem}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="information-circle-outline" size={22} color={colors.accent.yellow} />
              <Text style={styles.menuLabel}>About CivicEye AI</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
          </TouchableOpacity>

          <View style={styles.menuDivider} />

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={handleLogout}
            style={styles.menuItem}
          >
            <View style={styles.menuLeft}>
              <Ionicons name="log-out-outline" size={22} color={colors.accent.red} />
              <Text style={[styles.menuLabel, styles.logoutText]}>Logout</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color={colors.accent.red} />
          </TouchableOpacity>
        </Card>

        <View style={styles.footer}>
          <Text style={styles.versionText}>CivicEye AI v{appVersion}</Text>
          <Text style={styles.disclaimerText}>
            AI detections are for assistance only. Human review required.
          </Text>
        </View>
      </ScrollView>

      <Modal
        transparent
        visible={editModalVisible}
        animationType="fade"
        onRequestClose={() => setEditModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Edit Profile</Text>
            <Input
              label="Full Name"
              value={editName}
              onChangeText={setEditName}
              placeholder="Enter your name"
              autoCapitalize="words"
            />
            <Input
              label="Phone Number"
              value={editPhone}
              onChangeText={setEditPhone}
              placeholder="10-digit mobile number"
              keyboardType="phone-pad"
            />
            <View style={styles.modalButtons}>
              <Button
                title="Cancel"
                variant="secondary"
                onPress={() => setEditModalVisible(false)}
                style={styles.modalHalfBtn}
              />
              <Button
                title="Save"
                onPress={handleSaveProfile}
                loading={savingProfile}
                style={styles.modalHalfBtn}
              />
            </View>
          </Card>
        </View>
      </Modal>

      <Modal
        transparent
        visible={notifModalVisible}
        animationType="fade"
        onRequestClose={() => setNotifModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>Notification Preferences</Text>

            <View style={styles.prefRow}>
              <View style={styles.prefInfo}>
                <Text style={styles.prefTitle}>Critical Alerts Nearby</Text>
                <Text style={styles.prefDesc}>High-risk hazards within 5 km</Text>
              </View>
              <Switch
                value={prefs.nearbyCritical}
                onValueChange={val => togglePref('nearbyCritical', val)}
                trackColor={{ false: colors.bg.elevated, true: colors.accent.blue }}
                thumbColor={colors.text.primary}
              />
            </View>

            <View style={styles.prefRow}>
              <View style={styles.prefInfo}>
                <Text style={styles.prefTitle}>Report Status Updates</Text>
                <Text style={styles.prefDesc}>Assignment & resolution milestones</Text>
              </View>
              <Switch
                value={prefs.statusUpdates}
                onValueChange={val => togglePref('statusUpdates', val)}
                trackColor={{ false: colors.bg.elevated, true: colors.accent.blue }}
                thumbColor={colors.text.primary}
              />
            </View>

            <View style={styles.prefRow}>
              <View style={styles.prefInfo}>
                <Text style={styles.prefTitle}>AI Verification Notices</Text>
                <Text style={styles.prefDesc}>Automated risk & duplicate alerts</Text>
              </View>
              <Switch
                value={prefs.aiVerification}
                onValueChange={val => togglePref('aiVerification', val)}
                trackColor={{ false: colors.bg.elevated, true: colors.accent.blue }}
                thumbColor={colors.text.primary}
              />
            </View>

            <Button
              title="Done"
              onPress={() => setNotifModalVisible(false)}
              style={styles.modalSingleBtn}
            />
          </Card>
        </View>
      </Modal>

      <Modal
        transparent
        visible={aboutModalVisible}
        animationType="fade"
        onRequestClose={() => setAboutModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <Card style={styles.modalCard}>
            <Text style={styles.modalTitle}>🛡️ About CivicEye AI</Text>
            <Text style={styles.aboutText}>
              CivicEye AI empowers citizens to capture, geotag, and prioritize public infrastructure issues including potholes, open manholes, road damage, water leakages, garbage accumulation, and damaged streetlights.
            </Text>
            <Text style={styles.aboutSubtext}>
              Version {appVersion} · AI detections are for assistance only. Human review required.
            </Text>
            <Button
              title="Close"
              onPress={() => setAboutModalVisible(false)}
              style={styles.modalSingleBtn}
            />
          </Card>
        </View>
      </Modal>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg.primary,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
  },
  profileHeader: {
    alignItems: 'center',
    paddingVertical: 16,
    marginBottom: 14,
  },
  avatarCircle: {
    width: 88,
    height: 88,
    borderRadius: 44,
    backgroundColor: colors.accent.blue,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  avatarInitials: {
    color: colors.text.primary,
    fontSize: 30,
    fontWeight: '800',
  },
  name: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '700',
  },
  contactText: {
    color: colors.text.secondary,
    fontSize: 14,
    marginTop: 4,
  },
  roleBadge: {
    marginTop: 10,
    backgroundColor: hexToRgba(colors.accent.blue, 0.2),
    paddingHorizontal: 14,
    paddingVertical: 4,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: hexToRgba(colors.accent.blue, 0.4),
  },
  roleText: {
    color: colors.accent.blue,
    fontSize: 12,
    fontWeight: '700',
  },
  statsCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 16,
    marginBottom: 16,
  },
  statBox: {
    flex: 1,
    alignItems: 'center',
  },
  statNumber: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '800',
  },
  resolvedColor: {
    color: colors.accent.green,
  },
  pendingColor: {
    color: colors.accent.yellow,
  },
  statLabel: {
    color: colors.text.muted,
    fontSize: 12,
    marginTop: 4,
    fontWeight: '600',
  },
  statDivider: {
    width: 1,
    height: 32,
    backgroundColor: colors.border,
  },
  menuCard: {
    paddingVertical: 4,
    paddingHorizontal: 16,
  },
  menuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 16,
  },
  menuLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  menuLabel: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '600',
  },
  logoutText: {
    color: colors.accent.red,
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
  },
  footer: {
    alignItems: 'center',
    marginTop: 24,
    gap: 6,
    paddingHorizontal: 12,
  },
  versionText: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
  },
  disclaimerText: {
    color: colors.text.muted,
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 18,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    padding: 20,
  },
  modalCard: {
    padding: 20,
  },
  modalTitle: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 16,
  },
  modalButtons: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 6,
  },
  modalHalfBtn: {
    flex: 1,
  },
  modalSingleBtn: {
    marginTop: 14,
  },
  prefRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  prefInfo: {
    flex: 1,
    paddingRight: 12,
  },
  prefTitle: {
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
  },
  prefDesc: {
    color: colors.text.muted,
    fontSize: 12,
    marginTop: 2,
  },
  aboutText: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 21,
    marginBottom: 12,
  },
  aboutSubtext: {
    color: colors.text.muted,
    fontSize: 12,
    lineHeight: 18,
  },
})
