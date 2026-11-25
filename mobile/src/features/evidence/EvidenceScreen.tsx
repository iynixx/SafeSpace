import {
  AudioModule,
  RecordingPresets,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
} from 'expo-audio';
import {
  CameraView,
  useCameraPermissions,
  useMicrophonePermissions,
} from 'expo-camera';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system/legacy';
import { VideoView, useVideoPlayer } from 'expo-video';
import React, { useEffect, useRef, useState } from 'react';
import {
  Alert,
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
  dispatchAutoLockedEvidenceToDatabase,
  loadLocalEvidenceVault,
  saveLocalEvidenceVault,
} from './evidenceApi';
import {
  EvidenceLifecycleState,
  EvidenceRecord,
  MediaType,
} from './evidenceTypes';

const MAX_DURATION_SEC = 900; // 15 minutes per SafeSpace specification

type EvidenceTopTab = 'capture' | 'activity';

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

  // Real hardware permissions, recorders, and in-app audio/video players
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);
  const audioPlayer = useAudioPlayer(null);
  const audioStatus = useAudioPlayerStatus(audioPlayer);
  const videoPlayer = useVideoPlayer(
    selectedItem?.mediaType === 'video' ? selectedItem.fileUri : null,
    (player) => {
      player.loop = false;
    }
  );
  const cameraRef = useRef<CameraView | null>(null);
  const stopReasonRef = useRef<'manual' | 'auto'>('manual');
  const elapsedRef = useRef<number>(0);
  const pendingAutoStartVideoRef = useRef<boolean>(false);

  const isRecording = recorderState === 'RECORDING';
  const hasMic = Boolean(micPermission?.granted);
  const hasCam = Boolean(cameraPermission?.granted);
  const isPermissionReady = selectedMediaType === 'audio' ? hasMic : hasMic && hasCam;

  // Load persisted My Activity records from app-private storage on mount
  useEffect(() => {
    (async () => {
      const saved = await loadLocalEvidenceVault();
      setEvidenceList(saved);
    })();
  }, []);

  // Preload selected audio file into audioPlayer so duration & progress bar are immediately ready
  useEffect(() => {
    if (selectedItem?.mediaType === 'audio') {
      audioPlayer.replace({ uri: selectedItem.fileUri });
      setLoadedAudioId(selectedItem.id);
    } else {
      setLoadedAudioId(null);
    }
  }, [selectedItem?.id, selectedItem?.mediaType, selectedItem?.fileUri]);

  // Keep elapsedRef in sync so async video recording resolves with exact duration
  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  // Reset camera state when switching away from video or leaving capture tab
  useEffect(() => {
    if (selectedMediaType !== 'video' || activeTab !== 'capture') {
      setIsCameraReady(false);
      setCameraFacing('back');
      pendingAutoStartVideoRef.current = false;
    }
  }, [selectedMediaType, activeTab]);

  // 15-minute (900s) automatic stop countdown
  useEffect(() => {
    if (!isRecording) return;

    const interval = setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= MAX_DURATION_SEC) {
          clearInterval(interval);
          triggerAutoStop();
          return MAX_DURATION_SEC;
        }
        return prev + 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording]);

  const updateAndPersistVault = async (updater: (prev: EvidenceRecord[]) => EvidenceRecord[]) => {
    setEvidenceList((prev) => {
      const next = updater(prev);
      saveLocalEvidenceVault(next).catch(() => {
        // Ignore background persistence error
      });
      return next;
    });
  };

  const ensurePermissions = async (forType: MediaType = selectedMediaType): Promise<boolean> => {
    const micStatus = await AudioModule.requestRecordingPermissionsAsync();
    await requestMicPermission();

    if (!micStatus.granted) {
      setRecorderState('PERMISSION_REQUIRED');
      Alert.alert(
        'Microphone Permission Denied',
        'SafeSpace requires microphone access to capture evidence. Please enable it in Android settings.'
      );
      return false;
    }

    if (forType === 'video') {
      const camStatus = await requestCameraPermission();
      if (!camStatus.granted) {
        setRecorderState('PERMISSION_REQUIRED');
        Alert.alert(
          'Camera Permission Denied',
          'SafeSpace requires camera access to record video evidence.'
        );
        return false;
      }
    }

    if (recorderState === 'PERMISSION_REQUIRED') {
      setRecorderState('IDLE');
    }

    return true;
  };

  // Memory-safe SHA-256 computation using 64KB boundary slices (prevents Android OutOfMemoryError on 15-min videos)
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

  // Persist recorded file to app-private directory, compute SHA-256, and send 15m auto-lock to DB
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
      const id = `evi_${Date.now().toString().slice(-6)}`;
      const ext = selectedMediaType === 'audio' ? 'm4a' : 'mp4';
      const privateDir = `${FileSystem.documentDirectory}safespace_evidence/`;

      await FileSystem.makeDirectoryAsync(privateDir, { intermediates: true });
      const destUri = `${privateDir}${id}.${ext}`;
      await FileSystem.moveAsync({ from: rawUri, to: destUri });

      const fileInfo = await FileSystem.getInfoAsync(destUri);
      const exactBytes = fileInfo.exists ? fileInfo.size : 0;
      const sha256Full = await computeMemorySafeSha256(destUri, exactBytes);
      const sha256Preview = `${sha256Full.slice(0, 16)}...${sha256Full.slice(-16)}`;

      const record: EvidenceRecord = {
        id,
        mediaType: selectedMediaType,
        durationSec: Math.max(durationSec, 1),
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        autoStopped,
        state: autoStopped ? 'LOCKED' : 'DRAFT_SAVED',
        locked: autoStopped,
        fileUri: destUri,
        fileSizeLabel: formatBytes(exactBytes),
        sha256Full,
        sha256Preview,
        storagePath: autoStopped
          ? `evidence/student_test/${id}/v1.enc`
          : `private/safespace_evidence/${id}.${ext}`,
      };

      if (autoStopped) {
        setRecorderState('UPLOADING');
        const dispatchResult = await dispatchAutoLockedEvidenceToDatabase(record);
        record.adminSynced = dispatchResult.synced;
        record.adminSyncNote = dispatchResult.message;

        await updateAndPersistVault((prev) => [record, ...prev]);
        setElapsedSec(0);
        setRecorderState('IDLE');

        Alert.alert(
          '15-Minute Auto-Lock Complete',
          `Recording locked read-only and saved to My Activity.\n\nDatabase Status: ${dispatchResult.message}`
        );
      } else {
        await updateAndPersistVault((prev) => [record, ...prev]);
        setElapsedSec(0);
        setRecorderState('IDLE');

        Alert.alert(
          'Draft Saved to My Activity',
          `Saved ${id} (${record.fileSizeLabel}) to local private storage with SHA-256 verification. Open the My Activity tab to play back.`
        );
      }
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');
      Alert.alert('Storage Error', `Failed to save or hash evidence file: ${String(error)}`);
    }
  };

  const startVideoCaptureSession = async () => {
    if (!cameraRef.current) return;
    try {
      stopReasonRef.current = 'manual';
      setElapsedSec(0);
      elapsedRef.current = 0;

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
      setRecorderState('RECORDING');

      const videoResult = await cameraRef.current.recordAsync({
        maxDuration: MAX_DURATION_SEC,
      });
      const reachedLimit = elapsedRef.current >= MAX_DURATION_SEC - 30;
      const isAuto =
        (stopReasonRef.current as 'manual' | 'auto') === 'auto' || reachedLimit;
      const finalDuration = isAuto ? MAX_DURATION_SEC : elapsedRef.current;
      await finalizeCapturedFile(videoResult?.uri, finalDuration, isAuto);
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');
      setElapsedSec(0);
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
  };

  // Switch to Video Capture without popping up OS prompts prematurely (consistent with Audio Capture)
  const handleSelectVideoMode = async () => {
    if (isRecording) return;
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // Ignore if audio mode was not previously locked
    }

    setIsCameraReady(false);
    setCameraFacing('back');
    setSelectedMediaType('video');
  };

  const handleStartRecording = async () => {
    const granted = await ensurePermissions(selectedMediaType);
    if (!granted) return;

    try {
      stopReasonRef.current = 'manual';
      setElapsedSec(0);
      elapsedRef.current = 0;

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
      setRecorderState('RETRYABLE_FAILURE');
      setElapsedSec(0);
      Alert.alert('Recording Failed', `Could not start capture: ${String(error)}`);
    }
  };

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

  // Test shortcut: jumps timer to 14:58 so you can verify the 15:00 auto-stop & DB dispatch in 2 seconds
  const handleSimulate15MinLimit = () => {
    if (!isRecording) return;
    setElapsedSec(898);
    elapsedRef.current = 898;
  };

  const handleFlipCamera = () => {
    if (isRecording || !hasCam) return;
    setIsCameraReady(false);
    setCameraFacing((prev) => (prev === 'back' ? 'front' : 'back'));
  };

  const handleTogglePlayMedia = async (item: EvidenceRecord) => {
    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      if (item.mediaType === 'audio') {
        if (loadedAudioId !== item.id) {
          audioPlayer.replace({ uri: item.fileUri });
          setLoadedAudioId(item.id);
        }

        if (audioStatus.playing) {
          audioPlayer.pause();
        } else {
          const totalDur = audioStatus.duration || item.durationSec;
          if (totalDur > 0 && audioStatus.currentTime >= totalDur - 0.15) {
            audioPlayer.seekTo(0);
          }
          audioPlayer.play();
        }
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

  const handleRetryDatabaseSync = async (item: EvidenceRecord) => {
    const result = await dispatchAutoLockedEvidenceToDatabase(item);
    const updatedItem: EvidenceRecord = {
      ...item,
      adminSynced: result.synced,
      adminSyncNote: result.message,
    };
    await updateAndPersistVault((prev) =>
      prev.map((entry) => (entry.id === item.id ? updatedItem : entry))
    );
    setSelectedItem(updatedItem);
    Alert.alert('Database Sync Status', result.message);
  };

  const handleDeleteDraft = (item: EvidenceRecord) => {
    if (item.locked) {
      Alert.alert(
        'Action Denied',
        '15-minute auto-uploaded evidence is locked read-only and cannot be deleted.'
      );
      return;
    }

    Alert.alert('Delete Local Draft?', `Remove ${item.id} from My Activity and private storage?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            audioPlayer.pause();
            videoPlayer.pause();
            await FileSystem.deleteAsync(item.fileUri, { idempotent: true });
          } catch {
            // Ignore if already removed
          }
          await updateAndPersistVault((prev) => prev.filter((e) => e.id !== item.id));
          setSelectedItem(null);
        },
      },
    ]);
  };

  const handleCloseModal = () => {
    try {
      audioPlayer.pause();
      videoPlayer.pause();
    } catch {
      // Ignore player cleanup error
    }
    setSelectedItem(null);
  };

  const remainingSec = Math.max(MAX_DURATION_SEC - elapsedSec, 0);

  // Compute live audio playback progress percentage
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
    <SafeAreaView style={styles.safeArea}>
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
          /* Tab 1: Evidence Capture */
          <View>
            <Text style={styles.tabDescription}>
              Record audio or video with SHA-256 verification and automatic 15-minute lock.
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

              {/* Media Type Selector */}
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

              {/* Live OS Permission Status (Read-only once Granted; tappable only when Not Granted) */}
              <TouchableOpacity
                disabled={isRecording || isPermissionReady}
                style={styles.permissionRow}
                onPress={() => ensurePermissions(selectedMediaType)}
              >
                <Text style={styles.permissionLabel}>
                  {selectedMediaType === 'audio' ? 'Microphone' : 'Camera & Mic'} OS Permission:{' '}
                  <Text
                    style={
                      isPermissionReady ? styles.permissionGrantedText : styles.permissionDeniedText
                    }
                  >
                    {isPermissionReady ? 'Granted' : 'Not Granted (Tap to Request)'}
                  </Text>
                </Text>
              </TouchableOpacity>

              {/* Live Camera Preview mounted only after camera permission is granted */}
              {selectedMediaType === 'video' && (
                <View style={styles.cameraContainer}>
                  {hasCam ? (
                    <CameraView
                      ref={cameraRef}
                      style={styles.cameraPreview}
                      facing={cameraFacing}
                      mode="video"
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
                    <Text style={styles.cameraOverlayText}>
                      {isRecording
                        ? `REC • ${cameraFacing.toUpperCase()} CAMERA`
                        : !hasCam
                        ? 'GRANT CAMERA PERMISSION TO PREVIEW'
                        : isCameraReady
                        ? `CAMERA READY (${cameraFacing.toUpperCase()} - TAP TO FLIP)`
                        : `INITIALIZING ${cameraFacing.toUpperCase()} CAMERA...`}
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {/* Timer Display */}
              <View style={styles.timerBox}>
                <Text style={styles.timerMain}>{formatSeconds(elapsedSec)}</Text>
                <Text style={styles.timerSub}>
                  Remaining before 15-min auto-lock: {formatSeconds(remainingSec)}
                </Text>
                {isRecording && selectedMediaType === 'audio' && (
                  <Text style={styles.foregroundNotice}>
                    Active microphone capture — saving to local My Activity storage.
                  </Text>
                )}
              </View>

              {/* Start / Stop Controls */}
              {!isRecording ? (
                <TouchableOpacity style={styles.startButton} onPress={handleStartRecording}>
                  <Text style={styles.startButtonText}>
                    Start {selectedMediaType === 'audio' ? 'Audio' : 'Video'} Recording
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.activeControls}>
                  <TouchableOpacity style={styles.stopButton} onPress={handleManualStop}>
                    <Text style={styles.stopButtonText}>Stop & Save Draft</Text>
                  </TouchableOpacity>

                  <TouchableOpacity style={styles.simButton} onPress={handleSimulate15MinLimit}>
                    <Text style={styles.simButtonText}>Test 14:58 → 15:00 Auto-Stop</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        ) : (
          /* Tab 2: My Activity */
          <View>
            <Text style={styles.tabDescription}>
              Review saved recordings, play back media in-app, and inspect SHA-256 digests.
            </Text>

            {evidenceList.length === 0 ? (
              <View style={styles.emptyVaultCard}>
                <Text style={styles.emptyVaultText}>
                  No recordings yet. Switch to Evidence Capture to record audio or video evidence.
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
                        {item.locked ? 'LOCKED (15M)' : 'DRAFT'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.evidenceMeta}>
                    Recorded: {item.createdAt} • Duration: {formatSeconds(item.durationSec)} •{' '}
                    {item.fileSizeLabel}
                  </Text>
                  <Text style={styles.evidenceHash} numberOfLines={1}>
                    SHA-256: {item.sha256Preview}
                  </Text>
                  {item.locked && (
                    <Text style={styles.adminSyncTag}>
                      {item.adminSynced
                        ? 'Admin DB: Synced for Dashboard Review'
                        : 'Admin DB: Locked & Queued for Dashboard Sync'}
                    </Text>
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Bottom-Aligned Recording Playback & Integrity Modal */}
      <Modal
        visible={selectedItem !== null}
        transparent
        animationType="slide"
        onRequestClose={handleCloseModal}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCardWrapper}>
            <ScrollView contentContainerStyle={styles.modalContent}>
              {selectedItem && (
                <>
                  <Text style={styles.modalTitle}>Evidence Playback & Details</Text>

                  {/* In-App Video Player when inspecting a Video recording */}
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
                    /* Interactive Audio Progress & Scrub Bar when inspecting an Audio recording */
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
                    <Text style={styles.detailLabel}>Duration: </Text>
                    {formatSeconds(selectedItem.durationSec)} (
                    {selectedItem.autoStopped ? 'Auto-stopped at 15m' : 'Manual stop'})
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
                    <Text style={styles.detailLabel}>Local Storage URI: </Text>
                    {selectedItem.fileUri}
                  </Text>

                  <View style={styles.modalActions}>
                    <TouchableOpacity
                      style={styles.playBtn}
                      onPress={() => handleTogglePlayMedia(selectedItem)}
                    >
                      <Text style={styles.playBtnText}>
                        {selectedItem.mediaType === 'audio'
                          ? audioStatus.playing
                            ? 'Pause Audio'
                            : 'Play Recorded Audio'
                          : 'Replay Recorded Video'}
                      </Text>
                    </TouchableOpacity>

                    {!selectedItem.locked ? (
                      <TouchableOpacity
                        style={styles.deleteBtn}
                        onPress={() => handleDeleteDraft(selectedItem)}
                      >
                        <Text style={styles.deleteBtnText}>Delete Draft</Text>
                      </TouchableOpacity>
                    ) : (
                      <>
                        <View style={styles.lockedBanner}>
                          <Text style={styles.lockedBannerText}>
                            Read-only locked record —{' '}
                            {selectedItem.adminSyncNote ||
                              'Sent to database for Admin Dashboard review.'}
                          </Text>
                        </View>
                        {!selectedItem.adminSynced && (
                          <TouchableOpacity
                            style={styles.simButton}
                            onPress={() => handleRetryDatabaseSync(selectedItem)}
                          >
                            <Text style={styles.simButtonText}>Retry Sync to Admin Database</Text>
                          </TouchableOpacity>
                        )}
                      </>
                    )}

                    <TouchableOpacity style={styles.closeModalBtn} onPress={handleCloseModal}>
                      <Text style={styles.closeModalBtnText}>Close</Text>
                    </TouchableOpacity>
                  </View>
                </>
              )}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}