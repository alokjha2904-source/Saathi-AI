import React from 'react'
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TextStyle,
  TouchableOpacity,
  ViewStyle,
} from 'react-native'
import { colors } from '../../utils/colors'

type Variant = 'primary' | 'secondary' | 'danger' | 'ghost'

interface Props {
  title: string
  onPress: () => void
  variant?: Variant
  loading?: boolean
  disabled?: boolean
  style?: ViewStyle
  textStyle?: TextStyle
  icon?: React.ReactNode
}

const variantStyles: Record<Variant, { bg: string; text: string; border?: string }> = {
  primary: { bg: colors.accent.blue, text: colors.text.primary },
  secondary: { bg: colors.bg.elevated, text: colors.text.primary, border: colors.border },
  danger: { bg: colors.accent.red, text: colors.text.primary },
  ghost: { bg: 'transparent', text: colors.accent.blue, border: colors.accent.blue },
}

export default function Button({
  title,
  onPress,
  variant = 'primary',
  loading = false,
  disabled = false,
  style,
  textStyle,
  icon,
}: Props) {
  const s = variantStyles[variant]
  const isDisabled = disabled || loading

  return (
    <TouchableOpacity
      activeOpacity={0.75}
      onPress={onPress}
      disabled={isDisabled}
      style={[
        styles.button,
        {
          backgroundColor: s.bg,
          opacity: isDisabled ? 0.6 : 1,
          borderWidth: s.border ? 1 : 0,
          borderColor: s.border,
        },
        style,
      ]}
    >
      {loading ? (
        <ActivityIndicator color={s.text} size="small" />
      ) : (
        <>
          {icon}
          <Text style={[styles.text, { color: s.text }, textStyle]}>{title}</Text>
        </>
      )}
    </TouchableOpacity>
  )
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 20,
    alignItems: 'center',
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 8,
  },
  text: {
    fontSize: 16,
    fontWeight: '600',
  },
})
