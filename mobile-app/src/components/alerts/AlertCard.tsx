import React from 'react'
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { CATEGORIES, colors } from '../../utils/colors'
import { Report } from '../../services/reports'
import RiskBadge from '../ui/RiskBadge'
import StatusBadge from '../ui/StatusBadge'

export default function AlertCard({
  report,
  onPress,
}: {
  report: Report
  onPress: () => void
}) {
  const cat = CATEGORIES.find(c => c.id === report.category)
  const dist =
    typeof report.distance === 'number'
      ? `${(report.distance / 1000).toFixed(1)} km away`
      : ''

  return (
    <TouchableOpacity activeOpacity={0.75} onPress={onPress} style={styles.card}>
      <Text style={styles.emoji}>{cat?.emoji || '📍'}</Text>
      <View style={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.title} numberOfLines={1}>
            {cat?.label || report.category}
          </Text>
          <RiskBadge level={report.risk_category} />
        </View>
        <View style={styles.metaRow}>
          <StatusBadge status={report.status} />
          {dist ? <Text style={styles.distance}>{dist}</Text> : null}
        </View>
        {report.address ? (
          <Text style={styles.address} numberOfLines={1}>
            {report.address}
          </Text>
        ) : null}
      </View>
      <Ionicons name="chevron-forward" size={18} color={colors.text.muted} />
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: colors.border,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emoji: {
    fontSize: 32,
    marginRight: 14,
  },
  content: {
    flex: 1,
    marginRight: 8,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  title: {
    color: colors.text.primary,
    fontWeight: '700',
    fontSize: 15,
    flexShrink: 1,
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  distance: {
    color: colors.text.muted,
    fontSize: 12,
  },
  address: {
    color: colors.text.muted,
    fontSize: 12,
    marginTop: 5,
  },
})
