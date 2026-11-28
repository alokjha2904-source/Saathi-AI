package com.saathi.app.service

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.camera2.CameraCaptureSession
import android.hardware.camera2.CameraCharacteristics
import android.hardware.camera2.CameraDevice
import android.hardware.camera2.CameraManager
import android.hardware.camera2.CameraMetadata
import android.hardware.camera2.CaptureRequest
import android.media.MediaMetadataRetriever
import android.media.MediaRecorder
import android.os.Build
import android.os.Handler
import android.os.HandlerThread
import android.util.Log
import android.util.Size
import android.view.Surface
import androidx.core.content.ContextCompat
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.io.File

enum class RecordingType { AUDIO, VIDEO }
data class RecordingFile(
    val file: java.io.File,
    val eventId: String,
    val type: RecordingType,
    val durationMs: Long,
    val createdAt: Long
)

object EmergencyRecorder {
    private const val TAG = "EmergencyRecorder"

    private val _isRecording = MutableStateFlow(false)
    val isRecording: StateFlow<Boolean> = _isRecording.asStateFlow()

    // Audio recorder
    private var audioRecorder: MediaRecorder? = null
    private var audioStartTime = 0L
    private var activeAudioFile: File? = null

    // Video recorder
    private var videoRecorder: MediaRecorder? = null
    private var videoStartTime = 0L
    private var activeVideoFile: File? = null
    private var cameraDevice: CameraDevice? = null
    private var captureSession: CameraCaptureSession? = null
    private var cameraThread: HandlerThread? = null
    private var cameraHandler: Handler? = null

    private val _isVideoRecording = MutableStateFlow(false)
    val isVideoRecording: StateFlow<Boolean> = _isVideoRecording.asStateFlow()

    fun getRecordingsDir(context: Context): File {
        val dir = File(context.filesDir, "recordings")
        if (!dir.exists()) {
            dir.mkdirs()
        }
        return dir
    }

