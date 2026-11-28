import React, { useCallback, useEffect, useRef, useState } from 'react'
import {
  Alert,
  Animated,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { CompositeScreenProps, useFocusEffect } from '@react-navigation/native'
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { MainTabParamList, RootStackParamList } from '../../navigation/types'
import { extractApiError } from '../../services/api'
import { getMyReports, Report } from '../../services/reports'
import { CATEGORIES, colors } from '../../utils/colors'
import { formatReportDate } from '../../utils/validators'
import RiskBadge from '../../components/ui/RiskBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import Button from '../../components/ui/Button'

type Props = CompositeScreenProps<
  BottomTabScreenProps<MainTabParamList, 'MyReports'>,
  NativeStackScreenProps<RootStackParamList>
>

function SkeletonCard({ pulseAnim }: { pulseAnim: Animated.Value }) {
  return (
    <Animated.View style={[styles.skeletonCard, { opacity: pulseAnim }]}>
      <View style={styles.skeletonEmoji} />
      <View style={styles.skeletonCenter}>
        <View style={styles.skeletonLineWide} />
        <View style={styles.skeletonLineMedium} />
        <View style={styles.skeletonLineShort} />
      </View>
      <View style={styles.skeletonBadges}>
        <View style={styles.skeletonBadge} />
        <View style={styles.skeletonBadge} />
      </View>
    </Animated.View>
  )
}

export default function MyReportsScreen({ navigation }: Props) {
  const [reports, setReports] = useState<Report[]>([])
  const [loading, setLoading] = useState<boolean>(true)
  const [refreshing, setRefreshing] = useState<boolean>(false)
  const pulseAnim = useRef(new Animated.Value(0.4)).current

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulseAnim, {
          toValue: 0.85,
          duration: 750,
          useNativeDriver: true,
        }),
        Animated.timing(pulseAnim, {
          toValue: 0.4,
          duration: 750,
          useNativeDriver: true,
        }),
      ])
    )
    loop.start()
    return () => loop.stop()
  }, [pulseAnim])

  const fetchReports = useCallback(async (isRefresh = false) => {
    if (isRefresh) {
      setRefreshing(true)
    } else {
      setLoading(true)
    }

    try {
      const data = await getMyReports()
      const sorted = [...data].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      )
      setReports(sorted)
    } catch (err) {
      Alert.alert('Error Loading Reports', extractApiError(err, 'Could not fetch your reports.'))
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }, [])

  useFocusEffect(
    useCallback(() => {
      fetchReports(false)
    }, [fetchReports])
  )

  const renderItem = ({ item }: { item: Report }) => {
    const cat = CATEGORIES.find(c => c.id === item.category)
    return (
      <TouchableOpacity
        activeOpacity={0.75}
        onPress={() => navigation.navigate('ReportDetail', { id: item.id, report: item })}
        style={styles.card}
      >
        <Text style={styles.emoji}>{cat?.emoji || '📍'}</Text>

        <View style={styles.center}>
          <Text style={styles.categoryLabel} numberOfLines={1}>
            {cat?.label || item.category}
          </Text>
          <Text style={styles.dateText}>{formatReportDate(item.created_at)}</Text>
          <Text style={styles.addressText} numberOfLines={1}>
            {item.address || `${item.latitude.toFixed(4)}, ${item.longitude.toFixed(4)}`}
          </Text>
        </View>

        <View style={styles.rightColumn}>
          <RiskBadge level={item.risk_category} />
          <StatusBadge status={item.status} />
        </View>
      </TouchableOpacity>
    )
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <Text style={styles.title}>My Reports</Text>
        <Text style={styles.subtitle}>
          {loading ? 'Syncing your submissions...' : `${reports.length} submitted report${reports.length === 1 ? '' : 's'}`}
        </Text>
      </View>

      {loading && !refreshing ? (
        <View style={styles.skeletonList}>
          {[0, 1, 2].map(idx => (
            <SkeletonCard key={idx} pulseAnim={pulseAnim} />
          ))}
        </View>
      ) : (
        <FlatList
          data={reports}
          keyExtractor={item => item.id}
          renderItem={renderItem}
          contentContainerStyle={[
            styles.listContent,
            reports.length === 0 && styles.emptyListContent,
          ]}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => fetchReports(true)}
              tintColor={colors.accent.blue}
              colors={[colors.accent.blue]}
            />
          }
          ListEmptyComponent={
            <View style={styles.emptyBox}>
              <Text style={styles.emptyEmoji}>📋</Text>
              <Text style={styles.emptyTitle}>No reports yet</Text>
              <Text style={styles.emptySubtitle}>
                No reports yet. Tap + to report an issue.
              </Text>
              <Button
                title="+ Report an Issue"
                onPress={() => navigation.navigate('Report')}
                style={styles.emptyButton}
              />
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
    paddingBottom: 14,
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
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 24,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 30,
    marginRight: 12,
  },
  center: {
    flex: 1,
    marginRight: 10,
  },
  categoryLabel: {
    color: colors.text.primary,
    fontSize: 15,
    fontWeight: '700',
  },
  dateText: {
    color: colors.text.secondary,
    fontSize: 12,
    marginTop: 3,
  },
  addressText: {
    color: colors.text.muted,
    fontSize: 12,
    marginTop: 3,
  },
  rightColumn: {
    alignItems: 'flex-end',
    gap: 6,
  },
  skeletonList: {
    paddingHorizontal: 16,
    gap: 10,
  },
  skeletonCard: {
    backgroundColor: colors.bg.card,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  skeletonEmoji: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.bg.elevated,
    marginRight: 12,
  },
  skeletonCenter: {
    flex: 1,
    gap: 8,
    marginRight: 12,
  },
  skeletonLineWide: {
    height: 14,
    width: '75%',
    borderRadius: 6,
    backgroundColor: colors.bg.elevated,
  },
  skeletonLineMedium: {
    height: 11,
    width: '50%',
    borderRadius: 6,
    backgroundColor: colors.bg.elevated,
  },
  skeletonLineShort: {
    height: 11,
    width: '85%',
    borderRadius: 6,
    backgroundColor: colors.bg.elevated,
  },
  skeletonBadges: {
    alignItems: 'flex-end',
    gap: 8,
  },
  skeletonBadge: {
    width: 62,
    height: 20,
    borderRadius: 10,
    backgroundColor: colors.bg.elevated,
  },
  emptyBox: {
    alignItems: 'center',
    padding: 24,
  },
  emptyEmoji: {
    fontSize: 44,
    marginBottom: 12,
  },
  emptyTitle: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 6,
  },
  emptySubtitle: {
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 20,
  },
  emptyButton: {
    paddingHorizontal: 24,
  },
})
