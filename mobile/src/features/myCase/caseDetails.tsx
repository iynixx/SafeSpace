import React from 'react';
import {
  Alert,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { CASE_COLORS, myCaseStyles as styles } from '../../styles/MyCasestyles';
import { CaseStatus, IncidentCase } from '../../features/report/types';
import { ReporterContact } from '../../services/caseApiService';

interface Props {
  caseItem: (IncidentCase & { userId?: string }) | null;
  onClose: () => void;
  showLifecycleProgress?: boolean;
  showReporterContact?: boolean;
  reporterContact?: ReporterContact;
}

const STATUS_STEPS: CaseStatus[] = ['Submitted', 'Under Review', 'Closed'];

// Ensure Cloudinary MP4 videos use H.264/AAC encoding for device playback
function getPlayableEvidenceUrl(uri: string, mimeType?: string): string {
  const isVideo = mimeType === 'video/mp4' || uri.toLowerCase().endsWith('.mp4');
  if (isVideo && uri.includes('/video/upload/') && !uri.includes('/ac_aac')) {
    return uri.replace('/video/upload/', '/video/upload/vc_h264,ac_aac/');
  }
  return uri;
}

export default function CaseDetailModal({
  caseItem,
  onClose,
  showLifecycleProgress = true,
  showReporterContact = false,
  reporterContact,
}: Props) {
  if (!caseItem) return null;

  const currentStepIndex = STATUS_STEPS.indexOf(caseItem.status);
  const attachments = caseItem.attachments || [];

  return (
    <Modal
      visible={caseItem !== null}
      animationType="fade"
      transparent
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View
        style={[
          styles.modalOverlay,
          {
            flex: 1,
            backgroundColor: 'rgba(15, 23, 42, 0.78)',
            justifyContent: 'center',
            padding: 20,
          },
        ]}
      >
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />

        <View style={[styles.modalCard, { maxHeight: '76%', paddingVertical: 16 }]}>
          <View style={styles.caseHeaderRow}>
            <Text style={styles.caseIdText}>{caseItem.caseId}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: CASE_COLORS.teal }}>
              {caseItem.status}
            </Text>
          </View>

          <ScrollView
            style={[styles.detailScroll, { flexShrink: 1 }]}
            contentContainerStyle={{ paddingBottom: 20 }}
            showsVerticalScrollIndicator
          >
            {/* Reporter contact details shown in Administrator view */}
            {showReporterContact && (
              <>
                <Text style={[styles.detailLabel, { marginTop: 0 }]}>
                  Reporter Email
                </Text>
                <Text style={styles.detailValue}>
                  {!caseItem.userId
                    ? 'Not available'
                    : reporterContact?.email || 'Loading...'}
                </Text>

                <Text style={styles.detailLabel}>Reporter Phone</Text>
                <Text style={styles.detailValue}>
                  {!caseItem.userId
                    ? 'Not available'
                    : reporterContact?.phoneNumber || 'Loading...'}
                </Text>
              </>
            )}

            <Text
              style={[
                styles.detailLabel,
                !showReporterContact && { marginTop: 0 },
              ]}
            >
              Category
            </Text>
            <Text style={styles.detailValue}>{caseItem.category}</Text>

            <Text style={styles.detailLabel}>Incident Date & Time</Text>
            <Text style={styles.detailValue}>{caseItem.occurredAt}</Text>

            <Text style={styles.detailLabel}>Location</Text>
            <Text style={styles.detailValue}>{caseItem.locationText}</Text>

            <Text style={styles.detailLabel}>Narrative Description</Text>
            <Text style={styles.detailValue}>{caseItem.description}</Text>

            {showLifecycleProgress && (
              <>
                <Text style={styles.detailLabel}>Case Lifecycle Progress</Text>
                {STATUS_STEPS.map((step, index) => {
                  const isCompleted = index <= currentStepIndex;
                  return (
                    <View key={step} style={styles.timelineRow}>
                      <View
                        style={
                          isCompleted
                            ? styles.timelineDotActive
                            : styles.timelineDotPending
                        }
                      />
                      <Text
                        style={[
                          styles.timelineText,
                          !isCompleted && { color: CASE_COLORS.textMuted },
                        ]}
                      >
                        {step}
                        {step === caseItem.status ? ' (Current)' : ''}
                      </Text>
                    </View>
                  );
                })}
              </>
            )}

            {/* Attached evidence list with external cloud link viewer */}
            <Text style={styles.detailLabel}>
              Linked Evidence ({attachments.length})
            </Text>
            {attachments.length === 0 ? (
              <Text style={styles.detailValue}>No evidence files attached.</Text>
            ) : (
              attachments.map((file) => (
                <View
                  key={file.id}
                  style={[
                    styles.attachmentRow,
                    {
                      flexDirection: 'row',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      paddingVertical: 10,
                    },
                  ]}
                >
                  <View style={{ flex: 1, paddingRight: 10 }}>
                    <Text style={styles.attachmentTitle} numberOfLines={1}>
                      {file.label}
                    </Text>
                    <Text style={styles.attachmentMeta}>
                      {file.source} • {file.durationOrSize}
                    </Text>
                  </View>

                  {file.uri && (
                    <Pressable
                      style={{
                        backgroundColor: CASE_COLORS.teal,
                        paddingVertical: 6,
                        paddingHorizontal: 12,
                        borderRadius: 6,
                      }}
                      onPress={() => {
                        if (file.uri?.startsWith('http')) {
                          void Linking.openURL(
                            getPlayableEvidenceUrl(file.uri, file.type)
                          );
                        } else {
                          Alert.alert(
                            'Local File Only',
                            'This file was attached from local device storage without a cloud URL.'
                          );
                        }
                      }}
                    >
                      <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                        View
                      </Text>
                    </Pressable>
                  )}
                </View>
              ))
            )}

            <Text style={styles.detailLabel}>Last Updated</Text>
            <Text style={styles.detailValue}>{caseItem.updatedAt}</Text>
          </ScrollView>

          <TouchableOpacity
            activeOpacity={0.7}
            style={[styles.primaryButton, { marginTop: 12 }]}
            onPress={onClose}
          >
            <Text style={styles.primaryButtonText}>Close Details</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}