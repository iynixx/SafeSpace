import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import {
  acknowledgeSOSApi,
  getActiveIncidentsApi,
  SOSIncidentDetail,
} from '../../services/sosApiService';

interface AdminSosTabProps {
  officerName: string;
  onCountChange?: (count: number) => void;
}

export default function AdminSosTab({ officerName, onCountChange }: AdminSosTabProps) {
  const [incidents, setIncidents] = useState<SOSIncidentDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [actingIncidentId, setActingIncidentId] = useState<string | null>(null);

  const fetchActiveIncidents = async (silent = false) => {
    if (!silent) setLoading(true);
    const res = await getActiveIncidentsApi();
    if (res.success && res.data) {
      setIncidents(res.data);
      onCountChange?.(res.data.length);
    }
    if (!silent) setLoading(false);
  };

  useEffect(() => {
    void fetchActiveIncidents();
    const interval = setInterval(() => {
      void fetchActiveIncidents(true);
    }, 5000);
    return () => clearInterval(interval);
  }, []);

  const handleAcknowledge = async (incident: SOSIncidentDetail) => {
    setActingIncidentId(incident.incidentId);
    const res = await acknowledgeSOSApi(
      incident.incidentId,
      officerName,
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

  const handleOpenMap = (lat: number | null, lon: number | null) => {
    if (lat === null || lon === null) {
      Alert.alert('No GPS', 'Student has not yet acquired GPS coordinates.');
      return;
    }
    const url = `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
    void Linking.openURL(url);
  };

  return (
    <View>
      <View style={styles.queueHeaderRow}>
        <Text style={styles.queueTitle}>
          🚨 Live Emergency Incidents ({incidents.length})
        </Text>
        <Pressable
          style={styles.refreshBtn}
          onPress={() => fetchActiveIncidents()}
          accessibilityRole="button"
        >
          <Text style={styles.refreshBtnText}>⟳ Refresh</Text>
        </Pressable>
      </View>

      {loading ? (
        <ActivityIndicator size="large" color="#B54545" style={{ marginTop: 24 }} />
      ) : incidents.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.emptyIcon}>🛡️</Text>
          <Text style={styles.emptyTitle}>Campus All Clear</Text>
          <Text style={styles.emptySub}>
            No active SOS distress signals currently reported on campus.
          </Text>
        </View>
      ) : (
        incidents.map((incident) => {
          const isAck = incident.status === 'ACKNOWLEDGED';

          return (
            <View
              key={incident.incidentId}
              style={[styles.incidentCard, isAck && styles.incidentCardAck]}
            >
              <View style={styles.cardTopRow}>
                <View>
                  <Text style={styles.incidentIdText}>{incident.incidentId}</Text>
                  <Text style={styles.studentText}>
                    User: <Text style={{ fontWeight: 'bold' }}>{incident.studentId}</Text>
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    isAck ? styles.statusPillAck : styles.statusPillAlert,
                  ]}
                >
                  <Text
                    style={[
                      styles.statusPillText,
                      isAck ? styles.statusPillTextAck : styles.statusPillTextAlert,
                    ]}
                  >
                    {isAck ? '✓ PATROL DISPATCHED' : '● ACTION REQUIRED'}
                  </Text>
                </View>
              </View>

              <View style={styles.detailsBox}>
                <Text style={styles.detailLine}>
                  Mode: <Text style={styles.bold}>{incident.mode}</Text>
                </Text>
                <Text style={styles.detailLine}>
                  Time Triggered:{' '}
                  <Text style={styles.bold}>
                    {new Date(incident.createdAt).toLocaleTimeString()}
                  </Text>
                </Text>
                <Text style={styles.detailLine}>
                  Coordinates:{' '}
                  {incident.latitude !== null && incident.longitude !== null ? (
                    <Text style={[styles.bold, { color: '#00695C' }]}>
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
                  <Text style={[styles.detailLine, { color: '#2E7D32', marginTop: 4 }]}>
                    Acknowledged by: <Text style={styles.bold}>{incident.acknowledgedBy}</Text>
                  </Text>
                )}
              </View>

              <View style={styles.actionRow}>
                <Pressable
                  style={styles.mapBtn}
                  onPress={() => handleOpenMap(incident.latitude, incident.longitude)}
                  accessibilityRole="button"
                >
                  <Text style={styles.mapBtnText}>🗺️ View on Maps</Text>
                </Pressable>

                {!isAck && (
                  <Pressable
                    style={[
                      styles.ackBtn,
                      actingIncidentId === incident.incidentId && { opacity: 0.5 },
                    ]}
                    onPress={() => handleAcknowledge(incident)}
                    disabled={actingIncidentId === incident.incidentId}
                    accessibilityRole="button"
                  >
                    {actingIncidentId === incident.incidentId ? (
                      <ActivityIndicator size="small" color="#FFFFFF" />
                    ) : (
                      <Text style={styles.ackBtnText}>🚨 Dispatch Patrol Unit</Text>
                    )}
                  </Pressable>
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
    marginBottom: 14,
  },
  queueTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1D3442',
  },
  refreshBtn: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#CBD5D0',
  },
  refreshBtnText: {
    color: '#267D78',
    fontSize: 12,
    fontWeight: '700',
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E7ECE9',
  },
  emptyIcon: {
    fontSize: 36,
    marginBottom: 10,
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
  incidentCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 14,
    borderLeftWidth: 5,
    borderLeftColor: '#B33A45',
    borderWidth: 1,
    borderColor: '#E7ECE9',
  },
  incidentCardAck: {
    borderLeftColor: '#267D78',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  incidentIdText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1D3442',
  },
  studentText: {
    fontSize: 12,
    color: '#4A5D68',
    marginTop: 2,
  },
  statusPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusPillAlert: {
    backgroundColor: '#FEE2E2',
  },
  statusPillAck: {
    backgroundColor: '#E7ECE9',
  },
  statusPillText: {
    fontSize: 11,
    fontWeight: '700',
  },
  statusPillTextAlert: {
    color: '#B33A45',
  },
  statusPillTextAck: {
    color: '#267D78',
  },
  detailsBox: {
    backgroundColor: '#F7F9F7',
    borderRadius: 8,
    padding: 10,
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
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  mapBtn: {
    flex: 1,
    backgroundColor: '#E7ECE9',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
  },
  mapBtnText: {
    color: '#1D3442',
    fontSize: 12,
    fontWeight: '700',
  },
  ackBtn: {
    flex: 2,
    backgroundColor: '#B33A45',
    paddingVertical: 10,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ackBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});