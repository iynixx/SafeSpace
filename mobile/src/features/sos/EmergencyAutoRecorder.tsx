import React, {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
} from 'react';
import { AppState, AppStateStatus, Pressable, StyleSheet, Text, View } from 'react-native';
import { Camera, CameraView } from 'expo-camera';
import {
  getRecordingPermissionsAsync,
  RecordingPresets,
  setAudioModeAsync,
  useAudioRecorder,
} from 'expo-audio';
import * as FileSystem from 'expo-file-system/legacy';
import { GPSCoordinates } from '../../services/locationService';
import { attachSOSEvidenceApi } from '../../services/sosApiService';
import { emergencySessionStore } from '../../services/emergencySessionStore';
import { saveEvidenceToCloud } from '../evidence/evidenceApi';
import { MediaType } from '../evidence/evidenceTypes';
import { computeMemorySafeSha256, formatEvidenceBytes } from '../evidence/evidenceCrypto';

export type AutoRecorderStatus =
  | 'IDLE'
  | 'CHECKING'
  | 'RECORDING_VIDEO'
  | 'RECORDING_AUDIO_FALLBACK'
  | 'STOPPING'
  | 'SAVED'
  | 'NO_PERMISSIONS'
  | 'ERROR';

export interface EmergencyAutoRecorderHandle {
  stopCapture: () => Promise<void>;
}

interface EmergencyAutoRecorderProps {
  active: boolean;
  incidentId: string | null;
  location: GPSCoordinates | null;
}

const MAX_SOS_RECORDING_SEC = 120;

