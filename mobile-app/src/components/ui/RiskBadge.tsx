import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, hexToRgba } from '../../utils/colors'

const riskConfig: Record<string, { label: string; bg: string; text: string }> = {
  critical: {
    label: 'Critical',
    bg: hexToRgba(colors.risk.critical, 0.19),
    text: colors.risk.critical,
  },
  high: {
    label: 'High',
    bg: hexToRgba(colors.risk.high, 0.19),
    text: colors.risk.high,
  },
  medium: {
    label: 'Medium',
    bg: hexToRgba(colors.risk.medium, 0.19),
    text: colors.risk.medium,
  },
  low: {
    label: 'Low',
    bg: hexToRgba(colors.risk.low, 0.19),
    text: colors.risk.low,
  },
}

export default function RiskBadge({ level }: { level: string }) {
  const normalized = (level || 'low').toLowerCase()
  const c = riskConfig[normalized] || riskConfig.low

  return (
    <View style={[styles.badge, { backgroundColor: c.bg }]}>
      <Text style={[styles.text, { color: c.text }]}>{c.label}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 20,
    alignSelf: 'flex-start',
  },
  text: {
    fontSize: 11,
    fontWeight: '700',
  },
})
