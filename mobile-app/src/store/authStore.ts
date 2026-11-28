import { create } from 'zustand'
import { User } from '../services/auth'

interface AuthState {
  token: string | null
  user: User | null
  isLoading: boolean
  setAuth: (token: string, user: User) => void
  updateUser: (user: User) => void
  logout: () => void
  setLoading: (v: boolean) => void
}

export const useAuthStore = create<AuthState>(set => ({
  token: null,
  user: null,
  isLoading: true,
  setAuth: (token, user) => set({ token, user }),
  updateUser: user => set({ user }),
  logout: () => set({ token: null, user: null }),
  setLoading: isLoading => set({ isLoading }),
}))
