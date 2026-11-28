import React, { useCallback, useEffect, useMemo, useState } from 'react'
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { BottomTabScreenProps } from '@react-navigation/bottom-tabs'
import * as ImagePicker from 'expo-image-picker'
import { Ionicons } from '@expo/vector-icons'
import { MainTabParamList } from '../../navigation/types'
import { extractApiError } from '../../services/api'
import { getCurrentLocation, LocationResult } from '../../services/location'
import { analyzeImage, AnalyzeImageResponse, submitReport } from '../../services/reports'
import { CATEGORIES, colors, hexToRgba } from '../../utils/colors'
import {
  calculateEstimatedRisk,
  normalizeConfidencePercent,
  suggestCategoryFromDetections,
} from '../../utils/riskCalculator'
import Button from '../../components/ui/Button'
import Card from '../../components/ui/Card'
import Input from '../../components/ui/Input'
import LoadingOverlay from '../../components/ui/LoadingOverlay'
import RiskBadge from '../../components/ui/RiskBadge'
import CategoryPicker from '../../components/report/CategoryPicker'
import RiskScoreCard from '../../components/report/RiskScoreCard'

type Props = BottomTabScreenProps<MainTabParamList, 'Report'>

const STEP_LABELS = ['Photo & AI', 'Details', 'Location', 'Submit']

