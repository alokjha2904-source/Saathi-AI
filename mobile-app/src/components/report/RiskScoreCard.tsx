import React from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { colors, hexToRgba } from '../../utils/colors'

interface RiskFactor {
  factor: string
  contribution: number
}

export default function RiskScoreCard({
  score,
  category,
  factors,
  recommendedAction,
}: {
  score: number
  category: string
  factors: RiskFactor[]
  recommendedAction: string
}) {
  const normalizedCategory = (category || 'low').toLowerCase() as keyof typeof colors.risk
  const riskColor = colors.risk[normalizedCategory] || colors.accent.blue

  return (
    <View style={[styles.card, { borderColor: hexToRgba(riskColor, 0.35) }]}>
      <View style={styles.header}>
        <View
          style={[
            styles.scoreCircle,
            {
              backgroundColor: hexToRgba(riskColor, 0.13),
              borderColor: riskColor,
            },
          ]}
        >
          <Text style={[styles.scoreText, { color: riskColor }]}>{score}</Text>
        </View>
        <View style={styles.headerMeta}>
          <Text style={styles.scoreLabel}>Risk Score</Text>
          <Text style={[styles.categoryText, { color: riskColor }]}>{category || 'Low'}</Text>
        </View>
      </View>

      <Text style={styles.sectionTitle}>Risk Factors:</Text>
      {factors && factors.length > 0 ? (
        factors.map((f, i) => (
          <View key={`${f.factor}-${i}`} style={styles.factorRow}>
            <Text style={styles.factorName}>{f.factor}</Text>
            <Text style={styles.factorContribution}>+{f.contribution}</Text>
          </View>
        ))
      ) : (
        <Text style={styles.emptyFactors}>Standard municipal risk profile applied.</Text>
      )}

      <View style={styles.actionBox}>
        <Text style={styles.actionLabel}>Recommended Action:</Text>
        <Text style={styles.actionText}>
          {recommendedAction || 'Pending departmental inspection and verification.'}
        </Text>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  scoreCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    borderWidth: 3,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  scoreText: {
    fontSize: 20,
    fontWeight: '800',
  },
  headerMeta: {
    flex: 1,
  },
  scoreLabel: {
    color: colors.text.muted,
    fontSize: 12,
  },
  categoryText: {
    fontSize: 20,
    fontWeight: '700',
    textTransform: 'capitalize',
    marginTop: 2,
  },
  sectionTitle: {
    color: colors.text.secondary,
    fontSize: 13,
    marginBottom: 8,
    fontWeight: '600',
  },
  factorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    gap: 12,
  },
  factorName: {
    color: colors.text.primary,
    fontSize: 13,
    flex: 1,
  },
  factorContribution: {
    color: colors.accent.blue,
    fontSize: 13,
    fontWeight: '700',
  },
  emptyFactors: {
    color: colors.text.muted,
    fontSize: 13,
    paddingVertical: 4,
  },
  actionBox: {
    marginTop: 12,
    backgroundColor: colors.bg.elevated,
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },
  actionLabel: {
    color: colors.text.muted,
    fontSize: 11,
    marginBottom: 4,
    fontWeight: '600',
  },
  actionText: {
    color: colors.text.primary,
    fontSize: 13,
    lineHeight: 19,
  },
})
