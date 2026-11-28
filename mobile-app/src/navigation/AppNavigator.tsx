import React, { useEffect } from 'react'
import { NavigationContainer } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { ActivityIndicator, StyleSheet, View } from 'react-native'
import { useAuthStore } from '../store/authStore'
import { getStoredAuth } from '../services/auth'
import AuthNavigator from './AuthNavigator'
import TabNavigator from './TabNavigator'
import ReportDetailScreen from '../screens/tracking/ReportDetailScreen'
import { colors } from '../utils/colors'
import { RootStackParamList } from './types'

const Stack = createNativeStackNavigator<RootStackParamList>()

export default function AppNavigator() {
  const { token, isLoading, setAuth, setLoading } = useAuthStore()

  useEffect(() => {
    getStoredAuth()
      .then(({ token: storedToken, user }) => {
        if (storedToken && user) {
          setAuth(storedToken, user)
        }
        setLoading(false)
      })
      .catch(() => setLoading(false))
  }, [setAuth, setLoading])

  if (isLoading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={colors.accent.blue} />
      </View>
    )
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {!token ? (
          <Stack.Screen name="Auth" component={AuthNavigator} />
        ) : (
          <>
            <Stack.Screen name="Main" component={TabNavigator} />
            <Stack.Screen
              name="ReportDetail"
              component={ReportDetailScreen}
              options={{
                headerShown: true,
                headerTitle: 'Report Details',
                headerStyle: { backgroundColor: colors.bg.card },
                headerTintColor: colors.text.primary,
                headerShadowVisible: false,
              }}
            />
          </>
        )}
      </Stack.Navigator>
    </NavigationContainer>
  )
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: colors.bg.primary,
  },
})
