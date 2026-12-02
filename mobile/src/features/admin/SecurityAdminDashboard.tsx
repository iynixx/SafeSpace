import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
  Linking,
  Alert,
} from 'react-native';
import {
  getActiveIncidentsApi,
  acknowledgeSOSApi,
  SOSIncidentDetail,
} from '../../services/sosApiService';
import { authService, UserSession } from '../../services/authService';

interface SecurityAdminDashboardProps {
  onSwitchToStudent?: () => void;
  onLogout?: () => void;
}

const FILTER_CATEGORIES = ['All', 'Submitted', 'Under Review', 'Closed'] as const;
type FilterCategory = (typeof FILTER_CATEGORIES)[number];

export default function SecurityAdminDashboard({
  onSwitchToStudent,
  onLogout,
}: SecurityAdminDashboardProps) {
  const [incidents, setIncidents] = useState<SOSIncidentDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingIncidentId, setActingIncidentId] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<FilterCategory>('All');
  const currentUser: UserSession = authService.getCurrentUser() || {
    userId: 'USR-ADMIN-01',
    email: 'security@usm.my',
    fullName: 'Officer Razak (USM Security Command)',
    role: 'ROLE_ADMIN',
    token: 'DEMO-TOKEN-ADMIN',
  };

  useEffect(() => {
    void fetchActiveIncidents();
    const interval = setInterval(() => {
      void fetchActiveIncidents(true);
    }, 5000); // 5-second polling for live alert updates
    return () => clearInterval(interval);
  }, []);

  const fetchActiveIncidents = async (silent = false) => {
    if (!silent) setLoading(true);
    const res = await getActiveIncidentsApi();
    if (res.success && res.data) {
      setIncidents(res.data);
    }
    if (!silent) setLoading(false);
  };

  const handleAcknowledge = async (incident: SOSIncidentDetail) => {
    setActingIncidentId(incident.incidentId);
    const res = await acknowledgeSOSApi(
      incident.incidentId,
      currentUser.fullName,
      'Campus Patrol Unit Alpha dispatched to coordinates'
    );

    if (res.success) {
      Alert.alert(
        'Patrol Dispatched',
        `Incident ${incident.incidentId} acknowledged. Student screen has been notified that your patrol is en route.`
      );
      void fetchActiveIncidents(true);
    } else {
      Alert.alert('Error', res.error || 'Failed to acknowledge incident.');
    }
    setActingIncidentId(null);
  };

  const handleOpenMap = (lat: number | null, lon: number | null, studentId: string) => {
    if (lat === null || lon === null) {
      Alert.alert('No GPS', 'Student has not yet acquired GPS coordinates.');
      return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
    void Linking.openURL(url);
  };

  const filteredIncidents = incidents.filter((incident) => {
    if (selectedCategory === 'All') return true;
    const normalizedStatus = String(incident.status).toUpperCase();

    if (selectedCategory === 'Submitted') {
      return normalizedStatus === 'SUBMITTED' || normalizedStatus === 'ACTIVE';
    }
    if (selectedCategory === 'Under Review') {
      return normalizedStatus === 'UNDER REVIEW' || normalizedStatus === 'ACKNOWLEDGED';
    }
    if (selectedCategory === 'Closed') {
      return normalizedStatus === 'CLOSED' || normalizedStatus === 'RESOLVED';
    }
    return true;
  });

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

      {/* Incident Queue Section Header */}
      <View style={adminStyles.queueHeaderRow}>
        <Text style={adminStyles.queueTitle}>
          🚨 Live Emergency Incidents ({filteredIncidents.length})
        </Text>
        <Pressable
          style={adminStyles.refreshBtn}
          onPress={() => fetchActiveIncidents()}
          accessibilityRole="button"
        >
          <Text style={adminStyles.refreshBtnText}>⟳ Refresh</Text>
        </Pressable>
      </View>

      {/* Category Filter Pills */}
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={adminStyles.filterRow}
      >
        {FILTER_CATEGORIES.map((category) => {
          const isActive = selectedCategory === category;
          return (
            <Pressable
              key={category}
              onPress={() => setSelectedCategory(category)}
              accessibilityRole="button"
              accessibilityState={{ selected: isActive }}
              style={[
                adminStyles.filterPill,
                isActive && adminStyles.filterPillActive,
              ]}
            >
              <Text
                style={[
                  adminStyles.filterPillText,
                  isActive && adminStyles.filterPillTextActive,
                ]}
              >
                {category}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {loading ? (
        <ActivityIndicator size="large" color="#B54545" style={{ marginTop: 24 }} />
      ) : filteredIncidents.length === 0 ? (
        <View style={adminStyles.emptyCard}>
          <Text style={adminStyles.emptyIcon}>🛡️</Text>
          <Text style={adminStyles.emptyTitle}>Campus All Clear</Text>
          <Text style={adminStyles.emptySub}>
            No active SOS distress signals currently reported on campus.
          </Text>
        </View>
      ) : (
        filteredIncidents.map((incident) => {
          const isAck = incident.status === 'ACKNOWLEDGED';

          return (
            <View
              key={incident.incidentId}
              style={[adminStyles.incidentCard, isAck && adminStyles.incidentCardAck]}
            >
              <View style={adminStyles.cardTopRow}>
                <View>
                  <Text style={adminStyles.incidentIdText}>{incident.incidentId}</Text>
                  <Text style={adminStyles.studentText}>
                    User: <Text style={{ fontWeight: 'bold' }}>{incident.studentId}</Text>
                  </Text>
                </View>

                <View
                  style={[
                    adminStyles.statusPill,
                    isAck ? adminStyles.statusPillAck : adminStyles.statusPillAlert,
                  ]}
                >
                  <Text
                    style={[
                      adminStyles.statusPillText,
                      isAck ? adminStyles.statusPillTextAck : adminStyles.statusPillTextAlert,
                    ]}
                  >
                    {isAck ? '✓ PATROL DISPATCHED' : '● ACTION REQUIRED'}
                  </Text>
                </View>
              </View>

              {/* Incident Details */}
              <View style={adminStyles.detailsBox}>
                <Text style={adminStyles.detailLine}>
                  Mode: <Text style={adminStyles.bold}>{incident.mode}</Text>
                </Text>
                <Text style={adminStyles.detailLine}>
                  Time Triggered:{' '}
                  <Text style={adminStyles.bold}>
                    {new Date(incident.createdAt).toLocaleTimeString()}
                  </Text>
                </Text>
                <Text style={adminStyles.detailLine}>
                  Coordinates:{' '}
                  {incident.latitude !== null && incident.longitude !== null ? (
                    <Text style={[adminStyles.bold, { color: '#00695C' }]}>
                      {incident.latitude.toFixed(5)}, {incident.longitude.toFixed(5)}{' '}
                      {incident.accuracy ? `(±${incident.accuracy.toFixed(0)}m)` : ''}
                    </Text>
                  ) : (
                    <Text style={{ fontStyle: 'italic', color: '#D32F2F' }}>
                      GPS Fix Pending...
                    </Text>
                  )}
                </Text>
                {incident.acknowledgedBy && (
                  <Text style={[adminStyles.detailLine, { color: '#2E7D32', marginTop: 4 }]}>
                    Acknowledged by: <Text style={adminStyles.bold}>{incident.acknowledgedBy}</Text>
                  </Text>
                )}
              </View>

              {/* Action Buttons */}
              <View style={adminStyles.actionRow}>
                <Pressable
                  style={adminStyles.mapBtn}
                  onPress={() =>
                    handleOpenMap(incident.latitude, incident.longitude, incident.studentId)
                  }
                  accessibilityRole="button"
                >
                  <Text style={adminStyles.mapBtnText}>🗺️ View on Maps</Text>
                </Pressable>

                {!isAck && (
                  <Pressable
                    style={[
                      adminStyles.ackBtn,
                      actingIncidentId === incident.incidentId && { opacity: 0.5 },
                    ]}
                    onPress={() => handleAcknowledge(incident)}
                    disabled={actingIncidentId === incident.incidentId}
                    accessibilityRole="button"
                  >
                    {actingIncidentId === incident.incidentId ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={adminStyles.ackBtnText}>🚨 Dispatch Patrol Unit</Text>
                    )}
                  </Pressable>
                )}
              </View>
            </View>
          );
        })
      )}

      <Text style={adminStyles.footerNote}>
        SafeSpace Campus Safety & Security Subsystem • CAT304 Official Administration Module
      </Text>
    </ScrollView>
  );
}

const adminStyles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0F172A',
  },
  content: {
    padding: 18,
    paddingTop: 24,
    paddingBottom: 40,
  },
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
  btnGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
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
  switchBtnText: {
    color: '#94A3B8',
    fontSize: 11,
    fontWeight: '600',
  },
  logoutBtn: {
    backgroundColor: '#DC2626',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  logoutBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  officerTitle: {
    fontSize: 17,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 2,
  },
  officerSub: {
    fontSize: 12,
    color: '#94A3B8',
  },
  queueHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  queueTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  refreshBtn: {
    backgroundColor: '#1E293B',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: '#334155',
  },
  refreshBtnText: {
    color: '#38BDF8',
    fontSize: 12,
    fontWeight: '600',
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 16,
  },
  filterPill: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 999,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
  },
  filterPillActive: {
    backgroundColor: '#38BDF8',
    borderColor: '#38BDF8',
  },
  filterPillText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#94A3B8',
  },
  filterPillTextActive: {
    color: '#0F172A',
    fontWeight: 'bold',
  },
  emptyCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#334155',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 10,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 4,
  },
  emptySub: {
    fontSize: 12,
    color: '#64748B',
    textAlign: 'center',
    lineHeight: 16,
  },
  incidentCard: {
    backgroundColor: '#1E293B',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderLeftWidth: 5,
    borderLeftColor: '#EF4444',
    borderWidth: 1,
    borderColor: '#334155',
  },
  incidentCardAck: {
    borderLeftColor: '#10B981',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  incidentIdText: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },
  studentText: {
    fontSize: 12,
    color: '#94A3B8',
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusPillAlert: {
    backgroundColor: '#7F1D1D',
  },
  statusPillAck: {
    backgroundColor: '#064E3B',
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: 'bold',
  },
  statusPillTextAlert: {
    color: '#FCA5A5',
  },
  statusPillTextAck: {
    color: '#6EE7B7',
  },
  detailsBox: {
    backgroundColor: '#0F172A',
    borderRadius: 8,
    padding: 10,
    marginBottom: 12,
  },
  detailLine: {
    fontSize: 12,
    color: '#94A3B8',
    marginBottom: 3,
  },
  bold: {
    fontWeight: 'bold',
    color: '#F1F5F9',
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mapBtn: {
    flex: 1,
    backgroundColor: '#334155',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  mapBtnText: {
    color: '#E2E8F0',
    fontSize: 12,
    fontWeight: '600',
  },
  ackBtn: {
    flex: 2,
    backgroundColor: '#DC2626',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ackBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  footerNote: {
    color: '#475569',
    fontSize: 11,
    textAlign: 'center',
    marginTop: 20,
    lineHeight: 16,
  },
});