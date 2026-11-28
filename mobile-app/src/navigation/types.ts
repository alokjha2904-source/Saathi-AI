import { NavigatorScreenParams } from '@react-navigation/native'
import { Report } from '../services/reports'

export type AuthStackParamList = {
  Login: { registeredEmail?: string } | undefined
  Register: undefined
}

export type MainTabParamList = {
  Home: undefined
  Report: undefined
  MyReports: undefined
  Alerts: undefined
  Profile: undefined
}

export type RootStackParamList = {
  Auth: NavigatorScreenParams<AuthStackParamList>
  Main: NavigatorScreenParams<MainTabParamList>
  ReportDetail: { id: string; report?: Report }
}
