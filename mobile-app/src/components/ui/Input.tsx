import React, { useState } from 'react'
import {
  KeyboardTypeOptions,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  ViewStyle,
} from 'react-native'
import { Ionicons } from '@expo/vector-icons'
import { colors } from '../../utils/colors'

interface Props {
  label?: string
  placeholder?: string
  value: string
  onChangeText: (t: string) => void
  secureTextEntry?: boolean
  multiline?: boolean
  numberOfLines?: number
  keyboardType?: KeyboardTypeOptions
  autoCapitalize?: 'none' | 'sentences' | 'words' | 'characters'
  style?: ViewStyle
  error?: string
  editable?: boolean
}

export default function Input({
  label,
  placeholder,
  value,
  onChangeText,
  secureTextEntry,
  multiline,
  numberOfLines,
  keyboardType,
  autoCapitalize = 'none',
  style,
  error,
  editable = true,
}: Props) {
  const [show, setShow] = useState(false)

  return (
    <View style={[styles.container, style]}>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <View style={styles.inputWrapper}>
        <TextInput
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={colors.text.muted}
          secureTextEntry={Boolean(secureTextEntry && !show)}
          multiline={multiline}
          numberOfLines={numberOfLines}
          keyboardType={keyboardType}
          autoCapitalize={autoCapitalize}
          editable={editable}
          style={[
            styles.input,
            {
              borderColor: error ? colors.accent.red : colors.border,
              minHeight: multiline ? (numberOfLines || 3) * 24 : undefined,
              textAlignVertical: multiline ? 'top' : 'center',
              paddingRight: secureTextEntry ? 44 : 14,
            },
          ]}
        />
        {secureTextEntry ? (
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => setShow(prev => !prev)}
            style={styles.eyeButton}
            accessibilityLabel={show ? 'Hide password' : 'Show password'}
          >
            <Ionicons name={show ? 'eye-off' : 'eye'} size={20} color={colors.text.muted} />
          </TouchableOpacity>
        ) : null}
      </View>
      {error ? <Text style={styles.errorText}>{error}</Text> : null}
    </View>
  )
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 16,
  },
  label: {
    color: colors.text.secondary,
    marginBottom: 6,
    fontSize: 14,
    fontWeight: '500',
  },
  inputWrapper: {
    position: 'relative',
  },
  input: {
    backgroundColor: colors.bg.input,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: colors.text.primary,
    fontSize: 15,
  },
  eyeButton: {
    position: 'absolute',
    right: 12,
    top: 13,
  },
  errorText: {
    color: colors.accent.red,
    fontSize: 12,
    marginTop: 4,
  },
})
