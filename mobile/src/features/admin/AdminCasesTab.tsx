import React, { useEffect, useState } from 'react';
import {
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  subscribeToAllAdminCases,
  updateCaseStatusInFirebase,
} from '../../services/caseApiService';
import { CASE_COLORS } from '../../styles/MyCasestyles';
import { CaseStatus, IncidentCase } from '../report/types';

interface AdminCasesTabProps {
  officerName: string;
  onCountChange?: (count: number) => void;
}

const STATUS_FILTERS: Array<'All' | CaseStatus> = [
  'All',
  'Submitted',
  'Under Review',
  'Closed',
];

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
  const [selectedFilter, setSelectedFilter] = useState<'All' | CaseStatus>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [updatingCaseId, setUpdatingCaseId] = useState<string | null>(null);
  const [openDropdownCaseId, setOpenDropdownCaseId] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeToAllAdminCases((liveCases) => {
      setAdminCases(liveCases);
      onCountChange?.(liveCases.length);
    });
    return () => unsubscribe();
  }, []);

  const filteredCases = adminCases.filter((item) => {
    const matchesStatus =
      selectedFilter === 'All' || item.status === selectedFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesQuery =
      !query ||
      item.caseId.toLowerCase().includes(query) ||
      item.category.toLowerCase().includes(query) ||
      item.locationText.toLowerCase().includes(query);
    return matchesStatus && matchesQuery;
  });

  const getStatusBadgeStyle = (status: CaseStatus) => {
    switch (status) {
      case 'Submitted':
        return { bg: CASE_COLORS.statusSubmittedBg, text: CASE_COLORS.navy };
      case 'Under Review':
        return { bg: CASE_COLORS.statusReviewBg, text: CASE_COLORS.amber };
      case 'Closed':
        return { bg: CASE_COLORS.statusClosedBg, text: CASE_COLORS.teal };
    }
  };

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
      <View style={styles.pageHeader}>
        <Text style={styles.pageTitle}>Incident Cases ({filteredCases.length})</Text>
        <Text style={styles.pageSubtitle}>
          Filter submitted dossiers, inspect attached evidence, and update review status.
        </Text>
      </View>

      {/* Search Input */}
      <TextInput
        style={styles.searchInput}
        value={searchQuery}
        onChangeText={setSearchQuery}
        placeholder="Search by Case ID, category, or location..."
        placeholderTextColor="#7A8B94"
      />

      {/* Status Filter Tabs: All | Submitted | Under Review | Closed */}
      <View style={styles.filterRow}>
        {STATUS_FILTERS.map((filter) => {
          const active = selectedFilter === filter;
          return (
            <TouchableOpacity
              key={filter}
              style={[styles.filterChip, active && styles.filterChipActive]}
              onPress={() => setSelectedFilter(filter)}
            >
              <Text
                style={[styles.filterChipText, active && styles.filterChipTextActive]}
              >
                {filter}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {filteredCases.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyTitle}>No Incident Cases Found</Text>
          <Text style={styles.emptySub}>
            No submitted reports or auto-locked recordings match the selected filter.
          </Text>
        </View>
      ) : (
        filteredCases.map((item) => {
          const badge = getStatusBadgeStyle(item.status);

          return (
            <View key={item.caseId} style={styles.caseCard}>
              <View style={styles.cardTopRow}>
                <View style={{ flex: 1, paddingRight: 8 }}>
                  <Text style={styles.caseIdText}>{item.caseId}</Text>
                  <Text style={styles.categoryText}>{item.category}</Text>
                </View>

                <View style={[styles.statusPill, { backgroundColor: badge.bg }]}>
                  <Text style={[styles.statusPillText, { color: badge.text }]}>
                    {item.status}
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
                <Text style={styles.descriptionText}>{item.description}</Text>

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

              {/* Tracking Status Dropdown */}
              <View style={styles.dropdownWrapper}>
                <Text style={styles.dropdownLabel}>Tracking Status:</Text>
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
                      : item.status}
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
  pageHeader: {
    marginBottom: 14,
  },
  pageTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1D3442',
  },
  pageSubtitle: {
    fontSize: 13,
    color: '#4A5D68',
    marginTop: 4,
    lineHeight: 18,
  },
  searchInput: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5D0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 14,
    color: '#1D3442',
    marginBottom: 12,
  },
  filterRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 14,
  },
  filterChip: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5D0',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 7,
  },
  filterChipActive: {
    backgroundColor: '#1D3442',
    borderColor: '#1D3442',
  },
  filterChipText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#1D3442',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E7ECE9',
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1D3442',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 13,
    color: '#4A5D68',
    textAlign: 'center',
    lineHeight: 18,
  },
  caseCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E7ECE9',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  caseIdText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1D3442',
  },
  categoryText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#267D78',
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusPillText: {
    fontSize: 12,
    fontWeight: '700',
  },
  detailsBox: {
    backgroundColor: '#F7F9F7',
    borderRadius: 8,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#E7ECE9',
  },
  detailLine: {
    fontSize: 12,
    color: '#4A5D68',
    marginBottom: 3,
  },
  bold: {
    fontWeight: '700',
    color: '#1D3442',
  },
  descriptionText: {
    fontSize: 13,
    color: '#1D3442',
    lineHeight: 19,
    marginTop: 6,
  },
  attachmentSection: {
    marginTop: 10,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#E7ECE9',
    gap: 8,
  },
  attachmentHeader: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D3442',
  },
  evidenceItemBox: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    padding: 10,
    borderWidth: 1,
    borderColor: '#CBD5D0',
  },
  evidenceItemTitle: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D3442',
  },
  evidenceHashText: {
    fontSize: 11,
    color: '#4A5D68',
    marginTop: 2,
  },
  openEvidenceBtn: {
    marginTop: 8,
    backgroundColor: '#267D78',
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  openEvidenceBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  dropdownWrapper: {
    marginTop: 2,
  },
  dropdownLabel: {
    fontSize: 12,
    fontWeight: '700',
    color: '#1D3442',
    marginBottom: 6,
  },
  dropdownTrigger: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F7F9F7',
    borderWidth: 1,
    borderColor: '#CBD5D0',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
  },
  dropdownTriggerText: {
    color: '#1D3442',
    fontSize: 13,
    fontWeight: '700',
  },
  dropdownChevron: {
    color: '#4A5D68',
    fontSize: 11,
  },
  dropdownMenu: {
    marginTop: 4,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CBD5D0',
    borderRadius: 8,
    overflow: 'hidden',
  },
  dropdownOption: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#E7ECE9',
  },
  dropdownOptionActive: {
    backgroundColor: '#E7ECE9',
  },
  dropdownOptionText: {
    color: '#1D3442',
    fontSize: 13,
    fontWeight: '600',
  },
  dropdownOptionTextActive: {
    color: '#267D78',
    fontWeight: '700',
  },
});