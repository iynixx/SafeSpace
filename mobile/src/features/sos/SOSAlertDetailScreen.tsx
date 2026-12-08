import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import * as Location from 'expo-location';
import { authService } from '../../services/authService';
import {
  getIncidentDetailApi,
  type SOSIncidentDetail,
} from '../../services/sosApiService';
import { notificationNavigationService } from '../../services/notificationNavigationService';

export default function SOSAlertDetailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ incidentId?: string | string[] }>();

  const rawParam = Array.isArray(params.incidentId)
    ? params.incidentId[0]
    : params.incidentId;
  const incidentId =
    (typeof rawParam === 'string' && rawParam.trim()) ||
    notificationNavigationService.consumePendingAlert()?.incidentId ||
    '';

  const [loading, setLoading] = useState(true);
  const [incident, setIncident] = useState<SOSIncidentDetail | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [addressLabel, setAddressLabel] = useState<string | null>(null);

  const loadIncidentDetails = useCallback(
    async (silent = false) => {
      if (!incidentId) {
        setErrorMessage('No SOS incident ID was provided in this alert.');
        setLoading(false);
        return;
      }

      const session = authService.getCurrentUser();
      if (!session || !session.token) {
        notificationNavigationService.setPendingAlert({ incidentId });
        router.replace('/login' as any);
        return;
      }

      if (!silent) {
        setLoading(true);
      }

      const res = await getIncidentDetailApi(incidentId);
      if (!res.success || !res.data) {
        setErrorMessage(
          res.error ||
            'Unable to access this SOS emergency record. You may not be an authorized trusted contact, or the alert may have expired.'
        );
        setLoading(false);
        return;
      }

      setErrorMessage(null);
      setIncident(res.data);
      setLoading(false);

      if (
        res.data.latitude !== null &&
        res.data.longitude !== null
      ) {
        try {
          const places = await Location.reverseGeocodeAsync({
            latitude: res.data.latitude,
            longitude: res.data.longitude,
          });
          const first = places[0];
          const formatted = [
            first?.name,
            first?.street,
            first?.district || first?.city,
            first?.region,
          ]
            .filter(Boolean)
            .join(', ');
          if (formatted) {
            setAddressLabel(formatted);
          }
        } catch {
          // Reverse geocoding is optional; coordinates and Google Maps link remain available.
        }
      }
    },
    [incidentId, router]
  );

  useEffect(() => {
    void loadIncidentDetails(false);
  }, [loadIncidentDetails]);

  useEffect(() => {
    if (
      !incident ||
      incident.status === 'RESOLVED' ||
      incident.status === 'CANCELLED'
    ) {
      return;
    }

    const interval = setInterval(() => {
      void loadIncidentDetails(true);
    }, 5000);

    return () => clearInterval(interval);
  }, [incident, loadIncidentDetails]);

  const openGoogleMaps = async (directions: boolean) => {
    if (!incident || incident.latitude === null || incident.longitude === null) {
      return;
    }

    const lat = incident.latitude;
    const lng = incident.longitude;
    const url = directions
      ? `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`
      : `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert(
        'Unable to Open Maps',
        'Could not launch Google Maps on this device.'
      );
    }
  };

  const handleCall999 = () => {
    Alert.alert(
      'Call Emergency Services — 999',
      'Open the phone dialer with 999 prefilled?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Dialer',
          onPress: () => void Linking.openURL('tel:999'),
        },
      ]
    );
  };

  const isClosed =
    incident?.status === 'RESOLVED' || incident?.status === 'CANCELLED';

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.container}>
        {loading ? (
          <View style={styles.centerCard}>
            <ActivityIndicator size="large" color="#B54545" />
            <Text style={styles.loadingText}>
              Loading protected SOS emergency details...
            </Text>
          </View>
        ) : errorMessage || !incident ? (
          <View style={styles.errorCard}>
            <Text style={styles.errorTitle}>Emergency Details Unavailable</Text>
            <Text style={styles.errorBody}>
              {errorMessage || 'Incident could not be loaded.'}
            </Text>
            <Pressable
              style={styles.retryBtn}
              onPress={() => void loadIncidentDetails(false)}
            >
              <Text style={styles.retryBtnText}>Retry</Text>
            </Pressable>
            <Pressable
              style={styles.secondaryBtn}
              onPress={() => router.replace('/')}
            >
              <Text style={styles.secondaryBtnText}>Go to SafeSpace Home</Text>
            </Pressable>
          </View>
        ) : (
          <>
            <View
              style={[
                styles.statusBanner,
                isClosed
                  ? styles.statusBannerClosed
                  : incident.status === 'ACKNOWLEDGED'
                  ? styles.statusBannerAck
                  : styles.statusBannerActive,
              ]}
            >
              <Text style={styles.bannerEyebrow}>
                {isClosed
                  ? 'SOS SESSION ENDED'
                  : incident.status === 'ACKNOWLEDGED'
                  ? 'SOS ACKNOWLEDGED BY CAMPUS SAFETY'
                  : 'ACTIVE EMERGENCY SOS ALERT'}
              </Text>
              <Text style={styles.bannerIncidentId}>{incident.incidentId}</Text>
              <Text style={styles.bannerMeta}>
                Status: {incident.status} • Mode:{' '}
                {incident.mode && incident.mode !== 'NONE'
                  ? incident.mode.replace(/_/g, ' ')
                  : 'Emergency SOS'}
              </Text>
              <Text style={styles.bannerMeta}>
                Triggered: {new Date(incident.createdAt).toLocaleString()}
              </Text>
              {incident.acknowledgedBy && (
                <Text style={styles.bannerMeta}>
                  Responder: {incident.acknowledgedBy}
                </Text>
              )}
              {incident.resolvedAt && (
                <Text style={styles.bannerMeta}>
                  Resolved: {new Date(incident.resolvedAt).toLocaleString()}
                </Text>
              )}
            </View>

            <View style={styles.card}>
              <View style={styles.cardHeaderRow}>
                <Text style={styles.cardTitle}>Victim Latest Location</Text>
                <Pressable
                  onPress={() => void loadIncidentDetails(false)}
                  style={styles.refreshChip}
                >
                  <Text style={styles.refreshChipText}>↻ Refresh</Text>
                </Pressable>
              </View>

              {incident.latitude !== null && incident.longitude !== null ? (
                <>
                  {addressLabel && (
                    <Text style={styles.addressText}>{addressLabel}</Text>
                  )}

                  <View style={styles.coordGrid}>
                    <View style={styles.coordItem}>
                      <Text style={styles.coordLabel}>Latitude</Text>
                      <Text style={styles.coordValue}>
                        {incident.latitude.toFixed(6)}
                      </Text>
                    </View>
                    <View style={styles.coordItem}>
                      <Text style={styles.coordLabel}>Longitude</Text>
                      <Text style={styles.coordValue}>
                        {incident.longitude.toFixed(6)}
                      </Text>
                    </View>
                  </View>

                  <Text style={styles.accuracyText}>
                    GPS Accuracy:{' '}
                    {incident.accuracy !== null
                      ? `± ${incident.accuracy.toFixed(1)} meters`
                      : 'Unavailable'}
                  </Text>

                  <Pressable
                    style={styles.mapsPrimaryBtn}
                    onPress={() => void openGoogleMaps(true)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.mapsPrimaryBtnText}>
                      Navigate in Google Maps →
                    </Text>
                  </Pressable>

                  <Pressable
                    style={styles.mapsSecondaryBtn}
                    onPress={() => void openGoogleMaps(false)}
                    accessibilityRole="button"
                  >
                    <Text style={styles.mapsSecondaryBtnText}>
                      View Pin on Google Maps
                    </Text>
                  </Pressable>
                </>
              ) : (
                <Text style={styles.noCoordsText}>
                  GPS coordinates have not been attached yet. Tap Refresh in a
                  few seconds as the sender device acquires GPS lock.
                </Text>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.cardTitle}>Emergency Actions</Text>
              <Pressable
                style={styles.call999Btn}
                onPress={handleCall999}
                accessibilityRole="button"
              >
                <Text style={styles.call999BtnText}>
                  Call Emergency Services — 999
                </Text>
              </Pressable>

              <Pressable
                style={styles.secondaryBtn}
                onPress={() => router.replace('/')}
                accessibilityRole="button"
              >
                <Text style={styles.secondaryBtnText}>
                  Back to SafeSpace Home
                </Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F8F7',
  },
  container: {
    padding: 18,
    paddingBottom: 36,
  },
  centerCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 28,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#E2E8F0',
    marginTop: 24,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 14,
    color: '#475569',
    textAlign: 'center',
  },
  errorCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 20,
    borderWidth: 1,
    borderColor: '#FECACA',
    marginTop: 16,
  },
  errorTitle: {
    fontSize: 17,
    fontWeight: '800',
    color: '#B91C1C',
    marginBottom: 8,
  },
  errorBody: {
    fontSize: 13.5,
    color: '#475569',
    lineHeight: 20,
    marginBottom: 16,
  },
  statusBanner: {
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1.5,
  },
  statusBannerActive: {
    backgroundColor: '#FEF2F2',
    borderColor: '#EF4444',
  },
  statusBannerAck: {
    backgroundColor: '#ECFDF5',
    borderColor: '#10B981',
  },
  statusBannerClosed: {
    backgroundColor: '#F1F5F9',
    borderColor: '#94A3B8',
  },
  bannerEyebrow: {
    fontSize: 11.5,
    fontWeight: '800',
    letterSpacing: 0.6,
    color: '#991B1B',
    marginBottom: 4,
  },
  bannerIncidentId: {
    fontSize: 20,
    fontWeight: '800',
    color: '#172A3A',
    marginBottom: 6,
  },
  bannerMeta: {
    fontSize: 13,
    color: '#334155',
    marginTop: 2,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#172A3A',
    marginBottom: 6,
  },
  refreshChip: {
    backgroundColor: '#E6F4F1',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  refreshChipText: {
    color: '#247D78',
    fontSize: 12,
    fontWeight: '700',
  },
  addressText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#172A3A',
    marginBottom: 10,
    lineHeight: 20,
  },
  coordGrid: {
    flexDirection: 'row',
    gap: 10,
    marginBottom: 8,
  },
  coordItem: {
    flex: 1,
    backgroundColor: '#F8FAFC',
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  coordLabel: {
    fontSize: 11,
    color: '#64748B',
    fontWeight: '600',
  },
  coordValue: {
    fontSize: 14,
    fontWeight: '700',
    color: '#172A3A',
    marginTop: 2,
  },
  accuracyText: {
    fontSize: 12.5,
    color: '#64748B',
    marginBottom: 12,
  },
  noCoordsText: {
    fontSize: 13.5,
    color: '#64748B',
    lineHeight: 20,
  },
  mapsPrimaryBtn: {
    backgroundColor: '#247D78',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginBottom: 8,
  },
  mapsPrimaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  mapsSecondaryBtn: {
    backgroundColor: '#E6F4F1',
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: 'center',
  },
  mapsSecondaryBtnText: {
    color: '#175E59',
    fontSize: 13.5,
    fontWeight: '700',
  },
  call999Btn: {
    backgroundColor: '#B54545',
    borderRadius: 10,
    paddingVertical: 13,
    alignItems: 'center',
    marginTop: 6,
    marginBottom: 10,
  },
  call999BtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  retryBtn: {
    backgroundColor: '#247D78',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryBtn: {
    backgroundColor: '#E2E8F0',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  secondaryBtnText: {
    color: '#1E293B',
    fontSize: 13.5,
    fontWeight: '700',
  },
});
