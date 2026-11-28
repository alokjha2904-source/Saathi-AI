import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Linking,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CompositeScreenProps } from '@react-navigation/native'
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Ionicons } from '@expo/vector-icons'
import { MainTabParamList, RootStackParamList } from '../../navigation/types'
import { extractApiError } from '../../services/api'
import { getCurrentLocation } from '../../services/location'
import { getNearbyReports, Report } from '../../services/reports'
import { colors, hexToRgba } from '../../utils/colors'
import AlertCard from '../../components/alerts/AlertCard'
import Button from '../../components/ui/Button'

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Alerts'>,
  NativeStackScreenProps<RootStackParamList>
>

type FilterType = 'all' | 'critical' | 'high'

const FILTER_TABS: Array<{ id: FilterType; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'critical', label: 'Critical' },
  { id: 'high', label: 'High' },
]

export default function NearbyAlertsScreen({ navigation }: Props) {
  const [reports, setReports] = useState<Report[]>([])
  const [filter, setFilter] = useState<FilterType>('all')
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const [permissionDenied, setPermissionDenied] = useState<boolean>(false)
  const [locationLabel, setLocationLabel] = useState<string>('')

  const fetchNearby = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    try {
      const loc = await getCurrentLocation()
      setPermissionDenied(false)
      setLocationLabel(
        loc.address || `${loc.latitude.toFixed(4)}, ${loc.longitude.toFixed(4)}`
      )

      const nearby = await getNearbyReports(loc.latitude, loc.longitude, 5000)
      setReports(nearby)
    } catch (err) {
      const msg = extractApiError(err, 'Unable to load nearby alerts.')
      if (msg.toLowerCase().includes('permission')) {
        setPermissionDenied(true)
      } else {
        Alert.alert('Nearby Alerts Error', msg)
      }
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    fetchNearby(false)
  }, [fetchNearby])

  const filteredReports = useMemo(() => {
    if (filter === 'all') return reports
    return reports.filter(
      r => (r.risk_category || '').toLowerCase() === filter
    )
  }, [filter, reports])

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>Nearby Alerts</Text>
        <Text style={styles.subtitle} numberOfLines={1}>
          {locationLabel
            ? `Within 5 km of ${locationLabel}`
            : 'Infrastructure alerts within 5 km radius'}
        </Text>
      </View>

      <View style={styles.filterRow}>
        {FILTER_TABS.map(tab => {
          const active = filter === tab.id
          return (
            <TouchableOpacity
              key={tab.id}
              activeOpacity={0.75}
              onPress={() => setFilter(tab.id)}
              style={[styles.filterTab, active && styles.filterTabActive]}
            >
              <Text style={[styles.filterText, active && styles.filterTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          )
        })}
      </View>

      {permissionDenied ? (
        <View style={styles.centerBox}>
          <View style={styles.permissionIconCircle}>
            <Ionicons name="location-outline" size={34} color={colors.accent.orange} />
          </View>
          <Text style={styles.permissionTitle}>Location Permission Required</Text>
          <Text style={styles.permissionMessage}>
            CivicEye AI uses your current GPS location to alert you about critical road hazards and municipal issues within 5 km.
          </Text>
          <View style={styles.permissionActions}>
            <Button
              title="Open Settings"
              onPress={() => Linking.openSettings()}
              style={styles.settingsButton}
            />
            <Button
              title="Try Again"
              variant="secondary"
              onPress={() => fetchNearby(false)}
              style={styles.settingsButton}
            />
          </View>
        </View>
      ) : loading && !refreshing ? (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={colors.accent.blue} />
          <Text style={styles.loadingText}>Scanning nearby infrastructure alerts...</Text>
        </View>
      ) : (
        <FlatList
          data={filteredReports}
          keyExtractor={item => item.id}
          renderItem={({ item }) => (
            <AlertCard
              report={item}
              onPress={() =>
                navigation.navigate('ReportDetail', { id: item.id, report: item })
              }
            />
          )}
          contentContainerStyle={[
            styles.listContent,
            filteredReports.length === 0 && styles.emptyListContent,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchNearby(true)}
              tintColor={colors.accent.blue}
              colors={[colors.accent.blue]}
            />
          }
          ListEmptyComponent={
            <View style={styles.centerBox}>
              <Text style={styles.emptyEmoji}>🛡️</Text>
              <Text style={styles.emptyTitle}>No nearby alerts</Text>
              <Text style={styles.emptySubtitle}>
                {filter === 'all'
                  ? 'No infrastructure hazards reported within 5 km of your location.'
                  : `No ${filter} risk alerts found within 5 km.`}
              </Text>
            </View>
          }
        />
      )}
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg.primary,
  },
  header: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
  },
  title: {
    color: colors.text.primary,
    fontSize: 24,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.text.secondary,
    fontSize: 13,
    marginTop: 4,
  },
  filterRow: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    marginBottom: 14,
  },
  filterTab: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border,
  },
  filterTabActive: {
    backgroundColor: hexToRgba(colors.accent.blue, 0.2),
    borderColor: colors.accent.blue,
  },
  filterText: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
  },
  filterTextActive: {
    color: colors.accent.blue,
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 12,
  },
  loadingText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  permissionIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: hexToRgba(colors.accent.orange, 0.16),
    justifyContent: 'center',
    alignItems: 'center',
  },
  permissionTitle: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
    textAlign: 'center',
  },
  permissionMessage: {
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
  permissionActions: {
    width: '100%',
    gap: 10,
    marginTop: 6,
  },
  settingsButton: {
    width: '100%',
  },
  emptyEmoji: {
    fontSize: 44,
  },
  emptyTitle: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
  },
  emptySubtitle: {
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    lineHeight: 20,
  },
})
