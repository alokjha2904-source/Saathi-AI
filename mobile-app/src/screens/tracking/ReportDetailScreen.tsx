import React, { useCallback, useEffect, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { Ionicons } from '@expo/vector-icons'
import { RootStackParamList } from '../../navigation/types'
import { extractApiError, resolveMediaUrl } from '../../services/api'
import { getReportById, Report } from '../../services/reports'
import { CATEGORIES, colors, hexToRgba, STATUS_STEPS } from '../../utils/colors'
import { normalizeConfidencePercent } from '../../utils/riskCalculator'
import { formatReportDateTime } from '../../utils/validators'
import Card from '../../components/ui/Card'
import RiskBadge from '../../components/ui/RiskBadge'
import StatusBadge from '../../components/ui/StatusBadge'
import RiskScoreCard from '../../components/report/RiskScoreCard'

type Props = NativeStackScreenProps<RootStackParamList, 'ReportDetail'>

function normalizeStatusId(rawStatus?: string): string {
  const s = (rawStatus || 'reported').toLowerCase().replace(/\s+/g, '_')
  if (s === 'submitted') return 'reported'
  if (s === 'acknowledged') return 'under_verification'
  if (s === 'pending_verification') return 'in_progress'
  return s
}

export default function ReportDetailScreen({ route, navigation }: Props) {
  const { id, report: initialReport } = route.params
  const [report, setReport] = useState<Report | null>(initialReport ?? null)
  const [loading, setLoading] = useState<boolean>(!initialReport)
  const [refreshing, setRefreshing] = useState<boolean>(false)

  const fetchDetail = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true)
      } else if (!initialReport) {
        setLoading(true)
      }

      try {
        const fresh = await getReportById(id)
        setReport(fresh)
      } catch (err) {
        if (!initialReport) {
          Alert.alert('Error', extractApiError(err, 'Failed to load report details.'))
        }
      } finally {
        setLoading(false)
        setRefreshing(false)
      }
    },
    [id, initialReport]
  )

  useEffect(() => {
    fetchDetail(false)
  }, [fetchDetail])

  if (loading && !report) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <View style={styles.centerState}>
          <ActivityIndicator size="large" color={colors.accent.blue} />
          <Text style={styles.loadingText}>Loading report details...</Text>
        </View>
      </SafeAreaView>
    )
  }

  if (!report) {
    return (
      <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={44} color={colors.accent.red} />
          <Text style={styles.errorTitle}>Report Not Found</Text>
          <Text style={styles.errorSubtitle}>Unable to load details for report #{id}.</Text>
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => fetchDetail(false)}
            style={styles.retryButton}
          >
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    )
  }

  const cat = CATEGORIES.find(c => c.id === report.category)
  const resolvedImageUrl = resolveMediaUrl(report.image_url)
  const detections = Array.isArray(report.ai_detections) ? report.ai_detections : []
  const isDemoMode = String(report.ai_mode || '').toLowerCase().includes('demo')
  const normalizedStatus = normalizeStatusId(report.status)
  const isRejected = normalizedStatus === 'rejected'
  const currentStepIndex = STATUS_STEPS.findIndex(step => step.id === normalizedStatus)
  const historyList = report.history || report.status_history || []

  const getStepDate = (stepId: string, index: number): string | null => {
    const matched = historyList.find(
      h => normalizeStatusId(h.new_status || h.status) === stepId
    )
    if (matched?.created_at) {
      return formatReportDateTime(matched.created_at)
    }
    if (stepId === 'reported' && report.created_at) {
      return formatReportDateTime(report.created_at)
    }
    if (index === currentStepIndex && report.updated_at) {
      return formatReportDateTime(report.updated_at)
    }
    return null
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => fetchDetail(true)}
            tintColor={colors.accent.blue}
            colors={[colors.accent.blue]}
          />
        }
      >
        {resolvedImageUrl ? (
          <Image source={{ uri: resolvedImageUrl }} style={styles.heroImage} resizeMode="cover" />
        ) : (
          <View style={styles.imageFallback}>
            <Text style={styles.imageFallbackEmoji}>{cat?.emoji || '📷'}</Text>
            <Text style={styles.imageFallbackText}>No image attached to this report</Text>
          </View>
        )}

        <Card style={styles.sectionCard}>
          <View style={styles.headerTopRow}>
            <View style={styles.categoryTitleWrap}>
              <Text style={styles.categoryEmoji}>{cat?.emoji || '📍'}</Text>
              <Text style={styles.categoryTitle}>{cat?.label || report.category}</Text>
            </View>
          </View>

          <View style={styles.badgesRow}>
            <RiskBadge level={report.risk_category} />
            <StatusBadge status={report.status} />
          </View>

          <View style={styles.metaList}>
            <View style={styles.metaItem}>
              <Ionicons name="calendar-outline" size={16} color={colors.text.muted} />
              <Text style={styles.metaText}>{formatReportDateTime(report.created_at)}</Text>
            </View>
            <View style={styles.metaItem}>
              <Ionicons name="location-outline" size={16} color={colors.text.muted} />
              <Text style={styles.metaText}>
                {report.address || `${report.latitude.toFixed(5)}, ${report.longitude.toFixed(5)}`}
              </Text>
            </View>
            {report.assigned_department ? (
              <View style={styles.metaItem}>
                <Ionicons name="business-outline" size={16} color={colors.accent.cyan} />
                <Text style={styles.departmentText}>{report.assigned_department}</Text>
              </View>
            ) : null}
          </View>

          {report.description ? (
            <View style={styles.descriptionBox}>
              <Text style={styles.descriptionLabel}>Citizen Description</Text>
              <Text style={styles.descriptionText}>{report.description}</Text>
            </View>
          ) : null}
        </Card>

        <Card style={styles.sectionCard}>
          <View style={styles.cardHeaderRow}>
            <Text style={styles.cardTitle}>AI Detection Results</Text>
            <View style={isDemoMode ? styles.demoBadge : styles.liveBadge}>
              <Text style={isDemoMode ? styles.demoBadgeText : styles.liveBadgeText}>
                {isDemoMode ? '⚠ Demo Mode' : '● Live AI'}
              </Text>
            </View>
          </View>

          {detections.length > 0 ? (
            <View style={styles.detectionsList}>
              {detections.map((det, idx) => {
                const label = String(
                  det.label ?? det.class_name ?? det.name ?? 'Detected Issue'
                )
                const confPct = normalizeConfidencePercent(det.confidence ?? det.score)
                return (
                  <View key={`${label}-${idx}`} style={styles.detectionItem}>
                    <View style={styles.detectionLabelRow}>
                      <Text style={styles.detectionName}>{label}</Text>
                      <Text style={styles.detectionPct}>{confPct}%</Text>
                    </View>
                    <View style={styles.confidenceTrack}>
                      <View
                        style={[
                          styles.confidenceFill,
                          { width: `${confPct}%` },
                        ]}
                      />
                    </View>
                  </View>
                )
              })}
            </View>
          ) : (
            <Text style={styles.noDetections}>
              No automated bounding detections recorded for this report.
            </Text>
          )}

          {isDemoMode ? (
            <View style={styles.disclaimerBox}>
              <Ionicons name="information-circle-outline" size={16} color={colors.accent.yellow} />
              <Text style={styles.disclaimerText}>
                Demo Mode: Simulated AI detections are shown for assistance only. Human engineering review is required.
              </Text>
            </View>
          ) : null}
        </Card>

        <View style={styles.sectionCard}>
          <RiskScoreCard
            score={report.risk_score ?? 0}
            category={report.risk_category || 'low'}
            factors={Array.isArray(report.risk_factors) ? report.risk_factors : []}
            recommendedAction={report.recommended_action}
          />
        </View>

        <Card style={styles.sectionCard}>
          <Text style={styles.cardTitle}>Status Timeline</Text>

          {isRejected ? (
            <View style={styles.rejectedBanner}>
              <Ionicons name="close-circle" size={20} color={colors.accent.red} />
              <Text style={styles.rejectedText}>
                This report was marked as Rejected after verification.
              </Text>
            </View>
          ) : null}

          <View style={styles.timeline}>
            {STATUS_STEPS.map((step, index) => {
              const isDone = !isRejected && currentStepIndex > index
              const isCurrent = !isRejected && currentStepIndex === index
              const isLast = index === STATUS_STEPS.length - 1
              const stepDate = getStepDate(step.id, index)

              return (
                <View key={step.id} style={styles.timelineRow}>
                  <View style={styles.timelineRail}>
                    <View
                      style={[
                        styles.stepCircle,
                        isDone && styles.stepCircleDone,
                        isCurrent && styles.stepCircleCurrent,
                      ]}
                    >
                      {isDone ? (
                        <Ionicons name="checkmark" size={12} color={colors.text.primary} />
                      ) : isCurrent ? (
                        <View style={styles.stepInnerDot} />
                      ) : null}
                    </View>
                    {!isLast ? (
                      <View
                        style={[
                          styles.stepConnector,
                          isDone && styles.stepConnectorDone,
                        ]}
                      />
                    ) : null}
                  </View>

                  <View style={styles.timelineContent}>
                    <Text
                      style={[
                        styles.stepLabel,
                        (isDone || isCurrent) && styles.stepLabelActive,
                      ]}
                    >
                      {step.icon} {step.label}
                    </Text>
                    {stepDate ? <Text style={styles.stepDate}>{stepDate}</Text> : null}
                  </View>
                </View>
              )
            })}
          </View>
        </Card>

        {report.admin_remarks ? (
          <Card style={styles.sectionCard}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.cardTitle}>Admin Remarks</Text>
              <Ionicons name="chatbox-ellipses-outline" size={18} color={colors.accent.blue} />
            </View>
            <Text style={styles.remarksText}>{report.admin_remarks}</Text>
          </Card>
        ) : null}

        {report.duplicate_of ? (
          <Card style={[styles.sectionCard, styles.duplicateCard]}>
            <View style={styles.cardHeaderRow}>
              <Text style={styles.duplicateTitle}>Duplicate Notice</Text>
              <Ionicons name="copy-outline" size={18} color={colors.accent.yellow} />
            </View>
            <Text style={styles.duplicateText}>
              This issue appears related to existing report #{report.duplicate_of}
              {typeof report.duplicate_probability === 'number'
                ? ` (${Math.round(
                    report.duplicate_probability <= 1
                      ? report.duplicate_probability * 100
                      : report.duplicate_probability
                  )}% similarity)`
                : ''}
              .
            </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() =>
                navigation.push('ReportDetail', { id: report.duplicate_of as string })
              }
              style={styles.duplicateLinkButton}
            >
              <Text style={styles.duplicateLinkText}>View Linked Report</Text>
              <Ionicons name="arrow-forward" size={14} color={colors.accent.yellow} />
            </TouchableOpacity>
          </Card>
        ) : null}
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
    paddingBottom: 32,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    gap: 10,
  },
  loadingText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  errorTitle: {
    color: colors.text.primary,
    fontSize: 18,
    fontWeight: '700',
  },
  errorSubtitle: {
    color: colors.text.secondary,
    fontSize: 14,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    backgroundColor: colors.accent.blue,
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 10,
  },
  retryText: {
    color: colors.text.primary,
    fontWeight: '700',
  },
  heroImage: {
    width: '100%',
    height: 240,
    borderRadius: 16,
    marginBottom: 14,
    backgroundColor: colors.bg.card,
  },
  imageFallback: {
    width: '100%',
    height: 180,
    borderRadius: 16,
    marginBottom: 14,
    backgroundColor: colors.bg.card,
    borderWidth: 1,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
  },
  imageFallbackEmoji: {
    fontSize: 40,
  },
  imageFallbackText: {
    color: colors.text.muted,
    fontSize: 13,
  },
  sectionCard: {
    marginBottom: 14,
  },
  headerTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  categoryTitleWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    flex: 1,
  },
  categoryEmoji: {
    fontSize: 28,
  },
  categoryTitle: {
    color: colors.text.primary,
    fontSize: 20,
    fontWeight: '800',
    flex: 1,
  },
  badgesRow: {
    flexDirection: 'row',
    gap: 8,
    marginBottom: 14,
  },
  metaList: {
    gap: 8,
  },
  metaItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  metaText: {
    color: colors.text.secondary,
    fontSize: 13,
    flex: 1,
    lineHeight: 18,
  },
  departmentText: {
    color: colors.accent.cyan,
    fontSize: 13,
    fontWeight: '600',
    flex: 1,
  },
  descriptionBox: {
    marginTop: 14,
    backgroundColor: colors.bg.elevated,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  descriptionLabel: {
    color: colors.text.muted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  descriptionText: {
    color: colors.text.primary,
    fontSize: 14,
    lineHeight: 20,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  cardTitle: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  demoBadge: {
    backgroundColor: hexToRgba(colors.accent.yellow, 0.2),
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
  },
  demoBadgeText: {
    color: colors.accent.yellow,
    fontSize: 11,
    fontWeight: '700',
  },
  liveBadge: {
    backgroundColor: hexToRgba(colors.accent.green, 0.2),
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
  },
  liveBadgeText: {
    color: colors.accent.green,
    fontSize: 11,
    fontWeight: '700',
  },
  detectionsList: {
    gap: 12,
  },
  detectionItem: {
    gap: 6,
  },
  detectionLabelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  detectionName: {
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  detectionPct: {
    color: colors.accent.cyan,
    fontSize: 13,
    fontWeight: '700',
  },
  confidenceTrack: {
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.bg.elevated,
    overflow: 'hidden',
  },
  confidenceFill: {
    height: '100%',
    borderRadius: 4,
    backgroundColor: colors.accent.cyan,
  },
  noDetections: {
    color: colors.text.muted,
    fontSize: 13,
  },
  disclaimerBox: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    backgroundColor: hexToRgba(colors.accent.yellow, 0.12),
    borderRadius: 10,
    padding: 10,
  },
  disclaimerText: {
    color: colors.accent.yellow,
    fontSize: 12,
    flex: 1,
    lineHeight: 17,
  },
  rejectedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: hexToRgba(colors.accent.red, 0.14),
    padding: 10,
    borderRadius: 10,
    marginBottom: 14,
  },
  rejectedText: {
    color: colors.accent.red,
    fontSize: 13,
    flex: 1,
    fontWeight: '600',
  },
  timeline: {
    marginTop: 10,
  },
  timelineRow: {
    flexDirection: 'row',
    minHeight: 50,
  },
  timelineRail: {
    width: 26,
    alignItems: 'center',
    marginRight: 10,
  },
  stepCircle: {
    width: 22,
    height: 22,
    borderRadius: 11,
    backgroundColor: colors.bg.elevated,
    borderWidth: 2,
    borderColor: colors.border,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepCircleDone: {
    backgroundColor: colors.accent.green,
    borderColor: colors.accent.green,
  },
  stepCircleCurrent: {
    backgroundColor: colors.bg.primary,
    borderColor: colors.accent.blue,
    borderWidth: 3,
  },
  stepInnerDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: colors.accent.blue,
  },
  stepConnector: {
    width: 2,
    flex: 1,
    backgroundColor: colors.border,
    marginVertical: 3,
  },
  stepConnectorDone: {
    backgroundColor: colors.accent.green,
  },
  timelineContent: {
    flex: 1,
    paddingBottom: 14,
  },
  stepLabel: {
    color: colors.text.muted,
    fontSize: 14,
    fontWeight: '600',
  },
  stepLabelActive: {
    color: colors.text.primary,
  },
  stepDate: {
    color: colors.text.secondary,
    fontSize: 12,
    marginTop: 3,
  },
  remarksText: {
    color: colors.text.secondary,
    fontSize: 14,
    lineHeight: 20,
  },
  duplicateCard: {
    borderColor: hexToRgba(colors.accent.yellow, 0.45),
  },
  duplicateTitle: {
    color: colors.accent.yellow,
    fontSize: 16,
    fontWeight: '700',
  },
  duplicateText: {
    color: colors.text.secondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 10,
  },
  duplicateLinkButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
  },
  duplicateLinkText: {
    color: colors.accent.yellow,
    fontSize: 13,
    fontWeight: '700',
  },
})
