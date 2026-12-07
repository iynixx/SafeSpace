import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AdminCasesTab from '../features/admin/AdminCasesTab';
import CaseDetailModal from '../features/myCase/caseDetails';
import { IncidentCase } from '../features/report/types';
import { authService } from '../services/authService';
import { ReporterContact } from '../services/caseApiService';

export default function AdminCasesScreen() {
  const currentUser = authService.getCurrentUser();
  const officerName = currentUser?.fullName || 'Officer Razak (USM Security Command)';
  const [selectedAdminCase, setSelectedAdminCase] = useState<IncidentCase | null>(null);
  const [selectedReporter, setSelectedReporter] = useState<ReporterContact | undefined>(undefined);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F6F8F7' }} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 36 }}>
        <AdminCasesTab
          officerName={officerName}
          onSelectCase={(item, reporter) => {
            setSelectedAdminCase(item);
            setSelectedReporter(reporter);
          }}
        />
      </ScrollView>

      {/* Placed OUTSIDE ScrollView so it centers on screen on both Phone and Laptop */}
      <CaseDetailModal
        caseItem={selectedAdminCase}
        onClose={() => {
          setSelectedAdminCase(null);
          setSelectedReporter(undefined);
        }}
        showLifecycleProgress={false}
        showReporterContact
        reporterContact={selectedReporter}
      />
    </SafeAreaView>
  );
}