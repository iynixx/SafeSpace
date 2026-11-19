import React, { useEffect, useState } from 'react';
import {
  Alert,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { evidenceStyles as styles } from '../../styles/evidenceStyles';
import {
  EvidenceLifecycleState,
  EvidenceRecord,
  MediaType,
} from './evidenceTypes';

const MAX_DURATION_SEC = 900; // 15 minutes per SafeSpace specification

const INITIAL_EVIDENCE: EvidenceRecord[] = [
  {
    id: 'evi_demo_001',
    mediaType: 'audio',
    durationSec: 215,
    createdAt: '2026-11-18 14:20',
    autoStopped: false,
    state: 'DRAFT_SAVED',
    locked: false,
    fileSizeLabel: '3.4 MB',
    sha256Preview: '9f86d081884c7d65...a495991b7852b855',
    storagePath: 'local://private/drafts/evi_demo_001.m4a',
  },
  {
    id: 'evi_demo_002',
    mediaType: 'video',
    durationSec: 900,
    createdAt: '2026-11-17 09:05',
    autoStopped: true,
    state: 'LOCKED',
    locked: true,
    fileSizeLabel: '48.2 MB',
    sha256Preview: '4b227777d4dd1fc6...8b9e3b8d9a1c4f02',
    storagePath: 'evidence/student_test/evi_demo_002/v1.enc',
  },
];

function formatSeconds(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function EvidenceScreen() {
  const [selectedMediaType, setSelectedMediaType] = useState<MediaType>('audio');
  const [permissionGranted, setPermissionGranted] = useState<boolean>(true);
  const [recorderState, setRecorderState] = useState<EvidenceLifecycleState>('IDLE');
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [evidenceList, setEvidenceList] = useState<EvidenceRecord[]>(INITIAL_EVIDENCE);
  const [selectedItem, setSelectedItem] = useState<EvidenceRecord | null>(null);

  const isRecording = recorderState === 'RECORDING';

  // Timer & 15-minute (900s) automatic stop rule
  useEffect(() => {
    if (!isRecording) return;

    const interval = setInterval(() => {
      setElapsedSec((prev) => {
        if (prev + 1 >= MAX_DURATION_SEC) {
          clearInterval(interval);
          handleAutoStopAtLimit();
          return MAX_DURATION_SEC;
        }
        return prev + 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [isRecording]);

  const handleStartRecording = () => {
    if (!permissionGranted) {
      setRecorderState('PERMISSION_REQUIRED');
      Alert.alert(
        'Permission Required',
        `Please grant ${selectedMediaType === 'audio' ? 'Microphone' : 'Camera & Microphone'} access before recording.`
      );
      return;
    }
    setElapsedSec(0);
    setRecorderState('RECORDING');
  };

  // Manual stop (< 15 min) -> Saves as Draft for later attachment to Incident Report
  const handleManualStop = () => {
    const finalDuration = Math.max(elapsedSec, 1);
    setRecorderState('STOPPING');

    const newId = `evi_${Date.now().toString().slice(-6)}`;
    const newDraft: EvidenceRecord = {
      id: newId,
      mediaType: selectedMediaType,
      durationSec: finalDuration,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      autoStopped: false,
      state: 'DRAFT_SAVED',
      locked: false,
      fileSizeLabel: selectedMediaType === 'audio' ? '1.2 MB' : '8.6 MB',
      sha256Preview: 'e3b0c44298fc1c14...7852b855a495991b',
      storagePath: `local://private/drafts/${newId}.${
        selectedMediaType === 'audio' ? 'm4a' : 'mp4'
      }`,
    };

    setEvidenceList((prev) => [newDraft, ...prev]);
    setElapsedSec(0);
    setRecorderState('IDLE');

    Alert.alert(
      'Draft Saved Locally',
      'Stopped before 15 minutes. Saved to your Evidence Vault as a Draft so you can attach it to an Incident Report later.'
    );
  };

  // Auto-stop at 15 minutes -> Queues encrypted upload and locks read-only
  const handleAutoStopAtLimit = () => {
    setRecorderState('STOPPING');
    const newId = `evi_${Date.now().toString().slice(-6)}`;

    const autoLockedItem: EvidenceRecord = {
      id: newId,
      mediaType: selectedMediaType,
      durationSec: MAX_DURATION_SEC,
      createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      autoStopped: true,
      state: 'LOCKED',
      locked: true,
      fileSizeLabel: selectedMediaType === 'audio' ? '14.8 MB' : '62.5 MB',
      sha256Preview: '7d865e959b246691...c9b5f2a10e48d311',
      storagePath: `evidence/student_test/${newId}/v1.enc`,
    };

    setEvidenceList((prev) => [autoLockedItem, ...prev]);
    setElapsedSec(0);
    setRecorderState('IDLE');

    Alert.alert(
      '15-Minute Limit Reached',
      'Recording stopped automatically at 15:00, queued for AES-256-GCM upload, locked read-only, and routed to the Admin 15-Minute Recordings queue.'
    );
  };

  // Helper button to test the 15-minute auto-stop without waiting 15 real minutes
  const handleSimulate15MinLimit = () => {
    if (!isRecording) return;
    setElapsedSec(898);
  };

  const handleDeleteDraft = (item: EvidenceRecord) => {
    if (item.locked) {
      Alert.alert(
        'Action Denied',
        '15-minute auto-uploaded evidence is locked read-only and cannot be deleted.'
      );
      return;
    }

    Alert.alert('Delete Local Draft?', `Remove ${item.id} from your local drafts?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          setEvidenceList((prev) => prev.filter((e) => e.id !== item.id));
          setSelectedItem(null);
        },
      },
    ]);
  };

  const remainingSec = Math.max(MAX_DURATION_SEC - elapsedSec, 0);

  return (
    <SafeAreaView style={styles.safeArea}>
      <ScrollView contentContainerStyle={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.title}>Smart Evidence Capture</Text>
          <Text style={styles.subtitle}>
            User-initiated audio/video recording with 15-minute auto-lock and SHA-256 integrity
            tracking.
          </Text>
        </View>

        {/* Recording Hub Card */}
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
              onPress={() => setSelectedMediaType('video')}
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

          {/* Permission Status Toggle */}
          <TouchableOpacity
            disabled={isRecording}
            style={styles.permissionRow}
            onPress={() => setPermissionGranted((prev) => !prev)}
          >
            <Text style={styles.permissionLabel}>
              {selectedMediaType === 'audio' ? 'Microphone' : 'Camera & Mic'} Permission:{' '}
              <Text
                style={
                  permissionGranted ? styles.permissionGrantedText : styles.permissionDeniedText
                }
              >
                {permissionGranted ? 'Granted' : 'Denied (Tap to toggle)'}
              </Text>
            </Text>
          </TouchableOpacity>

          {/* Timer Display */}
          <View style={styles.timerBox}>
            <Text style={styles.timerMain}>{formatSeconds(elapsedSec)}</Text>
            <Text style={styles.timerSub}>
              Remaining before 15-min auto-lock: {formatSeconds(remainingSec)}
            </Text>
            {isRecording && selectedMediaType === 'audio' && (
              <Text style={styles.foregroundNotice}>
                Foreground service active — recording continues while screen stays open.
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

        {/* Evidence Vault / My Activity */}
        <View style={styles.vaultHeader}>
          <Text style={styles.sectionTitle}>Evidence Vault (My Activity)</Text>
          <Text style={styles.vaultHint}>
            Drafts can be attached to Incident Reports. 15-min recordings are locked read-only.
          </Text>
        </View>

        {evidenceList.map((item) => (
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
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* Recording Details & Integrity Modal */}
      <Modal
        visible={selectedItem !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setSelectedItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            {selectedItem && (
              <>
                <Text style={styles.modalTitle}>Evidence Details</Text>
                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Evidence ID: </Text>
                  {selectedItem.id}
                </Text>
                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Media Type: </Text>
                  {selectedItem.mediaType.toUpperCase()}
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
                  <Text style={styles.detailLabel}>Integrity (SHA-256): </Text>
                  Verified ({selectedItem.sha256Preview})
                </Text>
                <Text style={styles.detailRow}>
                  <Text style={styles.detailLabel}>Storage Path: </Text>
                  {selectedItem.storagePath}
                </Text>

                <View style={styles.modalActions}>
                  {!selectedItem.locked ? (
                    <TouchableOpacity
                      style={styles.deleteBtn}
                      onPress={() => handleDeleteDraft(selectedItem)}
                    >
                      <Text style={styles.deleteBtnText}>Delete Draft</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.lockedBanner}>
                      <Text style={styles.lockedBannerText}>
                        Read-only locked record — available to authorised administrators.
                      </Text>
                    </View>
                  )}

                  <TouchableOpacity
                    style={styles.closeModalBtn}
                    onPress={() => setSelectedItem(null)}
                  >
                    <Text style={styles.closeModalBtnText}>Close</Text>
                  </TouchableOpacity>
                </View>
              </>
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}