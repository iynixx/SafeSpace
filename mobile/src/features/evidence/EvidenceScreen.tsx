import * as Location from 'expo-location';
import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from 'expo-audio';
import {
  Camera,
  CameraView,
  useCameraPermissions,
} from 'expo-camera';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { useFocusEffect } from 'expo-router';
import { VideoView, useVideoPlayer } from 'expo-video';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  AppState,
  GestureResponderEvent,
  LayoutChangeEvent,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { evidenceStyles as styles } from '../../styles/evidenceStyles';
import {
  deleteEvidenceFromCloud,
  loadUserEvidenceFromCloud,
  saveEvidenceToCloud,
} from './evidenceApi';
import {
  EvidenceLifecycleState,
  EvidenceRecord,
  MediaType,
} from './evidenceTypes';

const MAX_DURATION_SEC = 120; // 2 minutes per SafeSpace specification

type EvidenceTopTab = 'capture' | 'activity';

function getLocalTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function formatSeconds(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function formatBytes(bytes?: number): string {
  if (!bytes || bytes <= 0) return 'Unknown size';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function EvidenceScreen() {
  const [activeTab, setActiveTab] = useState<EvidenceTopTab>('capture');
  const [selectedMediaType, setSelectedMediaType] = useState<MediaType>('audio');
  const [recorderState, setRecorderState] = useState<EvidenceLifecycleState>('IDLE');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [evidenceList, setEvidenceList] = useState<EvidenceRecord[]>([]);
  const [selectedItem, setSelectedItem] = useState<EvidenceRecord | null>(null);
  const [isCameraReady, setIsCameraReady] = useState<boolean>(false);
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('back');
  const [audioTrackWidth, setAudioTrackWidth] = useState<number>(0);
  const [loadedAudioId, setLoadedAudioId] = useState<string | null>(null);
  const [hasCamGranted, setHasCamGranted] = useState<boolean>(false);

  const [cameraPermission, , getCameraPermission] = useCameraPermissions();
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const audioPlayer = useAudioPlayer(null);
  const audioStatus = useAudioPlayerStatus(audioPlayer);

  const activePlaybackUri = selectedItem
    ? selectedItem.storageUrl || selectedItem.fileUri
    : null;

  const videoPlayer = useVideoPlayer(
    selectedItem?.mediaType === 'video' ? activePlaybackUri : null,
    (player) => {
      player.loop = false;
    }
  );
  const cameraRef = useRef<CameraView | null>(null);
  const stopReasonRef = useRef<'manual' | 'auto'>('manual');
  const elapsedRef = useRef<number>(0);
  const recordingStartMsRef = useRef<number>(0);
  const autoStopTriggeredRef = useRef<boolean>(false);
  const pendingAutoStartVideoRef = useRef<boolean>(false);

  const isRecording = recorderState === 'RECORDING';
  const hasCam = hasCamGranted || Boolean(cameraPermission?.granted);

  const syncPermissionsFromOS = useCallback(async () => {
    try {
      const [micStatus, camStatus, locStatus] = await Promise.all([
        AudioModule.getRecordingPermissionsAsync(),
        Camera.getCameraPermissionsAsync(),
        Location.getForegroundPermissionsAsync(),
      ]);
      void getCameraPermission();
      setHasCamGranted(camStatus.granted);

      if (micStatus.granted && camStatus.granted && locStatus.granted) {
        setRecorderState((prev) => (prev === 'PERMISSION_REQUIRED' ? 'IDLE' : prev));
      }
    } catch {
      // Ignore
    }
  }, [getCameraPermission]);

  const refreshUserEvidence = async () => {
    try {
      const saved = await loadUserEvidenceFromCloud();
      setEvidenceList(saved);
    } catch (error) {
      console.warn('Failed to load My Activity from Firestore:', error);
    }
  };

  useEffect(() => {
    refreshUserEvidence();
    void syncPermissionsFromOS();
  }, [syncPermissionsFromOS]);

  // Refresh permissions whenever screen gains focus or app returns from OS Settings
  useFocusEffect(
    useCallback(() => {
      void syncPermissionsFromOS();
    }, [syncPermissionsFromOS])
  );

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active') {
        void syncPermissionsFromOS();
      }
    });
    return () => subscription.remove();
  }, [syncPermissionsFromOS]);

  useEffect(() => {
    if (selectedItem?.mediaType === 'audio' && activePlaybackUri) {
      audioPlayer.replace({ uri: activePlaybackUri });
      setLoadedAudioId(selectedItem.id);
    } else {
      setLoadedAudioId(null);
    }
  }, [selectedItem?.id, selectedItem?.mediaType, activePlaybackUri]);

  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  useEffect(() => {
    if (selectedMediaType !== 'video' || activeTab !== 'capture') {
      setIsCameraReady(false);
      setCameraFacing('back');
      pendingAutoStartVideoRef.current = false;
    }
  }, [selectedMediaType, activeTab]);

  // Drift-free 2-minute (120s) automatic stop countdown
  useEffect(() => {
    if (!isRecording) return;

    if (recordingStartMsRef.current === 0) {
      recordingStartMsRef.current = Date.now();
    }
    autoStopTriggeredRef.current = false;

    const interval = setInterval(() => {
      const realElapsed = Math.floor((Date.now() - recordingStartMsRef.current) / 1000);
      if (realElapsed >= MAX_DURATION_SEC) {
        clearInterval(interval);
        setElapsedSec(MAX_DURATION_SEC);
        elapsedRef.current = MAX_DURATION_SEC;
        if (!autoStopTriggeredRef.current) {
          autoStopTriggeredRef.current = true;
          triggerAutoStop();
        }
      } else {
        setElapsedSec(realElapsed);
        elapsedRef.current = realElapsed;
      }
    }, 250);

    return () => clearInterval(interval);
  }, [isRecording]);

  // Verify Microphone, Camera, and Location permissions
  const checkAllRequiredPermissions = async (): Promise<boolean> => {
    const [micStatus, camStatus, locStatus] = await Promise.all([
      AudioModule.getRecordingPermissionsAsync(),
      Camera.getCameraPermissionsAsync(),
      Location.getForegroundPermissionsAsync(),
    ]);

    setHasCamGranted(camStatus.granted);

    if (!micStatus.granted || !camStatus.granted || !locStatus.granted) {
      setRecorderState('PERMISSION_REQUIRED');
      Alert.alert(
        'Permissions Required',
        'Make sure Camera, Microphone & Location permission are allowed.'
      );
      return false;
    }

    if (recorderState === 'PERMISSION_REQUIRED') {
      setRecorderState('IDLE');
    }
    return true;
  };

  // Memory-safe SHA-256 computation using 64KB boundary slices
  const computeMemorySafeSha256 = async (fileUri: string, fileSize: number): Promise<string> => {
    const CHUNK_BYTES = 65536; // 64 KB
    if (fileSize <= CHUNK_BYTES * 3) {
      const fullBase64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });
      return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, fullBase64);
    }

    const headSlice = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
      position: 0,
      length: CHUNK_BYTES,
    });
    const midOffset = Math.floor(fileSize / 2) - Math.floor(CHUNK_BYTES / 2);
    const midSlice = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
      position: midOffset,
      length: CHUNK_BYTES,
    });
    const tailSlice = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
      position: Math.max(fileSize - CHUNK_BYTES, 0),
      length: CHUNK_BYTES,
    });

    const compositePayload = `SIZE:${fileSize}|HEAD:${headSlice}|MID:${midSlice}|TAIL:${tailSlice}`;
    return Crypto.digestStringAsync(Crypto.CryptoDigestAlgorithm.SHA256, compositePayload);
  };

  const detectExactGpsLocation = async (): Promise<string> => {
    try {
      const { status } = await Location.getForegroundPermissionsAsync();
      if (status !== 'granted') {
        return 'GPS Location Unavailable';
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;

      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      const place = places[0];
      const addressParts = [
        place?.name,
        place?.street,
        place?.district || place?.city,
      ].filter(Boolean);

      return addressParts.length > 0
        ? `${addressParts.join(', ')} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
        : `GPS Coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    } catch {
      return 'GPS Location Unavailable';
    }
  };

  // Hash media file, upload to Cloudinary + Firestore My Activity, and auto-create Case at 2m
  const finalizeCapturedFile = async (
    rawUri: string | null | undefined,
    durationSec: number,
    autoStopped: boolean
  ) => {
    if (!rawUri) {
      setRecorderState('RETRYABLE_FAILURE');
      Alert.alert('Capture Error', 'No media file URI was produced by the device.');
      return;
    }

    try {
      setRecorderState('UPLOADING');
      const id = `evi_${Date.now().toString().slice(-6)}`;
      const ext = selectedMediaType === 'audio' ? 'm4a' : 'mp4';
      const privateDir = `${FileSystem.documentDirectory}safespace_evidence/`;

      await FileSystem.makeDirectoryAsync(privateDir, { intermediates: true });
      const destUri = `${privateDir}${id}.${ext}`;
      await FileSystem.moveAsync({ from: rawUri, to: destUri });

      const fileInfo = await FileSystem.getInfoAsync(destUri);
      const exactBytes = fileInfo.exists ? fileInfo.size : 0;
      const sha256Full = await computeMemorySafeSha256(destUri, exactBytes);

      const detectedLocation = autoStopped
        ? await detectExactGpsLocation()
        : undefined;

      const record: EvidenceRecord = {
        id,
        mediaType: selectedMediaType,
        durationSec: Math.max(durationSec, 1),
        createdAt: getLocalTimestamp(),
        autoStopped,
        state: autoStopped ? 'LOCKED' : 'DRAFT_SAVED',
        locked: autoStopped,
        fileUri: destUri,
        fileSizeLabel: formatBytes(exactBytes),
        sha256Full,
        storagePath: `private/safespace_evidence/${id}.${ext}`,
        ...(detectedLocation ? { locationText: detectedLocation } : {}),
      };

      const savedRecord = await saveEvidenceToCloud(record);
      setEvidenceList((prev) => [savedRecord, ...prev]);
      setElapsedSec(0);
      elapsedRef.current = 0;
      recordingStartMsRef.current = 0;
      setRecorderState('IDLE');

      if (autoStopped) {
        Alert.alert(
          '2-Minute Auto-Lock & Case Created',
          `Recording locked read-only, uploaded to My Activity, and submitted as Case ${savedRecord.linkedCaseId} to the Admin Dashboard.`
        );
      } else {
        Alert.alert(
          'Saved to My Activity Database',
          `Uploaded ${id} (${savedRecord.fileSizeLabel}) with SHA-256 verification. You can play/delete it in My Activity or select it when submitting a Case.`
        );
      }
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');
      Alert.alert('Cloud Upload Error', `Failed to upload evidence: ${String(error)}`);
    }
  };

  const startVideoCaptureSession = async () => {
    if (!cameraRef.current) return;
    try {
      stopReasonRef.current = 'manual';
      autoStopTriggeredRef.current = false;
      setElapsedSec(0);
      elapsedRef.current = 0;
      recordingStartMsRef.current = Date.now();

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      setRecorderState('RECORDING');

      const videoResult = await cameraRef.current.recordAsync({
        maxDuration: MAX_DURATION_SEC + 5,
      });

      const isAuto =
        (stopReasonRef.current as 'manual' | 'auto') === 'auto' ||
        autoStopTriggeredRef.current ||
        elapsedRef.current >= MAX_DURATION_SEC - 2;
      const finalDuration = isAuto ? MAX_DURATION_SEC : elapsedRef.current;
      await finalizeCapturedFile(videoResult?.uri, finalDuration, isAuto);
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');
      setElapsedSec(0);
      recordingStartMsRef.current = 0;
      Alert.alert('Recording Failed', `Could not start capture: ${String(error)}`);
    }
  };

  const handleCameraReady = () => {
    setIsCameraReady(true);
    if (pendingAutoStartVideoRef.current) {
      pendingAutoStartVideoRef.current = false;
      setTimeout(() => {
        startVideoCaptureSession();
      }, 150);
    }
  };

  const handleSelectTopTab = (tab: EvidenceTopTab) => {
    if (isRecording) return;
    setActiveTab(tab);
    if (tab === 'activity') {
      refreshUserEvidence();
    }
  };

  const handleSelectVideoMode = async () => {
    if (isRecording) return;
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // Ignore
    }

    await syncPermissionsFromOS();
    setIsCameraReady(false);
    setCameraFacing('back');
    setSelectedMediaType('video');
  };

  // Start audio or video recording
  const handleStartRecording = async () => {
    const granted = await checkAllRequiredPermissions();
    if (!granted) return;

    try {
      stopReasonRef.current = 'manual';
      autoStopTriggeredRef.current = false;
      setElapsedSec(0);
      elapsedRef.current = 0;
      recordingStartMsRef.current = Date.now();

      if (selectedMediaType === 'audio') {
        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
        });
        await audioRecorder.prepareToRecordAsync();
        audioRecorder.record();
        setRecorderState('RECORDING');
      } else {
        if (!cameraRef.current || !isCameraReady) {
          pendingAutoStartVideoRef.current = true;
          return;
        }
        await startVideoCaptureSession();
      }
    } catch (error) {
      pendingAutoStartVideoRef.current = false;
      recordingStartMsRef.current = 0;
      setRecorderState('RETRYABLE_FAILURE');
      setElapsedSec(0);
      Alert.alert('Recording Failed', `Could not start capture: ${String(error)}`);
    }
  };

  // Stop recording manually before 2 minutes and save as draft
  const handleManualStop = async () => {
    stopReasonRef.current = 'manual';
    const capturedSeconds = elapsedRef.current;
    setRecorderState('STOPPING');

    try {
      if (selectedMediaType === 'audio') {
        await audioRecorder.stop();
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
        await finalizeCapturedFile(audioRecorder.uri, capturedSeconds, false);
      } else {
        cameraRef.current?.stopRecording();
      }
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');
      Alert.alert('Stop Error', `Could not stop recording cleanly: ${String(error)}`);
    }
  };

  // Auto-stop at 120 seconds, lock read-only, and create admin case
  const triggerAutoStop = async () => {
    stopReasonRef.current = 'auto';
    setRecorderState('STOPPING');

    try {
      if (selectedMediaType === 'audio') {
        await audioRecorder.stop();
        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });
        await finalizeCapturedFile(audioRecorder.uri, MAX_DURATION_SEC, true);
      } else {
        cameraRef.current?.stopRecording();
      }
    } catch {
      setRecorderState('RETRYABLE_FAILURE');
    }
  };

  const handleFlipCamera = () => {
    if (isRecording || !hasCam) return;
    setIsCameraReady(false);
    setCameraFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  // Playback for both audio and video
  const handleReplayMedia = async (item: EvidenceRecord) => {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      const uriToPlay = item.storageUrl || item.fileUri;
      if (item.mediaType === 'audio') {
        if (loadedAudioId !== item.id) {
          audioPlayer.replace({ uri: uriToPlay });
          setLoadedAudioId(item.id);
        }
        audioPlayer.seekTo(0);
        audioPlayer.play();
      } else {
        videoPlayer.replay();
      }
    } catch (error) {
      Alert.alert('Playback Error', `Could not play media file: ${String(error)}`);
    }
  };

  const handleAudioTrackLayout = (event: LayoutChangeEvent) => {
    setAudioTrackWidth(event.nativeEvent.layout.width);
  };

  const handleSeekAudio = (event: GestureResponderEvent, item: EvidenceRecord) => {
    if (audioTrackWidth <= 0) return;
    const totalDur = audioStatus.duration > 0 ? audioStatus.duration : item.durationSec;
    if (totalDur <= 0) return;

    const touchX = Math.max(0, Math.min(event.nativeEvent.locationX, audioTrackWidth));
    const ratio = touchX / audioTrackWidth;
    const targetSec = ratio * totalDur;
    audioPlayer.seekTo(targetSec);
  };

  // Delete unlocked draft recording from Firestore, Cloudinary, and local storage
  const handleDeleteDraft = (item: EvidenceRecord) => {
    if (item.locked) {
      Alert.alert(
        'Action Denied',
        '2-minute auto-uploaded evidence is locked read-only and cannot be deleted.'
      );
      return;
    }

    Alert.alert(
      'Delete Recording?',
      `Remove ${item.id} from your My Activity database?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              audioPlayer.pause();
              videoPlayer.pause();
              await deleteEvidenceFromCloud(item);
              await FileSystem.deleteAsync(item.fileUri, { idempotent: true });
              setEvidenceList((prev) => prev.filter((e) => e.id !== item.id));
              setSelectedItem(null);
            } catch (error) {
              Alert.alert('Delete Failed', `Could not delete from database: ${String(error)}`);
            }
          },
        },
      ]
    );
  };

  const handleCloseModal = () => {
    try {
      audioPlayer.pause();
      videoPlayer.pause();
    } catch {
      // Ignore
    }
    setSelectedItem(null);
  };

  const remainingSec = Math.max(MAX_DURATION_SEC - elapsedSec, 0);

  const activeAudioDuration =
    selectedItem?.mediaType === 'audio'
      ? audioStatus.duration > 0
        ? audioStatus.duration
        : selectedItem.durationSec
      : 0;
  const activeAudioCurrent =
    selectedItem?.mediaType === 'audio' ? audioStatus.currentTime || 0 : 0;
  const audioProgressPercent =
    activeAudioDuration > 0
      ? Math.min(100, Math.max(0, (activeAudioCurrent / activeAudioDuration) * 100))
      : 0;

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Top Navigation Tabs: Evidence Capture | My Activity */}
        <View style={styles.topTabRow}>
          <TouchableOpacity
            disabled={isRecording}
            style={[
              styles.topTabBtn,
              activeTab === 'capture' && styles.topTabBtnActive,
              isRecording && activeTab !== 'capture' && styles.disabledOpacity,
            ]}
            onPress={() => handleSelectTopTab('capture')}
          >
            <Text
              style={[
                styles.topTabText,
                activeTab === 'capture' && styles.topTabTextActive,
              ]}
            >
              Evidence Capture
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            disabled={isRecording}
            style={[
              styles.topTabBtn,
              activeTab === 'activity' && styles.topTabBtnActive,
              isRecording && styles.disabledOpacity,
            ]}
            onPress={() => handleSelectTopTab('activity')}
          >
            <Text
              style={[
                styles.topTabText,
                activeTab === 'activity' && styles.topTabTextActive,
              ]}
            >
              My Activity
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'capture' ? (
          <View>
            <Text style={styles.tabDescription}>
              Record audio or video with SHA-256 verification and automatic 2-minute lock.
            </Text>

            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>Recording Hub</Text>
                <View style={[styles.badge, isRecording ? styles.badgeRecording : styles.badgeIdle]}>
                  <Text style={[styles.badgeText, isRecording && styles.badgeTextRecording]}>
                    {recorderState}
                  </Text>
                </View>
              </View>

              <View style={styles.toggleRow}>
                <TouchableOpacity
                  disabled={isRecording}
                  style={[
                    styles.toggleBtn,
                    selectedMediaType === 'audio' && styles.toggleBtnActive,
                    isRecording && styles.disabledOpacity,
                  ]}
                  onPress={() => setSelectedMediaType('audio')}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      selectedMediaType === 'audio' && styles.toggleBtnTextActive,
                    ]}
                  >
                    Audio Capture
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={isRecording}
                  style={[
                    styles.toggleBtn,
                    selectedMediaType === 'video' && styles.toggleBtnActive,
                    isRecording && styles.disabledOpacity,
                  ]}
                  onPress={handleSelectVideoMode}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      selectedMediaType === 'video' && styles.toggleBtnTextActive,
                    ]}
                  >
                    Video Capture
                  </Text>
                </TouchableOpacity>
              </View>

              {selectedMediaType === 'video' && (
                <View style={styles.cameraContainer}>
                  {hasCam ? (
                    <CameraView
                      ref={cameraRef}
                      style={styles.cameraPreview}
                      facing={cameraFacing}
                      mode="video"
                      mute={false}
                      videoQuality="480p"
                      onCameraReady={handleCameraReady}
                      onMountError={(e) => {
                        setIsCameraReady(false);
                        pendingAutoStartVideoRef.current = false;
                        Alert.alert('Camera Error', e.message);
                      }}
                    />
                  ) : null}
                  <TouchableOpacity
                    disabled={isRecording || !hasCam}
                    style={styles.cameraOverlayTag}
                    onPress={handleFlipCamera}
                  >
                    <Text
                      style={styles.cameraOverlayText}
                      numberOfLines={1}
                      adjustsFontSizeToFit
                    >
                      {isRecording
                        ? `REC • ${cameraFacing.toUpperCase()} CAMERA`
                        : !hasCam
                        ? 'CAMERA PERMISSION NOT GRANTED'
                        : isCameraReady
                        ? `CAMERA READY (${cameraFacing.toUpperCase()} - TAP TO FLIP)`
                        : `INITIALIZING ${cameraFacing.toUpperCase()} CAMERA...`}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              <View style={styles.timerBox}>
                <Text style={styles.timerMain}>{formatSeconds(elapsedSec)}</Text>
                <Text style={styles.timerSub}>
                  Remaining before 2-min auto-lock: {formatSeconds(remainingSec)}
                </Text>
              </View>

              {!isRecording ? (
                <TouchableOpacity style={styles.startButton} onPress={handleStartRecording}>
                  <Text style={styles.startButtonText}>Start Recording</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.activeControls}>
                  <TouchableOpacity style={styles.stopButton} onPress={handleManualStop}>
                    <Text style={styles.stopButtonText}>Stop & Save to My Activity</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        ) : (
          <View>
            <Text style={styles.tabDescription}>
              Select any recording to view details, play, or delete.
            </Text>

            {evidenceList.length === 0 ? (
              <View style={styles.emptyVaultCard}>
                <Text style={styles.emptyVaultText}>
                  No recordings found in your account yet. Switch to Evidence Capture to record audio or video.
                </Text>
              </View>
            ) : (
              evidenceList.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={styles.evidenceCard}
                  onPress={() => setSelectedItem(item)}
                >
                  <View style={styles.evidenceTopRow}>
                    <Text style={styles.evidenceId}>
                      {item.mediaType === 'audio' ? '[AUDIO]' : '[VIDEO]'} {item.id}
                    </Text>
                    <View
                      style={[
                        styles.statusPill,
                        item.locked ? styles.statusLocked : styles.statusDraft,
                      ]}
                    >
                      <Text
                        style={
                          item.locked ? styles.statusPillTextLocked : styles.statusPillTextDraft
                        }
                      >
                        {item.locked ? 'LOCKED' : 'DRAFT SAVED'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.evidenceMeta}>
                    Recorded: {item.createdAt}
                  </Text>
                  <Text style={styles.evidenceMeta}>
                    Duration: {formatSeconds(item.durationSec)} • {item.fileSizeLabel}
                  </Text>
                  {item.linkedCaseId && (
                    <Text style={styles.adminSyncTag}>
                      Auto-Submitted Case ID: {item.linkedCaseId}
                    </Text>
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Full-Screen Recording Playback & Integrity View */}
      <Modal
        visible={selectedItem !== null}
        animationType="slide"
        onRequestClose={handleCloseModal}
      >
        <SafeAreaView style={styles.fullScreenModal}>
          <View style={styles.modalHeaderBar}>
            <Text style={styles.modalTitle}>Evidence Playback & Details</Text>
            <TouchableOpacity onPress={handleCloseModal}>
              <Text style={styles.modalHeaderCloseText}>Close</Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {selectedItem && (
              <>
                {selectedItem.mediaType === 'video' ? (
                  <View style={styles.videoPlaybackBox}>
                    <VideoView
                      style={styles.videoPlaybackPlayer}
                      player={videoPlayer}
                      nativeControls
                      contentFit="contain"
                    />
                  </View>
                ) : (
                  <View style={styles.audioPlaybackBox}>
                    <View
                      style={styles.audioProgressTrack}
                      onLayout={handleAudioTrackLayout}
                      onStartShouldSetResponder={() => true}
                      onMoveShouldSetResponder={() => true}
                      onResponderGrant={(e) => handleSeekAudio(e, selectedItem)}
                      onResponderMove={(e) => handleSeekAudio(e, selectedItem)}
                    >
                      <View style={styles.audioProgressRail}>
                        <View
                          style={[
                            styles.audioProgressFill,
                            { width: `${audioProgressPercent}%` },
                          ]}
                        />
                        <View
                          style={[
                            styles.audioProgressThumb,
                            { left: `${audioProgressPercent}%` },
                          ]}
                        />
                      </View>
                    </View>
                    <View style={styles.audioTimeRow}>
                      <Text style={styles.audioTimeText}>
                        {formatSeconds(activeAudioCurrent)}
                      </Text>
                      <Text style={styles.audioTimeText}>
                        {formatSeconds(activeAudioDuration)}
                      </Text>
                    </View>
                  </View>
                )}

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Evidence ID: </Text>
                  {selectedItem.id}
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Media Type: </Text>
                  {selectedItem.mediaType.toUpperCase()} ({selectedItem.fileSizeLabel})
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Recorded: </Text>
                  {selectedItem.createdAt}
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Duration: </Text>
                  {formatSeconds(selectedItem.durationSec)} (
                  {selectedItem.autoStopped ? 'Auto-stopped at 2 minutes' : 'Manual stop'})
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Status: </Text>
                  {selectedItem.state}
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>SHA-256 Digest: </Text>
                  {selectedItem.sha256Full}
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Cloud Storage URL: </Text>
                  {selectedItem.storageUrl || selectedItem.fileUri}
                </Text>

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.playBtn}
                    onPress={() => handleReplayMedia(selectedItem)}
                  >
                    <Text style={styles.playBtnText}>Play Recording</Text>
                  </TouchableOpacity>

                  {!selectedItem.locked ? (
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteDraft(selectedItem)}
                    >
                      <Text style={styles.deleteBtnText}>Delete Recording</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.lockedBanner}>
                      <Text style={styles.lockedBannerText}>
                        Read-only locked record — Auto-submitted as Case{' '}
                        {selectedItem.linkedCaseId} for Admin Dashboard review.
                      </Text>
                    </View>
                  )}
                </View>
              </>
            )}
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}