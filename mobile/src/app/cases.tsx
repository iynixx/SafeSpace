import React, { useEffect, useState } from 'react';
import { subscribeToStudentCases } from '../services/caseApiService';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { CASE_COLORS, myCaseStyles as styles } from '../styles/MyCasestyles';
import CaseDetailModal from '../features/myCase/caseDetails';
import {
  CaseStatus,
  IncidentCase,
} from '../features/report/types';

const STATUS_FILTERS: Array<'All' | CaseStatus> = [
  'All',
  'Submitted',
  'Under Review',
  'Closed',
];

export default function CasesScreen() {
  const router = useRouter();
  const [cases, setCases] = useState<IncidentCase[]>([]);

  useEffect(() => {
    const unsubscribe = subscribeToStudentCases((liveCases) => {
      setCases(liveCases);
    });
    return () => unsubscribe();
  }, []);

  const [selectedFilter, setSelectedFilter] = useState<'All' | CaseStatus>('All');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCase, setSelectedCase] = useState<IncidentCase | null>(null);

  const filteredCases = cases.filter((item) => {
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

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        {/* Page Title */}
        <View style={styles.pageTitleContainer}>
          <Text style={styles.pageTitle}>My Submitted Cases</Text>
          <Text style={styles.pageSubtitle}>
            View your submitted incident cases and track their review progress.
          </Text>
        </View>

        {/* Search Input */}
        <TextInput
          style={styles.searchInput}
          value={searchQuery}
          onChangeText={setSearchQuery}
          placeholder="Search by Case ID (e.g., SS-2026-...), category, or location..."
          placeholderTextColor={CASE_COLORS.textMuted}
        />

        {/* Status Filter Chips */}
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

        {/* Student Case List */}
        {filteredCases.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyTitle}>No Cases Found</Text>
            <Text style={styles.emptySubtitle}>
              No submitted reports match your current filter.
            </Text>
            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => router.push('/reports')}
            >
              <Text style={styles.primaryButtonText}>+ Report an Incident</Text>
            </TouchableOpacity>
          </View>
        ) : (
          filteredCases.map((item) => {
            const badge = getStatusBadgeStyle(item.status);
            return (
              <View key={item.caseId} style={styles.card}>
                <View style={styles.caseHeaderRow}>
                  <Text style={styles.caseIdText}>{item.caseId}</Text>
                  <View style={[styles.statusBadge, { backgroundColor: badge.bg }]}>
                    <Text style={[styles.statusBadgeText, { color: badge.text }]}>
                      {item.status}
                    </Text>
                  </View>
                </View>

                <Text style={styles.caseCategory}>{item.category}</Text>
                <Text style={styles.caseMeta}>
                  {item.occurredAt} • {item.locationText}
                </Text>
                <Text style={styles.caseDescription} numberOfLines={2}>
                  {item.description}
                </Text>

                <View style={styles.caseFooter}>
                  <Text style={styles.caseFooterText}>
                    Attachments: {item.attachments.length} file(s)
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setSelectedCase(item)}
                  >
                    <Text style={styles.viewDetailsLink}>View Receipt & Status →</Text>
                  </TouchableOpacity>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>

      {/* Read-Only Student Case Detail Modal */}
      <CaseDetailModal
        caseItem={selectedCase}
        onClose={() => setSelectedCase(null)}
      />
    </SafeAreaView>
  );
}