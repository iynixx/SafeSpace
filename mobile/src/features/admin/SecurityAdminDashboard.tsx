import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { authService, UserSession } from '../../services/authService';
import AdminCasesTab from './AdminCasesTab';
import AdminSosTab from './AdminSosTab';

interface SecurityAdminDashboardProps {
  onSwitchToStudent?: () => void;
  onLogout?: () => void;
}

export default function SecurityAdminDashboard({
  onSwitchToStudent,
  onLogout,
}: SecurityAdminDashboardProps) {
  const [adminTab, setAdminTab] = useState<'sos' | 'cases'>('sos');
  const [sosCount, setSosCount] = useState<number>(0);
  const [casesCount, setCasesCount] = useState<number>(0);

  const currentUser: UserSession = authService.getCurrentUser() || {
    userId: 'USR-ADMIN-01',
    email: 'security@usm.my',
    fullName: 'Officer Razak (USM Security Command)',
    role: 'ROLE_ADMIN',
    token: 'DEMO-TOKEN-ADMIN',
  };

  return (
    <ScrollView style={adminStyles.container} contentContainerStyle={adminStyles.content}>
      {/* Security Header Banner */}
      <View style={adminStyles.headerCard}>
        <View style={adminStyles.topActionRow}>
          <View style={adminStyles.securityBadge}>
            <Text style={adminStyles.securityBadgeText}>🛡️ USM SECURITY COMMAND</Text>
          </View>
          <View style={adminStyles.btnGroup}>
            {onSwitchToStudent && (
              <Pressable
                style={adminStyles.switchBtn}
                onPress={onSwitchToStudent}
                accessibilityRole="button"
              >
                <Text style={adminStyles.switchBtnText}>⇄ User View</Text>
              </Pressable>
            )}
            {onLogout && (
              <Pressable
                style={adminStyles.logoutBtn}
                onPress={onLogout}
                accessibilityRole="button"
              >
                <Text style={adminStyles.logoutBtnText}>Sign Out</Text>
              </Pressable>
            )}
          </View>
        </View>

        <Text style={adminStyles.officerTitle}>Admin</Text>
        <Text style={adminStyles.officerSub}>
          Campus Security Dispatcher • Active Monitoring Center
        </Text>
      </View>

      {/* Admin Navigation Menu: Live SOS vs Incident Cases */}
      <View style={adminStyles.menuTabRow}>
        <Pressable
          style={[adminStyles.menuTabBtn, adminTab === 'sos' && adminStyles.menuTabBtnActive]}
          onPress={() => setAdminTab('sos')}
          accessibilityRole="button"
        >
          <Text
            style={[adminStyles.menuTabText, adminTab === 'sos' && adminStyles.menuTabTextActive]}
          >
            🚨 Live SOS ({sosCount})
          </Text>
        </Pressable>

        <Pressable
          style={[adminStyles.menuTabBtn, adminTab === 'cases' && adminStyles.menuTabBtnActive]}
          onPress={() => setAdminTab('cases')}
          accessibilityRole="button"
        >
          <Text
            style={[
              adminStyles.menuTabText,
              adminTab === 'cases' && adminStyles.menuTabTextActive,
            ]}
          >
            📋 Incident Cases ({casesCount})
          </Text>
        </Pressable>
      </View>

      {/* Tab Content */}
      {adminTab === 'sos' ? (
        <AdminSosTab officerName={currentUser.fullName} onCountChange={setSosCount} />
      ) : (
        <AdminCasesTab officerName={currentUser.fullName} onCountChange={setCasesCount} />
      )}

      <Text style={adminStyles.footerNote}>
        SafeSpace Campus Safety & Security Subsystem • CAT304 Official Administration Module
      </Text>
    </ScrollView>
  );
}

const adminStyles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0F172A' },
  content: { padding: 18, paddingTop: 24, paddingBottom: 40 },
  headerCard: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: '#334155',
  },
  topActionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 12,
  },
  btnGroup: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  securityBadge: {
    backgroundColor: '#1E3A8A',
    borderColor: '#3B82F6',
    borderWidth: 1,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  securityBadgeText: {
    color: '#93C5FD',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  switchBtn: {
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  switchBtnText: { color: '#94A3B8', fontSize: 11, fontWeight: '600' },
  logoutBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  logoutBtnText: { color: '#FFFFFF', fontSize: 11, fontWeight: 'bold' },
  officerTitle: { fontSize: 17, fontWeight: 'bold', color: '#F8FAFC', marginBottom: 2 },
  officerSub: { fontSize: 12, color: '#94A3B8' },
  menuTabRow: {
    flexDirection: 'row',
    backgroundColor: '#1E293B',
    borderRadius: 12,
    padding: 4,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#334155',
    gap: 6,
  },
  menuTabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  menuTabBtnActive: { backgroundColor: '#2563EB' },
  menuTabText: { color: '#94A3B8', fontSize: 13, fontWeight: '700' },
  menuTabTextActive: { color: '#FFFFFF' },
  footerNote: {
    color: '#475569',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 16,
  },
});