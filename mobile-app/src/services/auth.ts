import api from './api'
import AsyncStorage from '@react-native-async-storage/async-storage'

export interface User {
  id: string
  name: string
  email: string
  phone?: string
  role: string
}

export async function login(email: string, password: string): Promise<{ token: string; user: User }> {
  const res = await api.post('/api/auth/login', { email, password })
  const { token, user } = res.data
  await AsyncStorage.setItem('civiceye_token', token)
  await AsyncStorage.setItem('civiceye_user', JSON.stringify(user))
  return { token, user }
}

export async function register(data: {
  name: string
  email: string
  password: string
  phone?: string
}): Promise<{ token: string; user: User }> {
  const res = await api.post('/api/auth/register', data)
  const { token, user } = res.data
  await AsyncStorage.setItem('civiceye_token', token)
  await AsyncStorage.setItem('civiceye_user', JSON.stringify(user))
  return { token, user }
}

export async function getProfile(): Promise<User> {
  const res = await api.get('/api/auth/profile')
  return res.data.user
}

export async function saveStoredUser(user: User): Promise<void> {
  await AsyncStorage.setItem('civiceye_user', JSON.stringify(user))
}

export async function logout(): Promise<void> {
  await AsyncStorage.multiRemove(['civiceye_token', 'civiceye_user'])
}

export async function getStoredAuth(): Promise<{ token: string | null; user: User | null }> {
  const [token, userStr] = await Promise.all([
    AsyncStorage.getItem('civiceye_token'),
    AsyncStorage.getItem('civiceye_user'),
  ])
  if (!userStr) {
    return { token, user: null }
  }
  try {
    return { token, user: JSON.parse(userStr) as User }
  } catch {
    return { token, user: null }
  }
}
