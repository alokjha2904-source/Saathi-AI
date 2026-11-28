import * as Location from 'expo-location'

export interface LocationResult {
  latitude: number
  longitude: number
  address?: string
}

export async function getCurrentLocation(): Promise<LocationResult> {
  const { status } = await Location.requestForegroundPermissionsAsync()
  if (status !== 'granted') {
    throw new Error('Location permission denied')
  }

  const location = await Location.getCurrentPositionAsync({
    accuracy: Location.Accuracy.High,
  })
  const { latitude, longitude } = location.coords

  // Try reverse geocoding
  try {
    const [geocode] = await Location.reverseGeocodeAsync({ latitude, longitude })
    if (geocode) {
      const address = [geocode.street, geocode.district, geocode.city]
        .filter(Boolean)
        .join(', ')
      return { latitude, longitude, address: address || undefined }
    }
    return { latitude, longitude }
  } catch {
    return { latitude, longitude }
  }
}