export default function ReportScreen({ navigation }: Props) {
  const [currentStep, setCurrentStep] = useState<number>(1)
  const [selectedImage, setSelectedImage] = useState<string | null>(null)
  const [category, setCategory] = useState<string>('')
  const [description, setDescription] = useState<string>('')
  const [location, setLocation] = useState<LocationResult | null>(null)
  const [locationLoading, setLocationLoading] = useState<boolean>(false)
  const [locationError, setLocationError] = useState<string | null>(null)
  const [aiResult, setAiResult] = useState<AnalyzeImageResponse | null>(null)
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false)
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false)

  const fetchLocation = useCallback(async (showAlertOnError = false) => {
    setLocationLoading(true)
    setLocationError(null)
    try {
      const loc = await getCurrentLocation()
      setLocation(loc)
    } catch (err) {
      const msg = extractApiError(err, 'Unable to fetch GPS location.')
      setLocationError(msg)
      if (showAlertOnError) {
        Alert.alert('Location Error', msg, [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open Settings', onPress: () => Linking.openSettings() },
        ])
      }
    } finally {
      setLocationLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchLocation(false)
  }, [fetchLocation])

  const handleTakePhoto = async () => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync()
      if (perm.status !== 'granted') {
        Alert.alert(
          'Camera Permission Needed',
          'CivicEye AI needs camera access to photograph infrastructure issues.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        )
        return
      }

      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.85,
      })

      if (!result.canceled && result.assets?.[0]?.uri) {
        setSelectedImage(result.assets[0].uri)
        setAiResult(null)
      }
    } catch (err) {
      Alert.alert('Camera Error', extractApiError(err, 'Unable to open camera.'))
    }
  }

  const handleUploadPhoto = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync()
      if (perm.status !== 'granted') {
        Alert.alert(
          'Gallery Permission Needed',
          'CivicEye AI needs photo library access to upload issue photos.',
          [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Open Settings', onPress: () => Linking.openSettings() },
          ]
        )
        return
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ImagePicker.MediaTypeOptions.Images,
        allowsEditing: true,
        aspect: [4, 3],
        quality: 0.85,
      })

      if (!result.canceled && result.assets?.[0]?.uri) {
        setSelectedImage(result.assets[0].uri)
        setAiResult(null)
      }
    } catch (err) {
      Alert.alert('Upload Error', extractApiError(err, 'Unable to pick photo from library.'))
    }
  }

  const handleAnalyzeWithAI = async () => {
    if (!selectedImage) {
      Alert.alert('No Image Selected', 'Please capture or upload a photo first.')
      return
    }

    setIsAnalyzing(true)
    try {
      const result = await analyzeImage(selectedImage, category || undefined)
      setAiResult(result)

      const detections = Array.isArray(result.detections) ? result.detections : []
      const suggested = suggestCategoryFromDetections(
        detections,
        (result.suggested_category ?? result.category) as string | undefined
      )
      if (suggested) {
        setCategory(suggested)
      }
    } catch (err) {
      Alert.alert(
        'AI Analysis Failed',
        extractApiError(err, 'Could not analyze image right now. You can still continue manually.')
      )
    } finally {
      setIsAnalyzing(false)
    }
  }

  const detections = useMemo(
    () => (Array.isArray(aiResult?.detections) ? aiResult.detections : []),
    [aiResult]
  )

  const aiMode = String(aiResult?.mode ?? aiResult?.ai_mode ?? '').toLowerCase()
  const isDemoMode = aiMode.includes('demo')

  const suggestedCategoryId = useMemo(
    () =>
      suggestCategoryFromDetections(
        detections,
        (aiResult?.suggested_category ?? aiResult?.category) as string | undefined
      ),
    [aiResult, detections]
  )

  const suggestedCategoryObj = CATEGORIES.find(c => c.id === suggestedCategoryId)
  const selectedCategoryObj = CATEGORIES.find(c => c.id === category)

  const riskPreview = useMemo(
    () =>
      calculateEstimatedRisk({
        category: category || 'road_damage',
        description,
        detections,
        hasLocation: Boolean(location),
      }),
    [category, description, detections, location]
  )

  const handleContinueFromStep1 = () => {
    if (!selectedImage) {
      Alert.alert('Photo Required', 'Please take or upload a photo before continuing.')
      return
    }
    if (!category && suggestedCategoryId) {
      setCategory(suggestedCategoryId)
    }
    setCurrentStep(2)
  }

  const handleContinueFromStep2 = () => {
    if (!category) {
      Alert.alert('Category Required', 'Please select an issue category to proceed.')
      return
    }
    setCurrentStep(3)
  }

  const handleContinueFromStep3 = () => {
    if (!location) {
      Alert.alert('Location Required', 'Please capture your GPS coordinates before submitting.')
      return
    }
    setCurrentStep(4)
  }

  const resetForm = () => {
    setCurrentStep(1)
    setSelectedImage(null)
    setCategory('')
    setDescription('')
    setAiResult(null)
  }

  const handleSubmit = async () => {
    if (!selectedImage || !category || !location) {
      Alert.alert('Incomplete Report', 'Please complete all required steps before submitting.')
      return
    }

    setIsSubmitting(true)
    try {
      const formData = new FormData()
      const filename = selectedImage.split('/').pop() || 'issue.jpg'
      const match = /\.(\w+)$/.exec(filename)
      const ext = match ? match[1].toLowerCase() : 'jpeg'
      const mimeSubtype = ext === 'jpg' ? 'jpeg' : ext

      formData.append('image', {
        uri: selectedImage,
        name: filename,
        type: `image/${mimeSubtype}`,
      } as unknown as Blob)
      formData.append('category', category)
      if (description.trim()) {
        formData.append('description', description.trim())
      }
      formData.append('latitude', String(location.latitude))
      formData.append('longitude', String(location.longitude))
      if (location.address) {
        formData.append('address', location.address)
      }

      const createdReport = await submitReport(formData)
      resetForm()

      Alert.alert(
        'Report Submitted',
        `Report submitted! ID: ${createdReport.id}, Status: ${createdReport.status || 'Reported'}`,
        [
          {
            text: 'OK',
            onPress: () => navigation.navigate('MyReports'),
          },
        ]
      )
    } catch (err) {
      Alert.alert('Submission Error', extractApiError(err, 'Failed to submit your report.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <SafeAreaView style={styles.safeArea}>
      <LoadingOverlay visible={isSubmitting} message="Submitting report..." />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.header}>
            <Text style={styles.title}>Report Infrastructure Issue</Text>
            <Text style={styles.stepSubtitle}>
              Step {currentStep} of 4 · {STEP_LABELS[currentStep - 1]}
            </Text>
          </View>

          <View style={styles.progressRow}>
            {[1, 2, 3, 4].map(step => {
              const isActive = step === currentStep
              const isCompleted = step < currentStep
              return (
                <View key={step} style={styles.progressItem}>
                  <View
                    style={[
                      styles.progressDot,
                      isActive && styles.progressDotActive,
                      isCompleted && styles.progressDotDone,
                    ]}
                  />
                  {step < 4 ? (
                    <View
                      style={[
                        styles.progressLine,
                        isCompleted && styles.progressLineDone,
                      ]}
                    />
                  ) : null}
                </View>
              )
            })}
          </View>

          {currentStep === 1 ? (
            <View style={styles.stepContainer}>
              <Card>
                <Text style={styles.cardHeading}>1. Capture or Upload Evidence</Text>
                <Text style={styles.cardDescription}>
                  Take a clear photo of the hazard so AI and municipal engineers can verify it quickly.
                </Text>

                <View style={styles.photoActionsRow}>
                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={handleTakePhoto}
                    style={styles.photoActionBox}
                  >
                    <Text style={styles.photoActionEmoji}>📸</Text>
                    <Text style={styles.photoActionLabel}>Take Photo</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    activeOpacity={0.75}
                    onPress={handleUploadPhoto}
                    style={styles.photoActionBox}
                  >
                    <Text style={styles.photoActionEmoji}>🖼️</Text>
                    <Text style={styles.photoActionLabel}>Upload Photo</Text>
                  </TouchableOpacity>
                </View>

                {selectedImage ? (
                  <View style={styles.previewSection}>
                    <Image source={{ uri: selectedImage }} style={styles.thumbnail} />

                    <Button
                      title={isAnalyzing ? 'Analyzing image...' : 'Analyze with AI'}
                      onPress={handleAnalyzeWithAI}
                      loading={isAnalyzing}
                      disabled={isAnalyzing}
                      icon={
                        !isAnalyzing ? (
                          <Ionicons name="sparkles" size={18} color={colors.text.primary} />
                        ) : undefined
                      }
                      style={styles.analyzeButton}
                    />

                    {isAnalyzing ? (
                      <View style={styles.analyzingRow}>
                        <ActivityIndicator size="small" color={colors.accent.cyan} />
                        <Text style={styles.analyzingText}>Analyzing image...</Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </Card>

              {aiResult ? (
                <Card style={styles.aiPanel}>
                  <View style={styles.aiHeader}>
                    <Text style={styles.aiTitle}>AI Detection Results</Text>
                    {isDemoMode ? (
                      <View style={styles.demoBadge}>
                        <Text style={styles.demoBadgeText}>⚠ Demo Mode</Text>
                      </View>
                    ) : (
                      <View style={styles.liveBadge}>
                        <Text style={styles.liveBadgeText}>● Live AI</Text>
                      </View>
                    )}
                  </View>

                  <Text style={styles.detectionCount}>
                    Detections found: {detections.length}
                  </Text>

                  {detections.length > 0 ? (
                    detections.map((det, index) => {
                      const label = String(
                        det.label ?? det.class_name ?? det.name ?? 'Infrastructure Issue'
                      )
                      const conf = normalizeConfidencePercent(det.confidence ?? det.score)
                      return (
                        <View key={`${label}-${index}`} style={styles.detectionRow}>
                          <Text style={styles.detectionLabel}>{label}</Text>
                          <Text style={styles.detectionConf}>{conf}% confidence</Text>
                        </View>
                      )
                    })
                  ) : (
                    <Text style={styles.noDetectionsText}>
                      No specific hazard bounding boxes returned. Please choose category manually.
                    </Text>
                  )}

                  {suggestedCategoryObj ? (
                    <View style={styles.suggestedBox}>
                      <Text style={styles.suggestedLabel}>Suggested Category:</Text>
                      <Text style={styles.suggestedValue}>
                        {suggestedCategoryObj.emoji} {suggestedCategoryObj.label}
                      </Text>
                    </View>
                  ) : null}
                </Card>
              ) : null}

              {selectedImage ? (
                <Button
                  title={aiResult ? 'Continue' : 'Skip AI & Continue'}
                  onPress={handleContinueFromStep1}
                  variant={aiResult ? 'primary' : 'secondary'}
                  style={styles.nextButton}
                />
              ) : null}
            </View>
          ) : null}

          {currentStep === 2 ? (
            <View style={styles.stepContainer}>
              <Card>
                <Text style={styles.cardHeading}>2. Issue Details</Text>
                <CategoryPicker selected={category} onSelect={setCategory} />

                <View style={styles.descriptionWrap}>
                  <Input
                    label="Description (Optional)"
                    placeholder="Describe the issue..."
                    value={description}
                    onChangeText={setDescription}
                    multiline
                    numberOfLines={4}
                    autoCapitalize="sentences"
                  />
                </View>
              </Card>

              <View style={styles.navButtonsRow}>
                <Button
                  title="Back"
                  variant="secondary"
                  onPress={() => setCurrentStep(1)}
                  style={styles.navHalfButton}
                />
                <Button
                  title="Next"
                  onPress={handleContinueFromStep2}
                  style={styles.navHalfButton}
                />
              </View>
            </View>
          ) : null}

          {currentStep === 3 ? (
            <View style={styles.stepContainer}>
              <Card>
                <Text style={styles.cardHeading}>3. GPS Location & Risk Preview</Text>

                {locationLoading ? (
                  <View style={styles.locationLoadingBox}>
                    <ActivityIndicator size="small" color={colors.accent.blue} />
                    <Text style={styles.locationFetchingText}>📍 Fetching location...</Text>
                  </View>
                ) : location ? (
                  <View style={styles.locationInfoBox}>
                    <View style={styles.coordRow}>
                      <Text style={styles.coordLabel}>Latitude</Text>
                      <Text style={styles.coordValue}>{location.latitude.toFixed(6)}</Text>
                    </View>
                    <View style={styles.coordRow}>
                      <Text style={styles.coordLabel}>Longitude</Text>
                      <Text style={styles.coordValue}>{location.longitude.toFixed(6)}</Text>
                    </View>
                    <View style={styles.addressBox}>
                      <Text style={styles.coordLabel}>Detected Address</Text>
                      <Text style={styles.addressValue}>
                        {location.address || 'Coordinates captured (address unavailable)'}
                      </Text>
                    </View>
                  </View>
                ) : (
                  <View style={styles.locationErrorBox}>
                    <Text style={styles.locationErrorText}>
                      {locationError || 'Unable to obtain GPS coordinates.'}
                    </Text>
                  </View>
                )}

                <Button
                  title="🔄 Refresh Location"
                  variant="secondary"
                  onPress={() => fetchLocation(true)}
                  loading={locationLoading}
                  style={styles.refreshLocationButton}
                />
              </Card>

              <View style={styles.riskPreviewWrap}>
                <Text style={styles.previewLabel}>Estimated Risk Assessment</Text>
                <RiskScoreCard
                  score={riskPreview.score}
                  category={riskPreview.category}
                  factors={riskPreview.factors}
                  recommendedAction={riskPreview.recommendedAction}
                />
              </View>

              <View style={styles.navButtonsRow}>
                <Button
                  title="Back"
                  variant="secondary"
                  onPress={() => setCurrentStep(2)}
                  style={styles.navHalfButton}
                />
                <Button
                  title="Review & Submit"
                  onPress={handleContinueFromStep3}
                  style={styles.navHalfButton}
                />
              </View>
            </View>
          ) : null}

          {currentStep === 4 ? (
            <View style={styles.stepContainer}>
              <Card>
                <Text style={styles.cardHeading}>4. Review & Submit Report</Text>

                <View style={styles.summaryTop}>
                  {selectedImage ? (
                    <Image source={{ uri: selectedImage }} style={styles.summaryThumb} />
                  ) : null}
                  <View style={styles.summaryMeta}>
                    <Text style={styles.summaryCategory}>
                      {selectedCategoryObj?.emoji || '📍'}{' '}
                      {selectedCategoryObj?.label || category}
                    </Text>
                    <View style={styles.summaryRiskRow}>
                      <Text style={styles.summaryRiskLabel}>Est. Risk:</Text>
                      <RiskBadge level={riskPreview.category} />
                      <Text style={styles.summaryScoreText}>({riskPreview.score}/100)</Text>
                    </View>
                    <Text style={styles.summaryAddress} numberOfLines={2}>
                      📍{' '}
                      {location?.address ||
                        `${location?.latitude.toFixed(4)}, ${location?.longitude.toFixed(4)}`}
                    </Text>
                  </View>
                </View>

                <View style={styles.summaryBlock}>
                  <Text style={styles.summaryBlockTitle}>Description</Text>
                  <Text style={styles.summaryBlockValue}>
                    {description.trim() || 'No additional description provided.'}
                  </Text>
                </View>

                <View style={styles.summaryBlock}>
                  <Text style={styles.summaryBlockTitle}>AI Detections Summary</Text>
                  {aiResult ? (
                    <Text style={styles.summaryBlockValue}>
                      {detections.length > 0
                        ? detections
                            .map(d => {
                              const lbl = String(d.label ?? d.class_name ?? d.name ?? 'Issue')
                              const pct = normalizeConfidencePercent(d.confidence ?? d.score)
                              return `${lbl} (${pct}%)`
                            })
                            .join(', ')
                        : 'Analyzed with 0 specific hazard detections'}
                      {isDemoMode ? ' · Demo Mode' : ''}
                    </Text>
                  ) : (
                    <Text style={styles.summaryBlockValue}>
                      Submitted for server-side AI verification upon upload.
                    </Text>
                  )}
                </View>
              </Card>

              <Button
                title="Submit Report"
                onPress={handleSubmit}
                loading={isSubmitting}
                style={styles.submitButton}
              />

              <Button
                title="Back to Location"
                variant="secondary"
                onPress={() => setCurrentStep(3)}
                disabled={isSubmitting}
              />
            </View>
          ) : null}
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
    padding: 16,
    paddingBottom: 32,
  },
  header: {
    marginBottom: 14,
  },
  title: {
    color: colors.text.primary,
    fontSize: 22,
    fontWeight: '800',
  },
  stepSubtitle: {
    color: colors.text.secondary,
    fontSize: 13,
    marginTop: 4,
  },
  progressRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  progressItem: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  progressDot: {
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: colors.bg.elevated,
    borderWidth: 2,
    borderColor: colors.border,
  },
  progressDotActive: {
    backgroundColor: colors.accent.blue,
    borderColor: colors.accent.blue,
    width: 14,
    height: 14,
    borderRadius: 7,
  },
  progressDotDone: {
    backgroundColor: colors.accent.cyan,
    borderColor: colors.accent.cyan,
  },
  progressLine: {
    width: 44,
    height: 2,
    backgroundColor: colors.border,
    marginHorizontal: 6,
  },
  progressLineDone: {
    backgroundColor: colors.accent.cyan,
  },
  stepContainer: {
    gap: 14,
  },
  cardHeading: {
    color: colors.text.primary,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 6,
  },
  cardDescription: {
    color: colors.text.secondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: 16,
  },
  photoActionsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  photoActionBox: {
    flex: 1,
    backgroundColor: colors.bg.elevated,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.border,
    paddingVertical: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  photoActionEmoji: {
    fontSize: 30,
    marginBottom: 8,
  },
  photoActionLabel: {
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '700',
  },
  previewSection: {
    marginTop: 18,
    alignItems: 'center',
  },
  thumbnail: {
    width: 200,
    height: 200,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
    backgroundColor: colors.bg.elevated,
  },
  analyzeButton: {
    width: '100%',
  },
  analyzingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 12,
  },
  analyzingText: {
    color: colors.accent.cyan,
    fontSize: 13,
    fontWeight: '600',
  },
  aiPanel: {
    gap: 10,
  },
  aiHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  aiTitle: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  demoBadge: {
    backgroundColor: hexToRgba(colors.accent.yellow, 0.2),
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: hexToRgba(colors.accent.yellow, 0.45),
  },
  demoBadgeText: {
    color: colors.accent.yellow,
    fontSize: 11,
    fontWeight: '700',
  },
  liveBadge: {
    backgroundColor: hexToRgba(colors.accent.green, 0.2),
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 16,
  },
  liveBadgeText: {
    color: colors.accent.green,
    fontSize: 11,
    fontWeight: '700',
  },
  detectionCount: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
  },
  detectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  detectionLabel: {
    color: colors.text.primary,
    fontSize: 14,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  detectionConf: {
    color: colors.accent.cyan,
    fontSize: 13,
    fontWeight: '700',
  },
  noDetectionsText: {
    color: colors.text.muted,
    fontSize: 13,
  },
  suggestedBox: {
    marginTop: 4,
    backgroundColor: colors.bg.elevated,
    borderRadius: 10,
    padding: 10,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  suggestedLabel: {
    color: colors.text.secondary,
    fontSize: 13,
  },
  suggestedValue: {
    color: colors.accent.blue,
    fontSize: 13,
    fontWeight: '700',
  },
  nextButton: {
    marginTop: 4,
  },
  descriptionWrap: {
    marginTop: 18,
  },
  navButtonsRow: {
    flexDirection: 'row',
    gap: 12,
  },
  navHalfButton: {
    flex: 1,
  },
  locationLoadingBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 14,
  },
  locationFetchingText: {
    color: colors.text.secondary,
    fontSize: 14,
  },
  locationInfoBox: {
    backgroundColor: colors.bg.elevated,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    gap: 8,
    marginTop: 6,
  },
  coordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  coordLabel: {
    color: colors.text.muted,
    fontSize: 12,
    fontWeight: '600',
  },
  coordValue: {
    color: colors.text.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  addressBox: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 8,
    gap: 4,
  },
  addressValue: {
    color: colors.text.primary,
    fontSize: 13,
    lineHeight: 18,
  },
  locationErrorBox: {
    backgroundColor: hexToRgba(colors.accent.red, 0.14),
    borderRadius: 12,
    padding: 12,
    marginTop: 6,
  },
  locationErrorText: {
    color: colors.accent.red,
    fontSize: 13,
  },
  refreshLocationButton: {
    marginTop: 14,
  },
  riskPreviewWrap: {
    gap: 8,
  },
  previewLabel: {
    color: colors.text.secondary,
    fontSize: 13,
    fontWeight: '600',
  },
  summaryTop: {
    flexDirection: 'row',
    gap: 14,
    marginTop: 6,
    marginBottom: 14,
  },
  summaryThumb: {
    width: 88,
    height: 88,
    borderRadius: 12,
    backgroundColor: colors.bg.elevated,
  },
  summaryMeta: {
    flex: 1,
    justifyContent: 'center',
    gap: 6,
  },
  summaryCategory: {
    color: colors.text.primary,
    fontSize: 16,
    fontWeight: '700',
  },
  summaryRiskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  summaryRiskLabel: {
    color: colors.text.muted,
    fontSize: 12,
  },
  summaryScoreText: {
    color: colors.text.secondary,
    fontSize: 12,
    fontWeight: '600',
  },
  summaryAddress: {
    color: colors.text.secondary,
    fontSize: 12,
  },
  summaryBlock: {
    backgroundColor: colors.bg.elevated,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 10,
  },
  summaryBlockTitle: {
    color: colors.text.muted,
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 4,
  },
  summaryBlockValue: {
    color: colors.text.primary,
    fontSize: 13,
    lineHeight: 19,
  },
  submitButton: {
    width: '100%',
  },
})
