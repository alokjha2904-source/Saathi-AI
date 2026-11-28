import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, hexToRgba } from '../../utils/colors'

const statusConfig: Record<string, { label: string; bg: string; text: string }> = {
  reported: {
    label: 'Reported',
    bg: hexToRgba(colors.accent.blue, 0.19),
    text: colors.accent.blue,
  },
  submitted: {
    label: 'Reported',
    bg: hexToRgba(colors.accent.blue, 0.19),
    text: colors.accent.blue,
  },
  under_verification: {
    label: 'Verifying',
    bg: hexToRgba(colors.accent.purple, 0.19),
    text: colors.accent.purple,
  },
  acknowledged: {
    label: 'Verifying',
    bg: hexToRgba(colors.accent.purple, 0.19),
    text: colors.accent.purple,
  },
  assigned: {
    label: 'Assigned',
    bg: hexToRgba(colors.accent.cyan, 0.19),
    text: colors.accent.cyan,
  },
  in_progress: {
    label: 'In Progress',
    bg: hexToRgba(colors.accent.yellow, 0.19),
    text: colors.accent.yellow,
  },
  pending_verification: {
    label: 'In Progress',
    bg: hexToRgba(colors.accent.yellow, 0.19),
    text: colors.accent.yellow,
  },
  resolved: {
    label: 'Resolved',
    bg: hexToRgba(colors.accent.green, 0.19),
    text: colors.accent.green,
  },
  rejected: {
    label: 'Rejected',
    bg: hexToRgba(colors.accent.gray, 0.19),
    text: colors.text.light,
  },
}

export default function StatusBadge({ status }: { status: string }) {
  const normalized = (status || 'reported').toLowerCase().replace(/\s+/g, '_')
  const c = statusConfig[normalized] || statusConfig.reported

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
