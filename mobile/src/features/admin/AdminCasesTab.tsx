import React, { useEffect, useState } from 'react';
import {
  Alert,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import {
  fetchUserContactById,
  ReporterContact,
  subscribeToAllAdminCases,
  updateCaseStatusInFirebase,
} from '../../services/caseApiService';
import { CASE_COLORS } from '../../styles/MyCasestyles';
import { CaseStatus, IncidentCase } from '../report/types';

interface AdminCasesTabProps {
  officerName: string;
  onCountChange?: (count: number) => void;
  onSelectCase?: (item: IncidentCase, reporter?: ReporterContact) => void;
}

type CaseWithUserId = IncidentCase & { userId?: string };

const STATUS_FILTERS: Array<'All' | CaseStatus> = [
  'All',
  'Submitted',
  'Under Review',
  'Closed',
];

const CASE_STATUS_OPTIONS: CaseStatus[] = ['Submitted', 'Under Review', 'Closed'];

export default function AdminCasesTab({
  officerName,
  onCountChange,
  onSelectCase,
}: AdminCasesTabProps) {
  const [adminCases, setAdminCases] = useState<CaseWithUserId[]>([]);
  const [selectedFilter, setSelectedFilter] = useState<'All' | CaseStatus>('All');
  const [updatingCaseId, setUpdatingCaseId] = useState<string | null>(null);
  const [openDropdownCaseId, setOpenDropdownCaseId] = useState<string | null>(null);
  const [userContacts, setUserContacts] = useState<Record<string, ReporterContact>>({});

  // Subscribe to real-time incident cases from Firestore
  useEffect(() => {
    const unsubscribe = subscribeToAllAdminCases((liveCases) => {
      const typedCases = liveCases as CaseWithUserId[];
      setAdminCases(typedCases);
      onCountChange?.(typedCases.length);
    });
    return () => unsubscribe();
  }, []);

  // Look up user email & phone number from Firestore `users` by userId
  useEffect(() => {
    const missingUserIds = Array.from(
      new Set(
        adminCases
          .map((c) => c.userId)
          .filter((id): id is string => Boolean(id))
          .filter((id) => !userContacts[id])
      )
    );

    if (missingUserIds.length === 0) return;

    let cancelled = false;
    Promise.all(
      missingUserIds.map(async (uid) => {
        const contact = await fetchUserContactById(uid);
        return { uid, contact };
      })
    ).then((results) => {
      if (cancelled) return;
      setUserContacts((prev) => {
        const next = { ...prev };
        for (const { uid, contact } of results) {
          next[uid] = contact;
        }
        return next;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [adminCases, userContacts]);

  const filteredCases = adminCases.filter(
    (item) => selectedFilter === 'All' || item.status === selectedFilter
  );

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

  // Persist tracking status change to Firestore
  const handleSelectCaseStatus = async (item: CaseWithUserId, nextStatus: CaseStatus) => {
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
          Filter cases, tap View Details to inspect attached evidence, and update review status.
        </Text>
      </View>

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
          const reporter = item.userId ? userContacts[item.userId] : undefined;

          return (
            <View key={item.caseId} style={styles.caseCard}>
              {/* Non-clickable Card Header & Details */}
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
                  Reporter Email:{' '}
                  <Text style={styles.bold}>
                    {!item.userId ? 'Not available' : reporter?.email || 'Loading...'}
                  </Text>
                </Text>
                <Text style={styles.detailLine}>
                  Reporter Phone:{' '}
                  <Text style={styles.bold}>
                    {!item.userId ? 'Not available' : reporter?.phoneNumber || 'Loading...'}
                  </Text>
                </Text>
                <Text style={styles.detailLine}>
                  Occurred: <Text style={styles.bold}>{item.occurredAt}</Text>
                </Text>
                <Text style={styles.detailLine}>
                  Location: <Text style={styles.bold}>{item.locationText}</Text>
                </Text>
                <Text style={styles.descriptionText} numberOfLines={2}>
                  {item.description}
                </Text>
              </View>

              {/* Only clicking 'View Details' opens the Pop-up Modal */}
              <View style={styles.cardFooterRow}>
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => {
                    setOpenDropdownCaseId(null);
                    onSelectCase?.(item, reporter);
                  }}
                >
                  <Text style={styles.viewDetailsLink}>
                    View Details
                  </Text>
                </TouchableOpacity>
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
                            {option}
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
    marginBottom: 10,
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
  cardFooterRow: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    paddingTop: 8,
    paddingBottom: 10,
    marginBottom: 8,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#E7ECE9',
  },
  viewDetailsLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#267D78',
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