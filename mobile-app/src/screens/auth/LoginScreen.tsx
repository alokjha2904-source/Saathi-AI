import React, { useEffect, useState } from 'react'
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
import { NativeStackScreenProps } from '@react-navigation/native-stack'
import { AuthStackParamList } from '../../navigation/types'
import { extractApiError } from '../../services/api'
import { login } from '../../services/auth'
import { useAuthStore } from '../../store/authStore'
import { colors } from '../../utils/colors'
import { validateEmail, validatePassword } from '../../utils/validators'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import Button from '../../components/ui/Button'

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>

export default function LoginScreen({ navigation, route }: Props) {
  const setAuth = useAuthStore(state => state.setAuth)
  const [email, setEmail] = useState(route.params?.registeredEmail ?? '')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (route.params?.registeredEmail) {
      setEmail(route.params.registeredEmail)
    }
  }, [route.params?.registeredEmail])

  const handleLogin = async () => {
    setError(null)
    const emailErr = validateEmail(email)
    if (emailErr) {
      setError(emailErr)
      return
    }
    const passErr = validatePassword(password)
    if (passErr) {
      setError(passErr)
      return
    }

    setLoading(true)
    try {
      const { token, user } = await login(email.trim(), password)
      setAuth(token, user)
    } catch (err) {
      const msg = extractApiError(err, 'Invalid email or password.')
      setError(msg)
      Alert.alert('Login Failed', msg)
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
          <View style={styles.brandSection}>
            <Text style={styles.logoEmoji}>🛡️</Text>
            <Text style={styles.title}>CivicEye AI</Text>
            <Text style={styles.subtitle}>Infrastructure Intelligence</Text>
          </View>

          <Card style={styles.card}>
            <Text style={styles.cardTitle}>Citizen Sign In</Text>

            <Input
              label="Email"
              placeholder="Enter your email"
              value={email}
              onChangeText={text => {
                setEmail(text)
                if (error) setError(null)
              }}
              keyboardType="email-address"
              autoCapitalize="none"
            />

            <Input
              label="Password"
              placeholder="Enter your password"
              value={password}
              onChangeText={text => {
                setPassword(text)
                if (error) setError(null)
              }}
              secureTextEntry
            />

            {error ? <Text style={styles.errorText}>{error}</Text> : null}

            <Button
              title="Sign In"
              onPress={handleLogin}
              loading={loading}
              style={styles.submitButton}
            />

            <Text style={styles.demoText}>Demo: admin@civiceye.in / admin123</Text>
          </Card>

          <View style={styles.footer}>
            <Text style={styles.footerPrompt}>New user? </Text>
            <TouchableOpacity
              activeOpacity={0.75}
              onPress={() => navigation.navigate('Register')}
            >
              <Text style={styles.registerLink}>Register</Text>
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
    justifyContent: 'center',
    padding: 20,
  },
  brandSection: {
    alignItems: 'center',
    marginBottom: 28,
  },
  logoEmoji: {
    fontSize: 52,
    marginBottom: 10,
  },
  title: {
    color: colors.text.primary,
    fontSize: 32,
    fontWeight: '800',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: colors.text.secondary,
    fontSize: 15,
    marginTop: 4,
  },
  card: {
    padding: 20,
  },
  cardTitle: {
    color: colors.text.primary,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 18,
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
  demoText: {
    color: colors.text.muted,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 14,
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 24,
  },
  footerPrompt: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  registerLink: {
    color: colors.accent.blue,
    fontSize: 14,
    fontWeight: '700',
  },
})
