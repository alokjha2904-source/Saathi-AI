import React from 'react'
import { StyleSheet, View, ViewStyle } from 'react-native'
import { colors } from '../../utils/colors'

interface Props {
  children: React.ReactNode
  style?: ViewStyle
}

export default function Card({ children, style }: Props) {
  return <View style={[styles.card, style]}>{children}</View>
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.bg.card,
    borderRadius: 16,
    padding: 16,
    borderWidth: 1,
    borderColor: colors.border,
  },
})