function formatElapsed(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export const EmergencyAutoRecorder = forwardRef<
  EmergencyAutoRecorderHandle,
  EmergencyAutoRecorderProps
>(function EmergencyAutoRecorder({ active, incidentId, location }, ref) {
  const [status, setStatus] = useState<AutoRecorderStatus>('IDLE');
  const [statusNote, setStatusNote] = useState<string>('');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [cameraGranted, setCameraGranted] = useState<boolean>(false);
  const [savedSummary, setSavedSummary] = useState<string | null>(null);

  const cameraRef = useRef<CameraView | null>(null);
  const audioRecorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  const activeIncidentRef = useRef<string | null>(incidentId);
  const activeLocationRef = useRef<GPSCoordinates | null>(location);
  const statusRef = useRef<AutoRecorderStatus>('IDLE');
  const startedForIncidentRef = useRef<string | null>(null);
  const finalizedRef = useRef<boolean>(false);
  const startMsRef = useRef<number>(0);
  const elapsedRef = useRef<number>(0);
  const activeMediaRef = useRef<MediaType>('video');

  useEffect(() => {
    activeIncidentRef.current = incidentId;
  }, [incidentId]);

  useEffect(() => {
    activeLocationRef.current = location;
  }, [location]);

  const setRecorderStatus = (next: AutoRecorderStatus, note = '') => {
    statusRef.current = next;
    setStatus(next);
    if (note) {
      setStatusNote(note);
    }
  };

  const finalizeCapturedMedia = async (
    rawUri: string | null | undefined,
    mediaType: MediaType,
    durationSec: number,
    autoStopped: boolean,
    reasonPrefix?: string
  ) => {
    if (finalizedRef.current) return;
    finalizedRef.current = true;

    if (!rawUri) {
      setRecorderStatus('ERROR', 'Recording stopped without a playable local file.');
      return;
    }

    const targetIncidentId = activeIncidentRef.current;
    setRecorderStatus('STOPPING', 'Saving and linking emergency evidence...');

    try {
      const id = `evi_sos_${Date.now().toString().slice(-6)}`;
      const ext = mediaType === 'audio' ? 'm4a' : 'mp4';
      const privateDir = `${FileSystem.documentDirectory}safespace_evidence/`;
      await FileSystem.makeDirectoryAsync(privateDir, { intermediates: true });
      const destUri = `${privateDir}${id}.${ext}`;
      await FileSystem.moveAsync({ from: rawUri, to: destUri });

      const info = await FileSystem.getInfoAsync(destUri);
      const exactBytes = info.exists ? info.size : 0;
      const sha256Full = await computeMemorySafeSha256(destUri, exactBytes);
      const coords = activeLocationRef.current;
      const locationText = coords
        ? `GPS Coordinates: ${coords.latitude.toFixed(5)}, ${coords.longitude.toFixed(5)}`
        : 'GPS Location Unavailable';

      const nowIso = new Date().toISOString();
      const savedRecord = await saveEvidenceToCloud({
        id,
        mediaType,
        durationSec: Math.max(1, durationSec),
        createdAt: nowIso,
        autoStopped,
        state: autoStopped ? 'LOCKED' : 'DRAFT_SAVED',
        locked: autoStopped,
        fileUri: destUri,
        fileSizeLabel: formatEvidenceBytes(exactBytes),
        sha256Full,
        storagePath: `private/safespace_evidence/${id}.${ext}`,
        locationText,
        ...(targetIncidentId ? { sosIncidentId: targetIncidentId } : {}),
        captureSource: 'SOS_AUTO',
      });

      if (targetIncidentId) {
        emergencySessionStore.addLinkedEvidenceId(savedRecord.id);
        await attachSOSEvidenceApi(targetIncidentId, savedRecord.id);
      }

      const caseNote = savedRecord.linkedCaseId
        ? ` • Case ${savedRecord.linkedCaseId}`
        : '';
      const msg = `${reasonPrefix ? `${reasonPrefix} ` : ''}Evidence ${savedRecord.id} saved (${mediaType.toUpperCase()})${caseNote}.`;
      setSavedSummary(msg);
      setRecorderStatus('SAVED', msg);
    } catch (error) {
      setRecorderStatus(
        'ERROR',
        `Capture stopped, but cloud upload failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  };

  const startAudioFallback = async (reason: string) => {
    if (
      statusRef.current === 'RECORDING_AUDIO_FALLBACK' ||
      statusRef.current === 'SAVED' ||
      finalizedRef.current
    ) {
      return;
    }

    try {
      const micPerm = await getRecordingPermissionsAsync();
      if (!micPerm.granted) {
        setRecorderStatus(
          'NO_PERMISSIONS',
          'Emergency auto-recording skipped: Camera and Microphone permissions were not granted prior to SOS.'
        );
        return;
      }

      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
        interruptionMode: 'duckOthers',
      });
      await audioRecorder.prepareToRecordAsync();
      audioRecorder.record();

      activeMediaRef.current = 'audio';
      startMsRef.current = Date.now();
      elapsedRef.current = 0;
      setElapsedSec(0);
      setRecorderStatus('RECORDING_AUDIO_FALLBACK', reason);
    } catch (error) {
      setRecorderStatus(
        'ERROR',
        `Audio fallback capture failed: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  };

  const stopHardwareAndFinalize = async (autoStopped: boolean, reasonPrefix?: string) => {
    const current = statusRef.current;
    if (current !== 'RECORDING_VIDEO' && current !== 'RECORDING_AUDIO_FALLBACK') {
      return;
    }

    const capturedDuration = elapsedRef.current;
    setRecorderStatus('STOPPING', 'Finalizing emergency recording...');

    try {
      if (current === 'RECORDING_VIDEO') {
        cameraRef.current?.stopRecording();
        // Video result resolves inside recordAsync continuation.
        return;
      }

      await audioRecorder.stop();
      const rawUri = audioRecorder.uri;
      await finalizeCapturedMedia(
        rawUri,
        'audio',
        autoStopped ? MAX_SOS_RECORDING_SEC : capturedDuration,
        autoStopped,
        reasonPrefix
      );
    } catch (error) {
      setRecorderStatus(
        'ERROR',
        `Unable to stop active recording cleanly: ${error instanceof Error ? error.message : String(error)}`
      );
    }
  };

  useImperativeHandle(ref, () => ({
    stopCapture: async () => {
      await stopHardwareAndFinalize(false);
    },
  }));

  useEffect(() => {
    if (!active || !incidentId) {
      return;
    }

    if (startedForIncidentRef.current === incidentId) {
      return;
    }

    startedForIncidentRef.current = incidentId;
    finalizedRef.current = false;
    setSavedSummary(null);
    setElapsedSec(0);
    elapsedRef.current = 0;

    let cancelled = false;

    const bootstrapCapture = async () => {
      setRecorderStatus('CHECKING', 'Checking pre-granted Camera & Microphone permissions...');

      const [camPerm, micPerm] = await Promise.all([
        Camera.getCameraPermissionsAsync(),
        getRecordingPermissionsAsync(),
      ]);

      if (cancelled) return;

      if (camPerm.granted && micPerm.granted) {
        setCameraGranted(true);
        return;
      }

      setCameraGranted(false);
      if (micPerm.granted) {
        await startAudioFallback(
          'Camera permission not granted — recording emergency audio fallback.'
        );
      } else {
        setRecorderStatus(
          'NO_PERMISSIONS',
          'Emergency auto-recording not started: Camera & Microphone permissions were not granted before SOS.'
        );
      }
    };

    void bootstrapCapture();

    return () => {
      cancelled = true;
    };
  }, [active, incidentId]);

  useEffect(() => {
    if (status !== 'RECORDING_VIDEO' && status !== 'RECORDING_AUDIO_FALLBACK') {
      return;
    }

    const timer = setInterval(() => {
      if (startMsRef.current <= 0) return;
      const secs = Math.floor((Date.now() - startMsRef.current) / 1000);
      elapsedRef.current = secs;
      setElapsedSec(secs);

      if (secs >= MAX_SOS_RECORDING_SEC) {
        clearInterval(timer);
        void stopHardwareAndFinalize(true, '2-minute limit reached.');
      }
    }, 500);

    return () => clearInterval(timer);
  }, [status]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (
        nextState !== 'active' &&
        statusRef.current === 'RECORDING_VIDEO'
      ) {
        // Android camera capture cannot safely persist in background: finalize cleanly.
        void stopHardwareAndFinalize(
          false,
          'App moved to background; video recording finalized.'
        );
      }
    });

    return () => sub.remove();
  }, []);

  const handleCameraReady = () => {
    if (!active || !incidentId || finalizedRef.current || statusRef.current === 'RECORDING_VIDEO') {
      return;
    }

    setTimeout(async () => {
      if (!cameraRef.current || !activeIncidentRef.current || finalizedRef.current) {
        await startAudioFallback(
          'Camera preview unavailable — switched to microphone audio fallback.'
        );
        return;
      }

      try {
        activeMediaRef.current = 'video';
        startMsRef.current = Date.now();
        elapsedRef.current = 0;
        setElapsedSec(0);
        setRecorderStatus(
          'RECORDING_VIDEO',
          'Automatic video + audio recording active and linked to this SOS.'
        );

        await setAudioModeAsync({
          allowsRecording: true,
          playsInSilentMode: true,
          interruptionMode: 'duckOthers',
        });

        const result = await cameraRef.current.recordAsync({
          maxDuration: MAX_SOS_RECORDING_SEC + 5,
        });

        const isAuto = elapsedRef.current >= MAX_SOS_RECORDING_SEC - 2;
        await finalizeCapturedMedia(
          result?.uri,
          'video',
          isAuto ? MAX_SOS_RECORDING_SEC : elapsedRef.current,
          isAuto
        );
      } catch (error) {
        console.warn('[EmergencyAutoRecorder] Video recording fallback triggered:', error);
        setCameraGranted(false);
        await startAudioFallback(
          'Video camera unavailable — switched to emergency audio fallback.'
        );
      }
    }, 180);
  };

  if (!active || !incidentId) {
    return null;
  }

  const isRecording =
    status === 'RECORDING_VIDEO' || status === 'RECORDING_AUDIO_FALLBACK';

  return (
    <View style={recorderStyles.card}>
      <View style={recorderStyles.headerRow}>
        <Text style={recorderStyles.title}>Emergency Evidence Capture</Text>
        <View
          style={[
            recorderStyles.badge,
            isRecording ? recorderStyles.badgeActive : recorderStyles.badgeMuted,
          ]}
        >
          <Text
            style={[
              recorderStyles.badgeText,
              isRecording && recorderStyles.badgeTextActive,
            ]}
          >
            {status === 'RECORDING_VIDEO'
              ? `● VIDEO+AUDIO ${formatElapsed(elapsedSec)}`
              : status === 'RECORDING_AUDIO_FALLBACK'
              ? `● AUDIO FALLBACK ${formatElapsed(elapsedSec)}`
              : status}
          </Text>
        </View>
      </View>

      {cameraGranted && !finalizedRef.current && status !== 'NO_PERMISSIONS' && status !== 'SAVED' && (
        <View style={recorderStyles.previewWrap}>
          <CameraView
            ref={cameraRef}
            style={recorderStyles.cameraPreview}
            facing="back"
            mode="video"
            mute={false}
            onCameraReady={handleCameraReady}
          />
          <Text style={recorderStyles.previewCaption}>
            Rear camera recording automatically for incident {incidentId}
          </Text>
        </View>
      )}

      <Text style={recorderStyles.noteText}>
        {savedSummary ||
          statusNote ||
          'Preparing automatic emergency capture...'}
      </Text>

      {isRecording && (
        <Pressable
          style={recorderStyles.stopCaptureBtn}
          onPress={() => void stopHardwareAndFinalize(false, 'Saved early by user.')}
          accessibilityRole="button"
        >
          <Text style={recorderStyles.stopCaptureBtnText}>
            Stop & Save Evidence Now
          </Text>
        </Pressable>
      )}
    </View>
  );
});

const recorderStyles = StyleSheet.create({
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#FCA5A5',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
    marginBottom: 8,
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#172A3A',
    flex: 1,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeActive: {
    backgroundColor: '#B54545',
  },
  badgeMuted: {
    backgroundColor: '#E2E8F0',
  },
  badgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#1E293B',
  },
  badgeTextActive: {
    color: '#FFFFFF',
  },
  previewWrap: {
    marginBottom: 8,
    borderRadius: 10,
    overflow: 'hidden',
    backgroundColor: '#0F172A',
  },
  cameraPreview: {
    width: '100%',
    height: 150,
  },
  previewCaption: {
    color: '#E2E8F0',
    fontSize: 11,
    paddingHorizontal: 10,
    paddingVertical: 5,
    backgroundColor: 'rgba(15, 23, 42, 0.85)',
  },
  noteText: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  stopCaptureBtn: {
    marginTop: 10,
    backgroundColor: '#1E293B',
    borderRadius: 8,
    paddingVertical: 9,
    alignItems: 'center',
  },
  stopCaptureBtnText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
});