    fun startAudioRecording(context: Context, eventId: String): Boolean {
        synchronized(this) {
            // If already recording, do not crash or abort
            if (_isRecording.value && audioRecorder != null) {
                Log.i(TAG, "Audio recording is already active")
                return true
            }

            if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                Log.e(TAG, "RECORD_AUDIO permission not granted")
                return false
            }

            try {
                val dir = getRecordingsDir(context)
                val outputFile = File(dir, "${eventId}_audio.m4a")
                activeAudioFile = outputFile
                audioStartTime = System.currentTimeMillis()

                val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    MediaRecorder(context)
                } else {
                    @Suppress("DEPRECATION")
                    MediaRecorder()
                }

                recorder.apply {
                    setAudioSource(MediaRecorder.AudioSource.MIC)
                    setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                    setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                    setAudioEncodingBitRate(128000)
                    setAudioSamplingRate(44100)
                    setAudioChannels(1)
                    setOutputFile(outputFile.absolutePath)
                    prepare()
                    start()
                }
                audioRecorder = recorder
                _isRecording.value = true
                Log.i(TAG, "Audio recording started successfully: ${outputFile.absolutePath}")
                return true
            } catch (e: Exception) {
                Log.e(TAG, "Failed to start audio recording", e)
                try {
                    audioRecorder?.release()
                } catch (_: Exception) {}
                audioRecorder = null
                _isRecording.value = false
                return false
            }
        }
    }

    /**
     * Records actual video evidence using Camera2 API + MediaRecorder.
     * Uses the back camera in the lowest-impact resolution for background recording.
     * Does NOT require a visible preview surface (headless capture).
     */
    fun startVideoRecording(context: Context, eventId: String): Boolean {
        synchronized(this) {
            if (_isVideoRecording.value && videoRecorder != null) {
                Log.i(TAG, "Video recording is already active")
                return true
            }

            if (ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) {
                Log.w(TAG, "CAMERA permission not granted for video capture")
                return false
            }
            if (ContextCompat.checkSelfPermission(context, Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
                Log.w(TAG, "RECORD_AUDIO permission not granted for video capture")
                return false
            }

            try {
                val dir = getRecordingsDir(context)
                val videoFile = File(dir, "${eventId}_video.mp4")
                activeVideoFile = videoFile
                videoStartTime = System.currentTimeMillis()

                // Start camera handler thread
                val thread = HandlerThread("SaathiVideoCapture").apply { start() }
                cameraThread = thread
                cameraHandler = Handler(thread.looper)

                val cameraManager = context.getSystemService(Context.CAMERA_SERVICE) as CameraManager

                // Find back-facing camera
                val cameraId = findBackCamera(cameraManager)
                if (cameraId == null) {
                    Log.e(TAG, "No back camera found")
                    cleanupVideoResources()
                    return false
                }

                // Determine video size — pick a compact resolution (480p or 640x480)
                val videoSize = chooseVideoSize(cameraManager, cameraId)
                Log.i(TAG, "Video capture size: ${videoSize.width}x${videoSize.height}")

                // Configure MediaRecorder for video
                val recorder = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                    MediaRecorder(context)
                } else {
                    @Suppress("DEPRECATION")
                    MediaRecorder()
                }

                recorder.apply {
                    setAudioSource(MediaRecorder.AudioSource.MIC)
                    setVideoSource(MediaRecorder.VideoSource.SURFACE)
                    setOutputFormat(MediaRecorder.OutputFormat.MPEG_4)
                    setVideoEncoder(MediaRecorder.VideoEncoder.H264)
                    setAudioEncoder(MediaRecorder.AudioEncoder.AAC)
                    setVideoSize(videoSize.width, videoSize.height)
                    setVideoFrameRate(24)
                    setVideoEncodingBitRate(1_500_000) // 1.5 Mbps — moderate quality, low storage
                    setAudioEncodingBitRate(96000)
                    setAudioSamplingRate(44100)
                    setOrientationHint(getCameraOrientation(cameraManager, cameraId))
                    setOutputFile(videoFile.absolutePath)
                    prepare()
                }

                videoRecorder = recorder
                val recorderSurface = recorder.surface

                // Open camera and start capture session
                try {
                    cameraManager.openCamera(cameraId, object : CameraDevice.StateCallback() {
                        override fun onOpened(camera: CameraDevice) {
                            cameraDevice = camera
                            try {
                                val surfaces = listOf(recorderSurface)
                                camera.createCaptureSession(surfaces, object : CameraCaptureSession.StateCallback() {
                                    override fun onConfigured(session: CameraCaptureSession) {
                                        captureSession = session
                                        try {
                                            val captureRequest = camera.createCaptureRequest(CameraDevice.TEMPLATE_RECORD).apply {
                                                addTarget(recorderSurface)
                                                set(CaptureRequest.CONTROL_MODE, CameraMetadata.CONTROL_MODE_AUTO)
                                                set(CaptureRequest.CONTROL_AF_MODE, CaptureRequest.CONTROL_AF_MODE_CONTINUOUS_VIDEO)
                                            }
                                            session.setRepeatingRequest(captureRequest.build(), null, cameraHandler)
                                            recorder.start()
                                            _isVideoRecording.value = true
                                            Log.i(TAG, "Video recording started: ${videoFile.absolutePath}")
                                        } catch (e: Exception) {
                                            Log.e(TAG, "Failed to start repeating request / recorder", e)
                                            cleanupVideoResources()
                                        }
                                    }

                                    override fun onConfigureFailed(session: CameraCaptureSession) {
                                        Log.e(TAG, "Camera capture session configuration failed")
                                        cleanupVideoResources()
                                    }
                                }, cameraHandler)
                            } catch (e: Exception) {
                                Log.e(TAG, "Failed to create capture session", e)
                                cleanupVideoResources()
                            }
                        }

                        override fun onDisconnected(camera: CameraDevice) {
                            Log.w(TAG, "Camera disconnected")
                            cleanupVideoResources()
                        }

                        override fun onError(camera: CameraDevice, error: Int) {
                            Log.e(TAG, "Camera error: $error")
                            cleanupVideoResources()
                        }
                    }, cameraHandler)
                } catch (e: SecurityException) {
                    Log.e(TAG, "Camera access denied", e)
                    cleanupVideoResources()
                    return false
                }

                return true
            } catch (e: Exception) {
                Log.e(TAG, "Failed to start video recording", e)
                cleanupVideoResources()
                return false
            }
        }
    }

    private fun findBackCamera(cameraManager: CameraManager): String? {
        for (id in cameraManager.cameraIdList) {
            val characteristics = cameraManager.getCameraCharacteristics(id)
            val facing = characteristics.get(CameraCharacteristics.LENS_FACING)
            if (facing == CameraCharacteristics.LENS_FACING_BACK) {
                return id
            }
        }
        // Fallback to any available camera
        return cameraManager.cameraIdList.firstOrNull()
    }

    private fun chooseVideoSize(cameraManager: CameraManager, cameraId: String): Size {
        val characteristics = cameraManager.getCameraCharacteristics(cameraId)
        val map = characteristics.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP)
        val outputSizes = map?.getOutputSizes(MediaRecorder::class.java) ?: return Size(640, 480)

        // Prefer 640x480 for compact recording; fallback to smallest that's at least 320x240
        val preferred = outputSizes.find { it.width == 640 && it.height == 480 }
        if (preferred != null) return preferred

        // Try 480p variants
        val p480 = outputSizes.filter { it.height <= 480 && it.width >= 320 }
            .sortedByDescending { it.width * it.height }
            .firstOrNull()
        if (p480 != null) return p480

        // Last resort: smallest available
        return outputSizes.minByOrNull { it.width * it.height } ?: Size(640, 480)
    }

    private fun getCameraOrientation(cameraManager: CameraManager, cameraId: String): Int {
        return try {
            val characteristics = cameraManager.getCameraCharacteristics(cameraId)
            characteristics.get(CameraCharacteristics.SENSOR_ORIENTATION) ?: 90
        } catch (_: Exception) {
            90
        }
    }

    private fun cleanupVideoResources() {
        try { captureSession?.close() } catch (_: Exception) {}
        captureSession = null
        try { cameraDevice?.close() } catch (_: Exception) {}
        cameraDevice = null
        try {
            videoRecorder?.release()
        } catch (_: Exception) {}
        videoRecorder = null
        try {
            cameraThread?.quitSafely()
        } catch (_: Exception) {}
        cameraThread = null
        cameraHandler = null
        _isVideoRecording.value = false
    }

    /**
     * Starts both Audio and Video evidence recording automatically upon SOS confirmation.
     */
    fun startAutomaticEmergencyRecording(context: Context, eventId: String, isDemo: Boolean = false) {
        val audioSuccess = startAudioRecording(context, eventId)
        val videoSuccess = startVideoRecording(context, eventId)
        Log.i(TAG, "Emergency recording started — Audio: $audioSuccess, Video: $videoSuccess")

        if (!audioSuccess && isDemo) {
            try {
                val dir = getRecordingsDir(context)
                val demoAudioFile = File(dir, "${eventId}_demo_audio.m4a")
                if (!demoAudioFile.exists()) {
                    demoAudioFile.writeText("SAATHI DEMO AUDIO EVIDENCE")
                }
                _isRecording.value = true
            } catch (_: Exception) {}
        }
        if (!videoSuccess && isDemo) {
            try {
                val dir = getRecordingsDir(context)
                val demoVideoFile = File(dir, "${eventId}_demo_video.mp4")
                if (!demoVideoFile.exists()) {
                    demoVideoFile.writeText("SAATHI DEMO VIDEO EVIDENCE — Camera not available in demo mode")
                }
            } catch (_: Exception) {}
        }
    }

    fun stopVideoRecording() {
        synchronized(this) {
            try {
                // Stop the recorder first (before closing the session/camera)
                videoRecorder?.apply {
                    try {
                        val duration = System.currentTimeMillis() - videoStartTime
                        if (duration < 1500L) {
                            try { Thread.sleep(1500L - duration) } catch (_: InterruptedException) {}
                        }
                        stop()
                        Log.i(TAG, "Video recorder stopped successfully")
                    } catch (e: Exception) {
                        Log.e(TAG, "Failed to stop video recorder", e)
                    }
                }
            } catch (_: Exception) {}

            cleanupVideoResources()
            Log.i(TAG, "Video recording stopped and resources cleaned up")
        }
    }

    fun stopAllRecording() {
        synchronized(this) {
            // Stop audio
            try {
                audioRecorder?.apply {
                    try {
                        val duration = System.currentTimeMillis() - audioStartTime
                        if (duration < 1000L) {
                            try { Thread.sleep(1000L - duration) } catch (_: InterruptedException) {}
                        }
                        stop()
                        Log.i(TAG, "Audio recorder stopped successfully")
                    } catch (e: Exception) {
                        Log.e(TAG, "Failed to stop audio recorder", e)
                    }
                    try { release() } catch (_: Exception) {}
                }
            } catch (e: Exception) {
                Log.e(TAG, "Failed to release audio recorder", e)
            } finally {
                audioRecorder = null
                activeAudioFile = null
            }

            // Stop video
            stopVideoRecording()

            _isRecording.value = false
        }
    }

    fun getAllRecordings(context: Context): List<RecordingFile> {
        val dir = getRecordingsDir(context)
        val files = dir.listFiles { _, name -> name.endsWith(".m4a") || name.endsWith(".mp4") } ?: emptyArray()

        return files.mapNotNull { file ->
            try {
                // Skip tiny/corrupt placeholder files (less than 1KB means no real media data)
                if (file.length() < 1024) {
                    return@mapNotNull null
                }

                val eventId = file.name.substringBefore("_")
                val isVideo = file.name.endsWith(".mp4")
                val type = if (isVideo) RecordingType.VIDEO else RecordingType.AUDIO

                var durationMs = 0L
                try {
                    val retriever = MediaMetadataRetriever()
                    try {
                        retriever.setDataSource(file.absolutePath)
                        val durationStr = retriever.extractMetadata(MediaMetadataRetriever.METADATA_KEY_DURATION)
                        durationMs = durationStr?.toLongOrNull() ?: 0L
                    } finally {
                        try { retriever.release() } catch (_: Exception) {}
                    }
                } catch (e: Exception) {
                    Log.e(TAG, "Failed to retrieve duration for ${file.name}", e)
                }

                RecordingFile(
                    file = file,
                    eventId = eventId,
                    type = type,
                    durationMs = durationMs,
                    createdAt = file.lastModified()
                )
            } catch (e: Exception) {
                Log.e(TAG, "Error processing recording file: ${file.name}", e)
                null
            }
        }.sortedByDescending { it.createdAt }
    }

    fun getRecordingsForEvent(context: Context, eventId: String): List<RecordingFile> {
        return getAllRecordings(context).filter { it.eventId == eventId }
    }

    fun deleteRecording(file: File): Boolean {
        return try {
            file.delete()
        } catch (e: Exception) {
            Log.e(TAG, "Failed to delete recording: ${file.name}", e)
            false
        }
    }
}
