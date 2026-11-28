import React, { useState } from 'react'
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { Ionicons } from '@expo/vector-icons'
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AuthStackParamList } from '../../navigation/types'
import { extractApiError } from '../../services/api'
import { logout, register } from '../../services/auth'
import { colors } from '../../utils/colors'
import {
  validateEmail,
  validateIndianPhone,
  validateName,
  validatePassword,
} from '../../utils/validators'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>

export default function RegisterScreen({ navigation }: Props) {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const handleRegister = async () => {
    setError(null)

    const nameErr = validateName(name)
    if (nameErr) {
      setError(nameErr)
      return
    }

    const emailErr = validateEmail(email)
    if (emailErr) {
      setError(emailErr)
      return
    }

    if (phone.trim()) {
      const phoneErr = validateIndianPhone(phone)
      if (phoneErr) {
        setError(phoneErr)
        return
      }
    }

    const passErr = validatePassword(password)
    if (passErr) {
      setError(passErr)
      return
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.')
      return
    }

    setLoading(true)
    try {
      await register({
        name: name.trim(),
        email: email.trim(),
        password,
        phone: phone.trim() || undefined,
      })
      await logout()

      Alert.alert(
        'Registration Successful',
        'Your CivicEye AI account has been created. Please sign in to continue.',
        [
          {
            text: 'Go to Login',
            onPress: () =>
              navigation.navigate('Login', { registeredEmail: email.trim() }),
          },
        ]
      )
    } catch (err) {
      const msg = extractApiError(err, 'Unable to create account. Please try again.')
      setError(msg)
      Alert.alert('Registration Failed', msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <TouchableOpacity
            activeOpacity={0.75}
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Ionicons name="arrow-back" size={22} color={colors.text.primary} />
            <Text style={styles.backText}>Back to Login</Text>
          </TouchableOpacity>

          <View style={styles.header}>
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>
              Join CivicEye AI to report and track public infrastructure issues
            </Text>
          </View>

          <Card style={styles.card}>
            <Input
              label="Full Name"
              placeholder="Enter your full name"
              value={name}
              onChangeText={t => {
                setName(t)
                if (error) setError(null)
              }}
              autoCapitalize="words"
            />

            <Input
              label="Email Address"
              placeholder="you@example.com"
              value={email}
              onChangeText={t => {
                setEmail(t)
                if (error) setError(null)
              }}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Input
              label="Phone Number (Optional)"
              placeholder="10-digit mobile number"
              value={phone}
              onChangeText={t => {
                setPhone(t)
                if (error) setError(null)
              }}
              keyboardType="phone-pad"
            />

            <Input
              label="Password"
              placeholder="Minimum 6 characters"
              value={password}
              onChangeText={t => {
                setPassword(t)
                if (error) setError(null)
              }}
              secureTextEntry
            />

            <Input
              label="Confirm Password"
              placeholder="Re-enter your password"
              value={confirmPassword}
              onChangeText={t => {
                setConfirmPassword(t)
                if (error) setError(null)
              }}
              secureTextEntry
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Button
              title="Create Account"
              onPress={handleRegister}
              loading={loading}
              style={styles.submitButton}
            />
          </Card>

          <View style={styles.footer}>
            <Text style={styles.footerText}>Already registered? </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => navigation.navigate('Login')}
            >
              <Text style={styles.loginLink}>Sign In</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  )
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.bg.primary,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    padding: 20,
    paddingBottom: 32,
  },
  backButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
    alignSelf: 'flex-start',
  },
  backText: {
    color: colors.text.secondary,
    fontSize: 14,
    fontWeight: '600',
  },
  header: {
    marginBottom: 20,
  },
  title: {
    color: colors.text.primary,
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    color: colors.text.secondary,
    fontSize: 14,
    marginTop: 6,
    lineHeight: 20,
  },
  card: {
    padding: 20,
  },
  errorText: {
    color: colors.accent.red,
    fontSize: 13,
    marginBottom: 12,
    fontWeight: '500',
  },
  submitButton: {
    marginTop: 4,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },
  footerText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  loginLink: {
    color: colors.accent.blue,
    fontSize: 14,
    fontWeight: '700',
  },
})
