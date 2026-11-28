import React, { useCallback, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { useFocusEffect } from '@react-navigation/native'
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import { CompositeScreenProps } from '@react-navigation/native'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Ionicons } from '@expo/vector-icons'
import { MainTabParamList, RootStackParamList } from '../../navigation/types'
import { useAuthStore } from '../../store/authStore'
import { extractApiError } from '../../services/api'
import { getCurrentLocation } from '../../services/location'
import {
  getMyReports,
  getNearbyReports,
  getPlatformStats,
  PlatformStats,
  Report,
} from '../../services/reports'
import { CATEGORIES, colors, hexToRgba } from '../../utils/colors'
import { formatReportDate } from '../../utils/validators'
import Card from '../../components/ui/Card'
import StatusBadge from '../../components/ui/StatusBadge'

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'Home'>,
  NativeStackScreenProps<RootStackParamList>
>

function getGreeting(): string {
  const hour = new Date().getHours()
  if (hour < 12) return 'Good morning'
  if (hour < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function HomeScreen({ navigation }: Props) {
  const user = useAuthStore(state => state.user)
  const [myReports, setMyReports] = useState<Report[]>([])
  const [nearbyCount, setNearbyCount] = useState<number>(0)
  const [platformStats, setPlatformStats] = useState<PlatformStats | null>(null)
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)

  const loadDashboard = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    try {
      const [reportsData, statsData] = await Promise.all([
        getMyReports(),
        getPlatformStats(),
      ])

      const sortedReports = [...reportsData].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      setMyReports(sortedReports)

      let nearbyReports: Report[] = []
      try {
        const loc = await getCurrentLocation()
        nearbyReports = await getNearbyReports(loc.latitude, loc.longitude, 5000)
        setNearbyCount(nearbyReports.length)
      } catch {
        setNearbyCount(0)
      }

      if (statsData) {
        setPlatformStats(statsData)
      } else {
        const uniqueIds = new Set<string>([
          ...sortedReports.map(r => r.id),
          ...nearbyReports.map(r => r.id),
        ])
        const resolvedCount = [...sortedReports, ...nearbyReports].filter(
          (r, idx, arr) =>
            arr.findIndex(item => item.id === r.id) === idx &&
            r.status?.toLowerCase() === 'resolved'
        ).length

        setPlatformStats({
          total_reports: uniqueIds.size,
          resolved_reports: resolvedCount,
          active_reports: Math.max(0, uniqueIds.size - resolvedCount),
        })
      }
    } catch (err) {
      Alert.alert('Unable to Load Dashboard', extractApiError(err, 'Failed to load recent reports.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      loadDashboard(false)
    }, [loadDashboard])
  )

  const recentReports = myReports.slice(0, 3)
  const firstName = user?.name?.trim().split(' ')[0] || 'Citizen'

  const quickActions = [
    {
      id: 'report',
      emoji: '📸',
      label: 'Report Issue',
      subtitle: 'Capture & analyze',
      accent: colors.accent.blue,
      onPress: () => navigation.navigate('Report'),
    },
    {
      id: 'alerts',
      emoji: '🔔',
      label: 'Nearby Alerts',
      subtitle: '5 km radius',
      accent: colors.accent.red,
      onPress: () => navigation.navigate('Alerts'),
    },
    {
      id: 'myreports',
      emoji: '📋',
      label: 'My Reports',
      subtitle: 'Track status',
      accent: colors.accent.cyan,
      onPress: () => navigation.navigate('MyReports'),
    },
  ]

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => loadDashboard(true)}
            tintColor={colors.accent.blue}
            colors={[colors.accent.blue]}
          />
        }
      >
        <View style={styles.header}>
          <View style={styles.headerTextWrap}>
            <Text style={styles.greeting}>
              {getGreeting()}, {firstName}!
            </Text>
            <Text style={styles.headerSub}>Monitor civic safety around you</Text>
          </View>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Alerts')}
            style={styles.bellButton}
            accessibilityLabel="Open nearby alerts"
          >
            <Ionicons name="notifications-outline" size={22} color={colors.text.primary} />
            {nearbyCount > 0 ? (
              <View style={styles.bellBadge}>
                <Text style={styles.bellBadgeText}>
                  {nearbyCount > 9 ? '9+' : nearbyCount}
                </Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>

        <View style={styles.statsRow}>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => navigation.navigate('MyReports')}
            style={styles.statCardTouch}
          >
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{myReports.length}</Text>
              <Text style={styles.statLabel}>My Reports</Text>
            </Card>
          </TouchableOpacity>

          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => navigation.navigate('Alerts')}
            style={styles.statCardTouch}
          >
            <Card style={styles.statCard}>
              <Text style={[styles.statValue, styles.statValueAlert]}>{nearbyCount}</Text>
              <Text style={styles.statLabel}>Nearby Alerts</Text>
            </Card>
          </TouchableOpacity>
        </View>

        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickActionsRow}
        >
          {quickActions.map(action => (
            <TouchableOpacity
              key={action.id}
              activeOpacity={0.75}
              onPress={action.onPress}
              style={[
                styles.quickActionCard,
                {
                  borderColor: hexToRgba(action.accent, 0.45),
                  backgroundColor: hexToRgba(action.accent, 0.12),
                },
              ]}
            >
              <View style={styles.quickActionTop}>
                <Text style={styles.quickActionEmoji}>{action.emoji}</Text>
                <Ionicons name="chevron-forward" size={18} color={action.accent} />
              </View>
              <Text style={styles.quickActionLabel}>{action.label}</Text>
              <Text style={styles.quickActionSub}>{action.subtitle}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>Recent Reports</Text>
          {myReports.length > 0 ? (
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => navigation.navigate('MyReports')}
            >
              <Text style={styles.viewAllLink}>View All</Text>
            </TouchableOpacity>
          ) : null}
        </View>

        {loading && !refreshing ? (
          <Card style={styles.loadingCard}>
            <ActivityIndicator size="small" color={colors.accent.blue} />
            <Text style={styles.loadingText}>Loading your recent reports...</Text>
          </Card>
        ) : recentReports.length === 0 ? (
          <Card style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No reports submitted yet</Text>
            <Text style={styles.emptySubtitle}>
              Spot a pothole, broken streetlight, or water leak? Report it in seconds.
            </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => navigation.navigate('Report')}
              style={styles.emptyCta}
            >
              <Text style={styles.emptyCtaText}>Report an Issue</Text>
            </TouchableOpacity>
          </Card>
        ) : (
          recentReports.map(report => {
            const cat = CATEGORIES.find(c => c.id === report.category)
            return (
              <TouchableOpacity
                key={report.id}
                activeOpacity={0.75}
                onPress={() => navigation.navigate('ReportDetail', { id: report.id, report })}
              >
                <Card style={styles.recentCard}>
                  <Text style={styles.recentEmoji}>{cat?.emoji || '📍'}</Text>
                  <View style={styles.recentInfo}>
                    <Text style={styles.recentCategory} numberOfLines={1}>
                      {cat?.label || report.category}
                    </Text>
                    <Text style={styles.recentDate}>{formatReportDate(report.created_at)}</Text>
                  </View>
                  <StatusBadge status={report.status} />
                </Card>
              </TouchableOpacity>
            )
          })
        )}

        <Card style={styles.impactCard}>
          <View style={styles.impactHeader}>
            <View>
              <Text style={styles.impactTitle}>Platform Stats</Text>
              <Text style={styles.impactSubtitle}>CivicEye community infrastructure coverage</Text>
            </View>
            <Ionicons name="shield-checkmark" size={24} color={colors.accent.cyan} />
          </View>

          <View style={styles.impactMetricsRow}>
            <View style={styles.impactMetricBox}>
              <Text style={styles.impactMetricNum}>{platformStats?.total_reports ?? 0}</Text>
              <Text style={styles.impactMetricLabel}>Total Reports</Text>
            </View>
            <View style={styles.impactDivider} />
            <View style={styles.impactMetricBox}>
              <Text style={[styles.impactMetricNum, styles.impactResolved]}>
                {platformStats?.resolved_reports ??
                  myReports.filter(r => r.status?.toLowerCase() === 'resolved').length}
              </Text>
              <Text style={styles.impactMetricLabel}>Resolved</Text>
            </View>
            <View style={styles.impactDivider} />
            <View style={styles.impactMetricBox}>
              <Text style={[styles.impactMetricNum, styles.impactActive]}>
                {platformStats?.active_reports ??
                  myReports.filter(r => r.status?.toLowerCase() !== 'resolved').length}
              </Text>
              <Text style={styles.impactMetricLabel}>Active</Text>
            </View>
          </View>
        </Card>
      </ScrollView>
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
    paddingBottom: 28,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 18,
  },
  headerTextWrap: {
    flex: 1,
    paddingRight: 12,
  },
  greeting: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '800',
  },
  headerSub: {
    color: colors.text.secondary,
    fontSize: 13,
    marginTop: 3,
  },
  bellButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
  bellBadge: {
    position: 'absolute',
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: colors.accent.red,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  bellBadgeText: {
    color: colors.text.primary,
    fontSize: 10,
    fontWeight: '700',
  },
  statsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 22,
  },
  statCardTouch: {
    flex: 1,
  },
  statCard: {
    alignItems: 'flex-start',
    paddingVertical: 16,
  },
  statValue: {
    color: colors.accent.blue,
    fontSize: 28,
    fontWeight: '800',
  },
  statValueAlert: {
    color: colors.accent.orange,
  },
  statLabel: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
    marginTop: 4,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionTitle: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 10,
  },
  viewAllLink: {
    color: colors.accent.blue,
    fontSize: 13,
    fontWeight: '600',
    marginBottom: 10,
  },
  quickActionsRow: {
    gap: 12,
    paddingBottom: 22,
  },
  quickActionCard: {
    width: 156,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
  },
  quickActionTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  quickActionEmoji: {
    fontSize: 28,
  },
  quickActionLabel: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  quickActionSub: {
    color: colors.text.secondary,
    fontSize: 12,
    marginTop: 3,
  },
  loadingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  loadingText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  emptyCard: {
    alignItems: 'center',
    paddingVertical: 22,
    marginBottom: 16,
  },
  emptyTitle: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    color: colors.text.secondary,
    fontSize: 13,
    textAlign: 'center',
    lineHeight: 19,
    marginBottom: 14,
  },
  emptyCta: {
    backgroundColor: colors.accent.blue,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 10,
  },
  emptyCtaText: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
    paddingVertical: 14,
  },
  recentEmoji: {
    fontSize: 26,
    marginRight: 12,
  },
  recentInfo: {
    flex: 1,
    marginRight: 10,
  },
  recentCategory: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  recentDate: {
    color: colors.text.muted,
    fontSize: 12,
    marginTop: 3,
  },
  impactCard: {
    marginTop: 10,
  },
  impactHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  impactTitle: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  impactSubtitle: {
    color: colors.text.muted,
    fontSize: 12,
    marginTop: 2,
  },
  impactMetricsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.bg.elevated,
    borderRadius: 12,
    paddingVertical: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  impactMetricBox: {
    flex: 1,
    alignItems: 'center',
  },
  impactMetricNum: {
    color: colors.text.primary,
    fontSize: 20,
    fontWeight: '800',
  },
  impactResolved: {
    color: colors.accent.green,
  },
  impactActive: {
    color: colors.accent.yellow,
  },
  impactMetricLabel: {
    color: colors.text.muted,
    fontSize: 11,
    marginTop: 3,
  },
  impactDivider: {
    width: 1,
    height: 28,
    backgroundColor: colors.border,
  },
})
