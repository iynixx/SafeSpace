import React from 'react';
import { ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AdminCasesTab from '../features/admin/AdminCasesTab';
import { authService } from '../services/authService';

export default function AdminCasesScreen() {
  const currentUser = authService.getCurrentUser();
  const officerName = currentUser?.fullName || 'Officer Razak (USM Security Command)';

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#F6F8F7' }} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: 36 }}>
        <AdminCasesTab officerName={officerName} />
      </ScrollView>
    </SafeAreaView>
  );
}