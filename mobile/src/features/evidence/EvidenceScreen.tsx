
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
import * as Location from 'expo-location';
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
  deleteEvidenceFromCloud,
  loadLocalEvidenceVault,
  saveEvidenceToCloud,
  saveLocalEvidenceVault,
} from './evidenceApi';
import {
  EvidenceLifecycleState,
  EvidenceRecord,
  MediaType,
} from './evidenceTypes';

const MAX_DURATION_SEC = 900; // 15 minutes per SafeSpace specification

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

  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function EvidenceScreen() {
  const [activeTab, setActiveTab] = useState<EvidenceTopTab>('capture');
  const [selectedMediaType, setSelectedMediaType] = useState<MediaType>('audio');
  const [recorderState, setRecorderState] =
    useState<EvidenceLifecycleState>('IDLE');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [evidenceList, setEvidenceList] = useState<EvidenceRecord[]>([]);
  const [selectedItem, setSelectedItem] =
    useState<EvidenceRecord | null>(null);
  const [isCameraReady, setIsCameraReady] = useState<boolean>(false);
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('back');
  const [audioTrackWidth, setAudioTrackWidth] = useState<number>(0);
  const [loadedAudioId, setLoadedAudioId] = useState<string | null>(null);

  // Hardware permissions and recording components
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [micPermission, requestMicPermission] = useMicrophonePermissions();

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
  const hasMic = Boolean(micPermission?.granted);
  const hasCam = Boolean(cameraPermission?.granted);

  const isPermissionReady =
    selectedMediaType === 'audio' ? hasMic : hasMic && hasCam;

  // Load locally saved evidence when the screen opens
  useEffect(() => {
    let mounted = true;

    const loadEvidence = async () => {
      const saved = await loadLocalEvidenceVault();

      if (mounted) {
        setEvidenceList(saved);
      }
    };

    loadEvidence();

    return () => {
      mounted = false;
    };
  }, []);

  // Prepare selected audio for playback
  useEffect(() => {
    if (selectedItem?.mediaType === 'audio' && activePlaybackUri) {
      audioPlayer.replace({ uri: activePlaybackUri });
      setLoadedAudioId(selectedItem.id);
    } else {
      setLoadedAudioId(null);
    }
  }, [
    selectedItem?.id,
    selectedItem?.mediaType,
    activePlaybackUri,
  ]);

  // Keep elapsedRef synchronized
  useEffect(() => {
    elapsedRef.current = elapsedSec;
  }, [elapsedSec]);

  // Reset camera when leaving video capture
  useEffect(() => {
    if (selectedMediaType !== 'video' || activeTab !== 'capture') {
      setIsCameraReady(false);
      setCameraFacing('back');
      pendingAutoStartVideoRef.current = false;
    }
  }, [selectedMediaType, activeTab]);

  // Drift-resistant 15-minute countdown
  useEffect(() => {
    if (!isRecording) return;

    if (recordingStartMsRef.current === 0) {
      recordingStartMsRef.current = Date.now();
    }

    const interval = setInterval(() => {
      const realElapsed = Math.floor(
        (Date.now() - recordingStartMsRef.current) / 1000
      );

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

  // Persist an updated evidence list before updating the UI
  const updateAndPersistVault = async (
    updater: (prev: EvidenceRecord[]) => EvidenceRecord[]
  ) => {
    const next = updater(evidenceList);

    await saveLocalEvidenceVault(next);
    setEvidenceList(next);

    return next;
  };

  // Request microphone and camera permissions
  const ensurePermissions = async (
    forType: MediaType = selectedMediaType
  ): Promise<boolean> => {
    const micStatus =
      await AudioModule.requestRecordingPermissionsAsync();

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

  // Capture GPS information for automatically locked evidence
  const detectExactGpsLocation = async (): Promise<string> => {
    try {
      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (permission.status !== 'granted') {
        return 'GPS permission not granted';
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });

      const { latitude, longitude } = position.coords;

      const places = await Location.reverseGeocodeAsync({
        latitude,
        longitude,
      });

      const place = places[0];

      const addressParts = [
        place?.name,
        place?.street,
        place?.district || place?.city,
      ].filter(Boolean);

      if (addressParts.length > 0) {
        return `${addressParts.join(', ')} (${latitude.toFixed(5)}, ${longitude.toFixed(5)})`;
      }

      return `GPS Coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    } catch (error) {
      console.warn('GPS capture failed:', error);
      return 'GPS location unavailable';
    }
  };

  // Memory-safe evidence fingerprint.
  // Large files use selected file sections rather than every byte.
  const computeMemorySafeSha256 = async (
    fileUri: string,
    fileSize: number
  ): Promise<string> => {
    const CHUNK_BYTES = 65536;

    if (fileSize <= CHUNK_BYTES * 3) {
      const fullBase64 = await FileSystem.readAsStringAsync(fileUri, {
        encoding: FileSystem.EncodingType.Base64,
      });

      return Crypto.digestStringAsync(
        Crypto.CryptoDigestAlgorithm.SHA256,
        fullBase64
      );
    }

    const headSlice = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
      position: 0,
      length: CHUNK_BYTES,
    });

    const midOffset =
      Math.floor(fileSize / 2) - Math.floor(CHUNK_BYTES / 2);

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

    const compositePayload =
      `SIZE:${fileSize}|HEAD:${headSlice}|MID:${midSlice}|TAIL:${tailSlice}`;

    return Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      compositePayload
    );
  };

  // Save the recording locally first.
  // GPS and Cloudinary operations happen only after the local record exists.
  const finalizeCapturedFile = async (
    rawUri: string | null | undefined,
    durationSec: number,
    autoStopped: boolean
  ) => {
    if (!rawUri) {
      setRecorderState('RETRYABLE_FAILURE');

      Alert.alert(
        'Capture Error',
        'No media file URI was produced by the device.'
      );

      return;
    }

    let record: EvidenceRecord | null = null;

    try {
      const id = `evi_${Date.now().toString().slice(-6)}`;
      const ext = selectedMediaType === 'audio' ? 'm4a' : 'mp4';

      const privateDir =
        `${FileSystem.documentDirectory}safespace_evidence/`;

      await FileSystem.makeDirectoryAsync(privateDir, {
        intermediates: true,
      });

      const destUri = `${privateDir}${id}.${ext}`;

      await FileSystem.moveAsync({
        from: rawUri,
        to: destUri,
      });

      const fileInfo = await FileSystem.getInfoAsync(destUri);
      const exactBytes = fileInfo.exists ? fileInfo.size || 0 : 0;

      const sha256Full = await computeMemorySafeSha256(
        destUri,
        exactBytes
      );

      const sha256Preview =
        `${sha256Full.slice(0, 16)}...${sha256Full.slice(-16)}`;

      record = {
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
        sha256Preview,
        storagePath: `private/safespace_evidence/${id}.${ext}`,
        adminSynced: false,
        adminSyncNote: autoStopped
          ? 'Saved locally. Admin backend submission is pending.'
          : 'Saved locally. Admin submission has not been requested.',
      };

      // Step 1: Save the record locally before network operations
      await updateAndPersistVault((prev) => [record!, ...prev]);

      setRecorderState('UPLOADING');

      let updatedRecord = record;

      // Step 2: Capture GPS only for automatically locked recordings
      if (autoStopped) {
        const locationText = await detectExactGpsLocation();

        updatedRecord = {
          ...updatedRecord,
          locationText,
          adminSyncNote:
            'Recording locked and saved locally. Admin backend submission is pending.',
        };

        await updateAndPersistVault((prev) =>
          prev.map((item) =>
            item.id === updatedRecord!.id ? updatedRecord! : item
          )
        );
      }

      // Step 3: Attempt Cloudinary upload.
      // A failed upload must not remove the local evidence.
      try {
        const cloudRecord = await saveEvidenceToCloud(updatedRecord);

        updatedRecord = {
          ...cloudRecord,
          adminSynced: false,
          adminSyncNote: autoStopped
            ? 'Media uploaded to Cloudinary. Admin backend submission is still pending.'
            : 'Media uploaded to Cloudinary. Evidence metadata remains in the local vault.',
        };

        await updateAndPersistVault((prev) =>
          prev.map((item) =>
            item.id === updatedRecord!.id ? updatedRecord! : item
          )
        );

        setRecorderState('IDLE');
        setElapsedSec(0);
        elapsedRef.current = 0;
        recordingStartMsRef.current = 0;

        Alert.alert(
          autoStopped ? '15-Minute Auto-Lock Complete' : 'Draft Saved',
          autoStopped
            ? `Recording ${id} is locked and saved locally. A media copy was uploaded to Cloudinary. Admin backend submission is still pending.`
            : `Recording ${id} was saved locally and uploaded to Cloudinary.`
        );
      } catch (uploadError) {
        console.warn('Cloudinary upload failed:', uploadError);

        updatedRecord = {
          ...updatedRecord,
          adminSynced: false,
          adminSyncNote: autoStopped
            ? 'Recording locked and saved locally. Cloudinary upload failed; Admin backend submission is pending.'
            : 'Recording saved locally. Cloudinary upload failed; local playback is still available.',
        };

        await updateAndPersistVault((prev) =>
          prev.map((item) =>
            item.id === updatedRecord!.id ? updatedRecord! : item
          )
        );

        setRecorderState('IDLE');
        setElapsedSec(0);
        elapsedRef.current = 0;
        recordingStartMsRef.current = 0;

        Alert.alert(
          autoStopped
            ? '15-Minute Auto-Lock Complete'
            : 'Draft Saved Locally',
          `Recording ${id} is safely saved on this device. Cloudinary upload was unsuccessful, but you can still access it in My Activity.\n\nUpload error: ${String(uploadError)}`
        );
      }
    } catch (error) {
      console.error('Evidence finalization error:', error);

      // If a record was already saved locally, retain it.
      if (record) {
        setRecorderState('RETRYABLE_FAILURE');

        Alert.alert(
          'Evidence Saved With an Issue',
          `The recording ${record.id} was created. An additional saving step failed: ${String(error)}`
        );
      } else {
        setRecorderState('RETRYABLE_FAILURE');

        Alert.alert(
          'Storage Error',
          `Failed to save or process the evidence file: ${String(error)}`
        );
      }
    }
  };

  // Start video recording
  const startVideoCaptureSession = async () => {
    if (!cameraRef.current) return;

    try {
      stopReasonRef.current = 'manual';
      autoStopTriggeredRef.current = false;

      setElapsedSec(0);
      elapsedRef.current = 0;
      recordingStartMsRef.current = Date.now();

      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });

      setRecorderState('RECORDING');

      const videoResult = await cameraRef.current.recordAsync({
        maxDuration: MAX_DURATION_SEC + 5,
      });

      const realElapsed = recordingStartMsRef.current
        ? Math.floor(
            (Date.now() - recordingStartMsRef.current) / 1000
          )
        : elapsedRef.current;

      const isAuto =
        (stopReasonRef.current as 'manual' | 'auto') === 'auto' ||
        autoStopTriggeredRef.current ||
        realElapsed >= MAX_DURATION_SEC;

      const finalDuration = isAuto
        ? MAX_DURATION_SEC
        : Math.max(1, Math.min(realElapsed, MAX_DURATION_SEC));

      await finalizeCapturedFile(
        videoResult?.uri,
        finalDuration,
        isAuto
      );
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');
      setElapsedSec(0);
      recordingStartMsRef.current = 0;

      Alert.alert(
        'Recording Failed',
        `Could not start or finish video capture: ${String(error)}`
      );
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

  // Switch to video mode without requesting permissions prematurely
  const handleSelectVideoMode = async () => {
    if (isRecording) return;

    try {
      await setAudioModeAsync({
        allowsRecording: false,
        playsInSilentMode: true,
      });
    } catch {
      // Ignore audio mode cleanup errors
    }

    setIsCameraReady(false);
    setCameraFacing('back');
    setSelectedMediaType('video');
  };

  // Start audio or video recording
  const handleStartRecording = async () => {
    const granted = await ensurePermissions(selectedMediaType);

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
          recordingStartMsRef.current = 0;
          return;
        }

        await startVideoCaptureSession();
      }
    } catch (error) {
      pendingAutoStartVideoRef.current = false;
      recordingStartMsRef.current = 0;
      setRecorderState('RETRYABLE_FAILURE');
      setElapsedSec(0);

      Alert.alert(
        'Recording Failed',
        `Could not start capture: ${String(error)}`
      );
    }
  };

  // Manually stop recording and save as a draft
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

        await finalizeCapturedFile(
          audioRecorder.uri,
          capturedSeconds,
          false
        );
      } else {
        cameraRef.current?.stopRecording();
      }
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');

      Alert.alert(
        'Stop Error',
        `Could not stop recording cleanly: ${String(error)}`
      );
    }
  };

  // Automatically stop at 15 minutes
  const triggerAutoStop = async () => {
    stopReasonRef.current = 'auto';
    autoStopTriggeredRef.current = true;

    setRecorderState('STOPPING');

    try {
      if (selectedMediaType === 'audio') {
        await audioRecorder.stop();

        await setAudioModeAsync({
          allowsRecording: false,
          playsInSilentMode: true,
        });

        await finalizeCapturedFile(
          audioRecorder.uri,
          MAX_DURATION_SEC,
          true
        );
      } else {
        cameraRef.current?.stopRecording();
      }
    } catch (error) {
      setRecorderState('RETRYABLE_FAILURE');

      Alert.alert(
        'Auto-Stop Error',
        `Could not finish the automatic recording stop: ${String(error)}`
      );
    }
  };

  // Test shortcut: jump to 14:58 to test the 15-minute auto-stop
  const handleSimulate15MinLimit = () => {
    if (!isRecording) return;

    recordingStartMsRef.current = Date.now() - 898 * 1000;
    setElapsedSec(898);
    elapsedRef.current = 898;
  };

  const handleFlipCamera = () => {
    if (isRecording || !hasCam) return;

    setIsCameraReady(false);
    setCameraFacing((prev) =>
      prev === 'back' ? 'front' : 'back'
    );
  };

  // Play selected audio or video
  const handleTogglePlayMedia = async (item: EvidenceRecord) => {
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

        if (audioStatus.playing) {
          audioPlayer.pause();
        } else {
          const totalDur =
            audioStatus.duration || item.durationSec;

          if (
            totalDur > 0 &&
            audioStatus.currentTime >= totalDur - 0.15
          ) {
            audioPlayer.seekTo(0);
          }

          audioPlayer.play();
        }
      } else {
        videoPlayer.replay();
      }
    } catch (error) {
      Alert.alert(
        'Playback Error',
        `Could not play media file: ${String(error)}`
      );
    }
  };

  const handleAudioTrackLayout = (event: LayoutChangeEvent) => {
    setAudioTrackWidth(event.nativeEvent.layout.width);
  };

  const handleSeekAudio = (
    event: GestureResponderEvent,
    item: EvidenceRecord
  ) => {
    if (audioTrackWidth <= 0) return;

    const totalDur =
      audioStatus.duration > 0
        ? audioStatus.duration
        : item.durationSec;

    if (totalDur <= 0) return;

    const touchX = Math.max(
      0,
      Math.min(event.nativeEvent.locationX, audioTrackWidth)
    );

    const ratio = touchX / audioTrackWidth;
    const targetSec = ratio * totalDur;

    audioPlayer.seekTo(targetSec);
  };

  // Delete only unlocked drafts
  const handleDeleteDraft = (item: EvidenceRecord) => {
    if (item.locked) {
      Alert.alert(
        'Action Denied',
        '15-minute auto-locked evidence is read-only and cannot be deleted.'
      );

      return;
    }

    Alert.alert(
      'Delete Local Draft?',
      `Remove ${item.id} from My Activity and private storage?`,
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              audioPlayer.pause();
              videoPlayer.pause();

              // Attempt to delete the Cloudinary copy, if one exists
              await deleteEvidenceFromCloud(item);

              // Delete the local file
              await FileSystem.deleteAsync(item.fileUri, {
                idempotent: true,
              });

              // Update the local evidence index
              await updateAndPersistVault((prev) =>
                prev.filter((entry) => entry.id !== item.id)
              );

              setSelectedItem(null);
            } catch (error) {
              Alert.alert(
                'Delete Failed',
                `Could not completely delete the recording: ${String(error)}`
              );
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
      // Ignore player cleanup errors
    }

    setSelectedItem(null);
  };

  const remainingSec = Math.max(
    MAX_DURATION_SEC - elapsedSec,
    0
  );

  // Audio playback progress
  const activeAudioDuration =
    selectedItem?.mediaType === 'audio'
      ? audioStatus.duration > 0
        ? audioStatus.duration
        : selectedItem.durationSec
      : 0;

  const activeAudioCurrent =
    selectedItem?.mediaType === 'audio'
      ? audioStatus.currentTime || 0
      : 0;

  const audioProgressPercent =
    activeAudioDuration > 0
      ? Math.min(
          100,
          Math.max(
            0,
            (activeAudioCurrent / activeAudioDuration) * 100
          )
        )
      : 0;

  return (
    <SafeAreaView
      style={styles.safeArea}
      edges={['bottom', 'left', 'right']}
    >
      <ScrollView contentContainerStyle={styles.container}>
        {/* Top Navigation Tabs */}
        <View style={styles.topTabRow}>
          <TouchableOpacity
            disabled={isRecording}
            style={[
              styles.topTabBtn,
              activeTab === 'capture' && styles.topTabBtnActive,
              isRecording &&
                activeTab !== 'capture' &&
                styles.disabledOpacity,
            ]}
            onPress={() => handleSelectTopTab('capture')}
          >
            <Text
              style={[
                styles.topTabText,
                activeTab === 'capture' &&
                  styles.topTabTextActive,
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
                activeTab === 'activity' &&
                  styles.topTabTextActive,
              ]}
            >
              My Activity
            </Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'capture' ? (
          <View>
            <Text style={styles.tabDescription}>
              Record audio or video with a 15-minute automatic lock.
            </Text>

            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.sectionTitle}>
                  Recording Hub
                </Text>

                <View
                  style={[
                    styles.badge,
                    isRecording
                      ? styles.badgeRecording
                      : styles.badgeIdle,
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      isRecording && styles.badgeTextRecording,
                    ]}
                  >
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
                    selectedMediaType === 'audio' &&
                      styles.toggleBtnActive,
                    isRecording && styles.disabledOpacity,
                  ]}
                  onPress={() => setSelectedMediaType('audio')}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      selectedMediaType === 'audio' &&
                        styles.toggleBtnTextActive,
                    ]}
                  >
                    Audio Capture
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={isRecording}
                  style={[
                    styles.toggleBtn,
                    selectedMediaType === 'video' &&
                      styles.toggleBtnActive,
                    isRecording && styles.disabledOpacity,
                  ]}
                  onPress={handleSelectVideoMode}
                >
                  <Text
                    style={[
                      styles.toggleBtnText,
                      selectedMediaType === 'video' &&
                        styles.toggleBtnTextActive,
                    ]}
                  >
                    Video Capture
                  </Text>
                </TouchableOpacity>
              </View>

              {/* OS Permission Status */}
              <TouchableOpacity
                disabled={isRecording || isPermissionReady}
                style={styles.permissionRow}
                onPress={() => ensurePermissions(selectedMediaType)}
              >
                <Text style={styles.permissionLabel}>
                  {selectedMediaType === 'audio'
                    ? 'Microphone'
                    : 'Camera & Mic'}{' '}
                  OS Permission:{' '}
                  <Text
                    style={
                      isPermissionReady
                        ? styles.permissionGrantedText
                        : styles.permissionDeniedText
                    }
                  >
                    {isPermissionReady
                      ? 'Granted'
                      : 'Not Granted (Tap to Request)'}
                  </Text>
                </Text>
              </TouchableOpacity>

              {/* Camera Preview */}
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

              {/* Timer */}
              <View style={styles.timerBox}>
                <Text style={styles.timerMain}>
                  {formatSeconds(elapsedSec)}
                </Text>

                <Text style={styles.timerSub}>
                  Remaining before 15-min auto-lock:{' '}
                  {formatSeconds(remainingSec)}
                </Text>

                {isRecording && selectedMediaType === 'audio' && (
                  <Text style={styles.foregroundNotice}>
                    Active microphone capture — saving to local My Activity storage.
                  </Text>
                )}
              </View>

              {/* Start and Stop Controls */}
              {!isRecording ? (
                <TouchableOpacity
                  style={styles.startButton}
                  onPress={handleStartRecording}
                >
                  <Text style={styles.startButtonText}>
                    Start{' '}
                    {selectedMediaType === 'audio'
                      ? 'Audio'
                      : 'Video'}{' '}
                    Recording
                  </Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.activeControls}>
                  <TouchableOpacity
                    style={styles.stopButton}
                    onPress={handleManualStop}
                  >
                    <Text style={styles.stopButtonText}>
                      Stop & Save Draft
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.simButton}
                    onPress={handleSimulate15MinLimit}
                  >
                    <Text style={styles.simButtonText}>
                      Test 14:58 → 15:00 Auto-Stop
                    </Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        ) : (
          /* My Activity */
          <View>
            <Text style={styles.tabDescription}>
              Review saved recordings, play back media, and inspect evidence fingerprints.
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
                      {item.mediaType === 'audio'
                        ? '[AUDIO]'
                        : '[VIDEO]'}{' '}
                      {item.id}
                    </Text>

                    <View
                      style={[
                        styles.statusPill,
                        item.locked
                          ? styles.statusLocked
                          : styles.statusDraft,
                      ]}
                    >
                      <Text
                        style={
                          item.locked
                            ? styles.statusPillTextLocked
                            : styles.statusPillTextDraft
                        }
                      >
                        {item.locked
                          ? 'LOCKED (15M)'
                          : 'DRAFT'}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.evidenceMeta}>
                    Recorded: {item.createdAt} • Duration:{' '}
                    {formatSeconds(item.durationSec)} •{' '}
                    {item.fileSizeLabel}
                  </Text>

                  <Text
                    style={styles.evidenceHash}
                    numberOfLines={1}
                  >
                    Fingerprint: {item.sha256Preview}
                  </Text>

                  {item.locked && (
                    <Text style={styles.adminSyncTag}>
                      {item.storageUrl
                        ? 'Cloudinary media uploaded · Admin submission pending'
                        : 'Saved locally · Admin submission pending'}
                    </Text>
                  )}
                </TouchableOpacity>
              ))
            )}
          </View>
        )}
      </ScrollView>

      {/* Playback and Evidence Details Modal */}
      <Modal
        visible={selectedItem !== null}
        animationType="slide"
        onRequestClose={handleCloseModal}
      >
        <SafeAreaView style={styles.fullScreenModal}>
          <View style={styles.modalHeaderBar}>
            <Text style={styles.modalTitle}>
              Evidence Playback & Details
            </Text>

            <TouchableOpacity onPress={handleCloseModal}>
              <Text style={styles.modalHeaderCloseText}>
                Close
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView contentContainerStyle={styles.modalContent}>
            {selectedItem && (
              <>
                {/* Video Player or Audio Scrubber */}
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
                      onResponderGrant={(e) =>
                        handleSeekAudio(e, selectedItem)
                      }
                      onResponderMove={(e) =>
                        handleSeekAudio(e, selectedItem)
                      }
                    >
                      <View style={styles.audioProgressRail}>
                        <View
                          style={[
                            styles.audioProgressFill,
                            {
                              width: `${audioProgressPercent}%`,
                            },
                          ]}
                        />

                        <View
                          style={[
                            styles.audioProgressThumb,
                            {
                              left: `${audioProgressPercent}%`,
                            },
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
                  <Text style={styles.detailLabel}>
                    Evidence ID:{' '}
                  </Text>
                  {selectedItem.id}
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>
                    Media Type:{' '}
                  </Text>
                  {selectedItem.mediaType.toUpperCase()} (
                  {selectedItem.fileSizeLabel})
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>
                    Duration:{' '}
                  </Text>
                  {formatSeconds(selectedItem.durationSec)} (
                  {selectedItem.autoStopped
                    ? 'Auto-stopped at 15m'
                    : 'Manual stop'})
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>
                    Status:{' '}
                  </Text>
                  {selectedItem.state}
                </Text>

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>
                    SHA-256 Fingerprint:{' '}
                  </Text>
                  {selectedItem.sha256Full}
                </Text>

                {selectedItem.locationText && (
                  <Text style={styles.detailRow}>
                    <Text style={styles.detailLabel}>
                      Recorded Location:{' '}
                    </Text>
                    {selectedItem.locationText}
                  </Text>
                )}

                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>
                    Local Storage URI:{' '}
                  </Text>
                  {selectedItem.fileUri}
                </Text>

                {selectedItem.storageUrl && (
                  <Text style={styles.detailRow}>
                    <Text style={styles.detailLabel}>
                      Cloudinary URL:{' '}
                    </Text>
                    {selectedItem.storageUrl}
                  </Text>
                )}

                <View style={styles.modalActions}>
                  <TouchableOpacity
                    style={styles.playBtn}
                    onPress={() =>
                      handleTogglePlayMedia(selectedItem)
                    }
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
                      onPress={() =>
                        handleDeleteDraft(selectedItem)
                      }
                    >
                      <Text style={styles.deleteBtnText}>
                        Delete Draft
                      </Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.lockedBanner}>
                      <Text style={styles.lockedBannerText}>
                        Read-only locked record.{' '}
                        {selectedItem.adminSyncNote ||
                          'Admin backend submission is pending.'}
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
