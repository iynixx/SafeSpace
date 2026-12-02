import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  subscribeToAllAdminCases,
  updateCaseStatusInFirebase,
} from '../../services/caseApiService';
import { CaseStatus, IncidentCase } from '../report/types';

interface AdminCasesTabProps {
  officerName: string;
  onCountChange?: (count: number) => void;
}

const CASE_STATUS_OPTIONS: CaseStatus[] = ['Submitted', 'Under Review', 'Closed'];

function getPlayableEvidenceUrl(uri: string, mimeType?: string): string {
  const isVideo = mimeType === 'video/mp4' || uri.toLowerCase().endsWith('.mp4');
  if (isVideo && uri.includes('/video/upload/') && !uri.includes('/ac_aac')) {
    return uri.replace('/video/upload/', '/video/upload/vc_h264,ac_aac/');
  }
  return uri;
}

export default function AdminCasesTab({ officerName, onCountChange }: AdminCasesTabProps) {
  const [adminCases, setAdminCases] = useState<IncidentCase[]>([]);
  const [updatingCaseId, setUpdatingCaseId] = useState<string | null>(null);
  const [openDropdownCaseId, setOpenDropdownCaseId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToAllAdminCases((liveCases) => {
      setAdminCases(liveCases);
      onCountChange?.(liveCases.length);
    });
    return () => unsubscribe();
  }, []);

  const handleSelectCaseStatus = async (item: IncidentCase, nextStatus: CaseStatus) => {
    setOpenDropdownCaseId(null);
    if (item.status === nextStatus) return;

    setUpdatingCaseId(item.caseId);
    try {
      await updateCaseStatusInFirebase(item.caseId, nextStatus);
      Alert.alert('Status Updated', `${item.caseId} is now marked as ${nextStatus}.`);
    } catch {
      Alert.alert('Update Failed', 'Could not update case status in Firestore.');
    } finally {
      setUpdatingCaseId(null);
    }
  };

  return (
    <View>
      <View style={styles.queueHeaderRow}>
        <Text style={styles.queueTitle}>
          📋 Incident Dossiers ({adminCases.length})
        </Text>
      </View>

      {adminCases.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>📂</Text>
          <Text style={styles.emptyTitle}>No Incident Cases Yet</Text>
          <Text style={styles.emptySub}>
            Submitted student reports and 15-minute auto-locked recordings will appear here.
          </Text>
        </View>
      ) : (
        adminCases.map((item) => {
          const isClosed = item.status === 'Closed';
          const isReview = item.status === 'Under Review';

          return (
            <View
              key={item.caseId}
              style={[
                styles.caseCard,
                {
                  borderLeftColor: isClosed
                    ? '#10B981'
                    : isReview
                    ? '#F59E0B'
                    : '#3B82F6',
                },
              ]}
            >
              <View style={styles.cardTopRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.caseIdText}>{item.caseId}</Text>
                  <Text style={styles.categoryText}>{item.category}</Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    {
                      backgroundColor: isClosed
                        ? '#064E3B'
                        : isReview
                        ? '#78350F'
                        : '#1E3A8A',
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      {
                        color: isClosed
                          ? '#6EE7B7'
                          : isReview
                          ? '#FCD34D'
                          : '#93C5FD',
                      },
                    ]}
                  >
                    {item.status.toUpperCase()}
                  </Text>
                </View>
              </View>

              <View style={styles.detailsBox}>
                <Text style={styles.detailLine}>
                  Occurred: <Text style={styles.bold}>{item.occurredAt}</Text>
                </Text>
                <Text style={styles.detailLine}>
                  Location: <Text style={styles.bold}>{item.locationText}</Text>
                </Text>
                <Text style={[styles.detailLine, { marginTop: 4 }]}>
                  {item.description}
                </Text>

                {item.attachments && item.attachments.length > 0 && (
                  <View style={styles.attachmentSection}>
                    <Text style={styles.attachmentHeader}>
                      Attached Evidence ({item.attachments.length}):
                    </Text>
                    {item.attachments.map((file) => (
                      <View key={file.id} style={styles.evidenceItemBox}>
                        <Text style={styles.evidenceItemTitle}>
                          {file.label} • {file.durationOrSize}
                        </Text>
                        {file.sha256 && (
                          <Text style={styles.evidenceHashText} numberOfLines={1}>
                            SHA-256: {file.sha256}
                          </Text>
                        )}
                        {file.uri && (
                          <Pressable
                            style={styles.openEvidenceBtn}
                            onPress={() => {
                              if (file.uri?.startsWith('http')) {
                                const playableUrl = getPlayableEvidenceUrl(file.uri, file.type);
                                void Linking.openURL(playableUrl);
                              } else {
                                Alert.alert(
                                  'Local File Only',
                                  'This file was attached from local device storage without a cloud URL.'
                                );
                              }
                            }}
                            accessibilityRole="button"
                          >
                            <Text style={styles.openEvidenceBtnText}>
                              ▶ Open Attached Evidence
                            </Text>
                          </Pressable>
                        )}
                      </View>
                    ))}
                  </View>
                )}
              </View>

              {/* Status Dropdown Selector */}
              <View style={styles.dropdownWrapper}>
                <Text style={styles.dropdownLabel}>Update Case Status:</Text>
                <Pressable
                  style={[
                    styles.dropdownTrigger,
                    updatingCaseId === item.caseId && { opacity: 0.5 },
                  ]}
                  disabled={updatingCaseId === item.caseId}
                  onPress={() =>
                    setOpenDropdownCaseId((prev) =>
                      prev === item.caseId ? null : item.caseId
                    )
                  }
                  accessibilityRole="button"
                >
                  <Text style={styles.dropdownTriggerText}>
                    {updatingCaseId === item.caseId
                      ? 'Updating status...'
                      : `Status: ${item.status}`}
                  </Text>
                  <Text style={styles.dropdownChevron}>
                    {openDropdownCaseId === item.caseId ? '▲' : '▼'}
                  </Text>
                </Pressable>

                {openDropdownCaseId === item.caseId && (
                  <View style={styles.dropdownMenu}>
                    {CASE_STATUS_OPTIONS.map((option) => {
                      const isCurrent = item.status === option;
                      return (
                        <Pressable
                          key={option}
                          style={[
                            styles.dropdownOption,
                            isCurrent && styles.dropdownOptionActive,
                          ]}
                          onPress={() => handleSelectCaseStatus(item, option)}
                          accessibilityRole="button"
                        >
                          <Text
                            style={[
                              styles.dropdownOptionText,
                              isCurrent && styles.dropdownOptionTextActive,
                            ]}
                          >
                            {isCurrent ? `✓ ${option}` : option}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>
            </View>
          );
        })
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  queueHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  queueTitle: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
  emptyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyIcon: { fontSize: 36, marginBottom: 10 },
  emptyTitle: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC', marginBottom: 4 },
  emptySub: { fontSize: 12, color: '#64748B', textAlign: 'center', lineHeight: 16 },
  caseCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderLeftWidth: 5,
    borderWidth: 1,
    borderColor: '#334155',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  caseIdText: { fontSize: 16, fontWeight: 'bold', color: '#F8FAFC' },
  categoryText: { fontSize: 12, color: '#94A3B8', marginTop: 2 },
  statusPill: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 6 },
  statusPillText: { fontSize: 10, fontWeight: 'bold' },
  detailsBox: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  detailLine: { fontSize: 12, color: '#94A3B8', marginBottom: 3 },
  bold: { fontWeight: 'bold', color: '#F1F5F9' },
  attachmentSection: {
    marginTop: 8,
    paddingTop: 8,
    borderTopWidth: 1,
    borderTopColor: '#1E293B',
    gap: 8,
  },
  attachmentHeader: { fontSize: 12, fontWeight: '700', color: '#E2E8F0' },
  evidenceItemBox: {
    backgroundColor: '#1E293B',
    borderRadius: 8,
    padding: 8,
    borderWidth: 1,
    borderColor: '#334155',
  },
  evidenceItemTitle: { fontSize: 12, fontWeight: '600', color: '#F8FAFC' },
  evidenceHashText: { fontSize: 11, color: '#94A3B8', marginTop: 2 },
  openEvidenceBtn: {
    marginTop: 6,
    backgroundColor: '#0F766E',
    paddingVertical: 7,
    paddingHorizontal: 10,
    borderRadius: 6,
    alignItems: 'center',
  },
  openEvidenceBtnText: { color: '#FFFFFF', fontSize: 12, fontWeight: '700' },
  dropdownWrapper: { marginTop: 4 },
  dropdownLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#94A3B8',
    marginBottom: 6,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownTriggerText: { color: '#F8FAFC', fontSize: 13, fontWeight: '700' },
  dropdownChevron: { color: '#94A3B8', fontSize: 11 },
  dropdownMenu: {
    marginTop: 4,
    backgroundColor: '#0F172A',
    borderWidth: 1,
    borderColor: '#475569',
    borderRadius: 8,
    overflow: 'hidden',
  },
  dropdownOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1E293B',
  },
  dropdownOptionActive: { backgroundColor: '#1E3A8A' },
  dropdownOptionText: { color: '#CBD5E1', fontSize: 13, fontWeight: '600' },
  dropdownOptionTextActive: { color: '#93C5FD', fontWeight: '700' },
});