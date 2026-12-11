import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StatusBar,
  Linking,
  Alert,
} from 'react-native';

import { styles } from '../../styles/sosStyles';
import {
  getCurrentGPSLocation,
  type GPSCoordinates,
} from '../../services/locationService';
import {
  activateSOSApi,
  updateSOSLocationApi,
  terminateSOSApi,
  checkSOSBackendHealth,
  getIncidentDetailApi,
  type SOSIncidentStatus,
  type EmergencyMode as ApiEmergencyMode,
} from '../../services/sosApiService';
import { emergencySessionStore } from '../../services/emergencySessionStore';
import { authService, UserRole, UserSession } from '../../services/authService';
import {
  sosAudioService,
  type AlarmStateSnapshot,
} from '../../services/sosAudioService';
import { useRouter } from 'expo-router';
import EscapeModeView from './EscapeModeView';
import HideRescueModeView from './HideRescueModeView';
import SafeDirectoryView from './SafeDirectoryView';
import TrustedContactsView from './TrustedContactsView';
import {
  EmergencyAutoRecorder,
  type EmergencyAutoRecorderHandle,
} from './EmergencyAutoRecorder';
import SecurityAdminDashboard from '../admin/SecurityAdminDashboard';

type EmergencyMode = 'escape' | 'hide' | null;

export default function SOSScreen() {
  const router = useRouter();
  const [userSession, setUserSession] = useState<UserSession | null>(authService.getCurrentUser());

  useEffect(() => {
    const session = authService.getCurrentUser();
    if (!session) {
      router.replace('/login' as any);
    } else {
      setUserSession(session);
    }
  }, []);

  const currentUser: UserSession = userSession || {
    userId: 'USR-STUDENT-01',
    email: 'student@usm.my',
    fullName: 'Xin Yi (Student)',
    role: 'ROLE_STUDENT',
    token: '',
  };
  const currentStudentId = currentUser.userId;

  // Restore initial state from persistent store if screen was unmounted/reopened
  const restoredSession = emergencySessionStore.getState();

  const [backendOnline, setBackendOnline] = useState<boolean | null>(null);
  const [backendStatusText, setBackendStatusText] = useState<string>('Connecting to backend...');

  // GPS state
  const [location, setLocation] = useState<GPSCoordinates | null>(restoredSession.location);
  const [loadingLocation, setLoadingLocation] = useState(false);
  const [locationMessage, setLocationMessage] = useState(
    restoredSession.location ? 'GPS location available.' : 'Location has not been requested.'
  );

  // Real backend SOS session state (restored if active)
  const [incidentId, setIncidentId] = useState<string | null>(restoredSession.incidentId);
  const [incidentStatus, setIncidentStatus] = useState<SOSIncidentStatus | null>(restoredSession.incidentStatus);
  const [alertNotice, setAlertNotice] = useState<string | null>(restoredSession.alertNotice);
  const [isActivating, setIsActivating] = useState(false);

  // Response mode
  const [selectedMode, setSelectedMode] = useState<EmergencyMode>(restoredSession.selectedMode);

  // Non-Emergency Directory Toggle (when SOS is not active)
  const [showDirectory, setShowDirectory] = useState(false);

  // Expandable sections
  const [showGPSDetails, setShowGPSDetails] = useState(false);

  const [alarmState, setAlarmState] = useState<AlarmStateSnapshot>(
    sosAudioService.getAlarmSnapshot()
  );

  const requestId = useRef(0);
  const loadingLocationRef = useRef(false);
  const autoRecorderRef = useRef<EmergencyAutoRecorderHandle | null>(null);

  useEffect(() => {
    const unsubscribe = sosAudioService.subscribeAlarmState(setAlarmState);
    return unsubscribe;
  }, []);

  useEffect(() => {
    void verifyBackend();
    if (!location) {
      void handleGetLocation();
    }
  }, []);

  // Poll backend for real-time status updates (e.g. when Campus Security acknowledges the alert)
  useEffect(() => {
    if (!incidentId) return;

    const interval = setInterval(async () => {
      const res = await getIncidentDetailApi(incidentId);
      if (res.success && res.data) {
        if (res.data.status !== incidentStatus) {
          setIncidentStatus(res.data.status);
          if (res.data.status === 'ACKNOWLEDGED' && res.data.acknowledgedBy) {
            setAlertNotice(`✓ Alert acknowledged by ${res.data.acknowledgedBy}`);
          } else if (
            res.data.status === 'RESOLVED' ||
            res.data.status === 'CANCELLED'
          ) {
            sosAudioService.stopAlarm();
            await autoRecorderRef.current?.stopCapture();
            emergencySessionStore.clearSession();
            setIncidentId(null);
            setAlertNotice('SOS incident resolved.');
          }
        }
      }
    }, 3000);

    return () => clearInterval(interval);
  }, [incidentId, incidentStatus]);

  const verifyBackend = async () => {
    const res = await checkSOSBackendHealth();
    if (res.success && res.data) {
      const isUp = res.data.status === 'UP';
      setBackendOnline(isUp);
      setBackendStatusText(
        isUp
          ? '● Connected to Backend & Firebase Firestore'
          : `▲ ${res.data.message}`
      );
    } else {
      setBackendOnline(false);
      setBackendStatusText('▲ Backend Server Offline. Tap to Retry.');
    }
  };

  const handleGetLocation = async (activeIncidentId?: string) => {
    if (loadingLocationRef.current) return;
    loadingLocationRef.current = true;

    const currentRequest = ++requestId.current;
    setLoadingLocation(true);
    setLocationMessage('Retrieving GPS location...');

    try {
      const result = await getCurrentGPSLocation();
      if (currentRequest !== requestId.current) return;

      if (result.success) {
        setLocation(result.data);
        setLocationMessage('GPS location available.');
        emergencySessionStore.updateLocation(result.data);

        const targetIncident = activeIncidentId || incidentId;
        if (targetIncident) {
          void updateSOSLocationApi(targetIncident, result.data);
        }
      } else {
        setLocation(null);
        setLocationMessage(result.message);
      }
    } catch (error) {
      if (currentRequest !== requestId.current) return;
      console.error('GPS error:', error);
      setLocation(null);
      setLocationMessage('Unable to retrieve GPS location.');
    } finally {
      if (currentRequest === requestId.current) {
        loadingLocationRef.current = false;
        setLoadingLocation(false);
      }
    }
  };

  const handleActivateSOS = async () => {
    if (incidentId || isActivating) return;

    setIsActivating(true);
    setAlertNotice('Initiating emergency alert with backend...');

    try {
      const apiMode: ApiEmergencyMode =
        selectedMode === 'escape' ? 'ESCAPE' : selectedMode === 'hide' ? 'HIDE_AND_RESCUE' : 'NONE';

      const response = await activateSOSApi(currentStudentId, apiMode, location);

      if (response.success && response.data) {
        setIncidentId(response.data.incidentId);
        setIncidentStatus(response.data.status);
        setAlertNotice(response.data.message);

        emergencySessionStore.setSession(
          response.data.incidentId,
          response.data.status,
          response.data.message,
          selectedMode,
          location
        );

        void handleGetLocation(response.data.incidentId);
      } else {
        Alert.alert(
          'Alert Dispatch Issue',
          response.error || 'Could not communicate with the safety backend. You can still call 999 directly.'
        );
        setAlertNotice('Backend alert failed. Please use Emergency Call (999).');
      }
    } catch (err: any) {
      Alert.alert('Network Error', 'Unable to reach SafeSpace server. Please call 999 immediately.');
      setAlertNotice('Network unreachable. Please call 999.');
    } finally {
      setIsActivating(false);
    }
  };

  const handleSelectMode = (mode: EmergencyMode) => {
    if (!incidentId) {
      Alert.alert(
        'Activate SOS First',
        'Start an SOS emergency session before selecting an emergency response mode.'
      );
      return;
    }

    setSelectedMode(mode);
    emergencySessionStore.updateMode(mode);

    if (mode === 'escape') {
      void handleGetLocation();
    } else if (mode === 'hide') {
      setShowGPSDetails(false);
    }
  };

  const openPhoneDialer = async (number: string) => {
    try {
      await Linking.openURL(`tel:${number}`);
    } catch (error) {
      console.error('Dialer error:', error);
      Alert.alert('Unable to Open Dialer', 'The phone dialer could not be opened. Please dial 999 manually.');
    }
  };

  const handleEmergencyCall = () => {
    Alert.alert(
      'Emergency Services — 999',
      'Open the phone dialer with 999 prefilled? (Testing: remember not to place real calls)',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Open Dialer', onPress: () => void openPhoneDialer('999') },
      ]
    );
  };

  const stopSOSSession = async () => {
    sosAudioService.stopAlarm();
    await autoRecorderRef.current?.stopCapture();

    if (incidentId) {
      const activeId = incidentId;
      setAlertNotice('Resolving emergency session on backend...');
      await terminateSOSApi(activeId);
    }

    requestId.current += 1;
    loadingLocationRef.current = false;

    emergencySessionStore.clearSession();
    setIncidentId(null);
    setIncidentStatus(null);
    setSelectedMode(null);
    setLoadingLocation(false);
    setShowGPSDetails(false);
    setAlertNotice('SOS session resolved safely.');
  };

  const handleStopSOS = () => {
    Alert.alert(
      'End SOS Session?',
      'This will resolve the emergency incident and stop tracking updates.',
      [
        { text: 'Keep Active', style: 'cancel' },
        { text: 'End SOS', style: 'destructive', onPress: () => void stopSOSSession() },
      ]
    );
  };

  // If Admin role is active (via signed backend JWT), render the Admin Console
  if (currentUser.role === 'ROLE_ADMIN') {
    return (
      <SecurityAdminDashboard
        onLogout={() => {
          authService.logout();
          router.replace('/login' as any);
        }}
      />
    );
  }

  const sosActive = incidentId !== null;
  const isAcknowledged = incidentStatus === 'ACKNOWLEDGED';

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.content}>
      <StatusBar barStyle="dark-content" />

      {/* User Banner & Sign Out */}
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
        <Text style={{ fontSize: 13, color: '#172A3A', fontWeight: 'bold' }}>
          User
        </Text>
        <Pressable
          style={{ backgroundColor: '#FEE2E2', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }}
          onPress={() => {
            sosAudioService.stopAlarm();
            authService.logout();
            router.replace('/login' as any);
          }}
          accessibilityRole="button"
        >
          <Text style={{ color: '#DC2626', fontSize: 11, fontWeight: 'bold' }}>
            Sign Out
          </Text>
        </Pressable>
      </View>

      {/* Header */}
      <Text style={styles.title}>SOS & Emergency</Text>
      <Text style={styles.subtitle}>SafeSpace Emergency Routing Subsystem</Text>

      {/* Backend Health Banner */}
      <Pressable
        onPress={() => void verifyBackend()}
        style={[
          styles.warningBox,
          backendOnline === true && { backgroundColor: '#E8F5E9', borderColor: '#4CAF50' },
          backendOnline === false && { backgroundColor: '#FFEBEE', borderColor: '#F44336' },
        ]}
      >
        <Text
          style={[
            styles.warningText,
            backendOnline === true && { color: '#2E7D32' },
            backendOnline === false && { color: '#C62828' },
          ]}
        >
          {backendStatusText}
        </Text>
      </Pressable>

      {/* Primary SOS Action Card */}
      <View style={styles.sosCard}>
        {!sosActive ? (
          <>
            <Text style={styles.sectionTitle}>Trusted Contacts & Safe Zones</Text>
            <Text style={styles.description}>
              No SOS emergency is currently active. Trigger SOS directly from the main red SOS button on Home (with a 3-second cancellation countdown).
            </Text>

            <Pressable
              style={[styles.locationButton, { marginTop: 6 }]}
              onPress={() => router.replace('/')}
              accessibilityRole="button"
              accessibilityLabel="Return Home for SOS Button"
            >
              <Text style={styles.locationButtonText}>Return Home for SOS Button</Text>
            </Pressable>
          </>
        ) : (
          <View style={styles.activeSection}>
            <View
              style={[
                styles.activeStatusBox,
                isAcknowledged && { backgroundColor: '#E8F5E9', borderColor: '#2E7D32' },
              ]}
            >
              <Text
                style={[
                  styles.activeStatusText,
                  isAcknowledged && { color: '#1B5E20' },
                ]}
              >
                {isAcknowledged ? 'ACKNOWLEDGED' : 'SOS ACTIVE'} — {incidentId}
              </Text>
              <Text
                style={[
                  styles.activeDescription,
                  isAcknowledged && { color: '#2E7D32', fontWeight: 'bold' },
                ]}
              >
                Status: {incidentStatus}
              </Text>
              {alertNotice && (
                <Text
                  style={[
                    styles.activeDescription,
                    { fontStyle: 'italic', marginTop: 4 },
                    isAcknowledged && { color: '#1B5E20' },
                  ]}
                >
                  {alertNotice}
                </Text>
              )}
            </View>

            {/* SOS Alarm Indicator & Mute/Restart Control */}
            <View
              style={{
                backgroundColor:
                  alarmState.status === 'playing'
                    ? '#FEF2F2'
                    : alarmState.status === 'interrupted' || alarmState.status === 'error'
                    ? '#FFFBEB'
                    : '#F1F5F9',
                borderRadius: 10,
                padding: 10,
                marginTop: 10,
                borderWidth: 1,
                borderColor:
                  alarmState.status === 'playing'
                    ? '#FECACA'
                    : alarmState.status === 'interrupted' || alarmState.status === 'error'
                    ? '#FDE68A'
                    : '#CBD5E1',
              }}
            >
              <Text
                style={{
                  fontSize: 12.5,
                  fontWeight: '700',
                  color:
                    alarmState.status === 'playing'
                      ? '#B91C1C'
                      : alarmState.status === 'interrupted' || alarmState.status === 'error'
                      ? '#92400E'
                      : '#334155',
                }}
              >
                {alarmState.status === 'playing'
                  ? `Alarm Sounding (Volume ${alarmState.volumePercent}%)`
                  : alarmState.status === 'muted'
                  ? 'Alarm Silenced (SOS remains active)'
                  : alarmState.status === 'interrupted'
                  ? 'Alarm Interrupted by Device Audio Focus'
                  : alarmState.status === 'error'
                  ? 'Alarm Audio Unavailable'
                  : 'Alarm Idle'}
              </Text>
              {alarmState.message && (
                <Text style={{ fontSize: 11.5, color: '#475569', marginTop: 2 }}>
                  {alarmState.message}
                </Text>
              )}
              <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
                {alarmState.status === 'playing' ? (
                  <Pressable
                    style={{
                      flex: 1,
                      backgroundColor: '#1E293B',
                      paddingVertical: 8,
                      borderRadius: 8,
                      alignItems: 'center',
                    }}
                    onPress={() => sosAudioService.muteAlarm()}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                      Silence Alarm Only
                    </Text>
                  </Pressable>
                ) : (
                  <Pressable
                    style={{
                      flex: 1,
                      backgroundColor: '#B54545',
                      paddingVertical: 8,
                      borderRadius: 8,
                      alignItems: 'center',
                    }}
                    onPress={() => void sosAudioService.startAlarm()}
                  >
                    <Text style={{ color: '#FFFFFF', fontSize: 12, fontWeight: '700' }}>
                      Sound Emergency Alarm
                    </Text>
                  </Pressable>
                )}
              </View>
            </View>

            <Text style={styles.activeHint}>
              Choose Escape or Hide & Rescue below.
            </Text>
          </View>
        )}
      </View>

      {/* Automatic Emergency Video/Audio Evidence Capture */}
      <EmergencyAutoRecorder
        ref={autoRecorderRef}
        active={sosActive}
        incidentId={incidentId}
        location={location}
      />

      {/* Always-Accessible Emergency Calling */}
      <View style={styles.callSection}>
        <Text style={styles.sectionTitle}>Emergency Call</Text>
        <Text style={styles.description}>
          Access the phone dialer at any time, even without internet or GPS.
        </Text>

        <Pressable
          style={styles.emergencyCallButton}
          onPress={handleEmergencyCall}
          accessibilityRole="button"
          accessibilityLabel="Open emergency dialer for 999"
        >
          <Text style={styles.callButtonText}>Call Emergency Services — 999</Text>
        </Pressable>

        <Text style={styles.callNote}>
          Prefills 999 in your phone dialer. Cellular voice works independently of app servers.
        </Text>
      </View>

      {/* Emergency Response Modes (Only when SOS is active) */}
      {sosActive && (
        <View style={styles.responseSection}>
          <Text style={styles.sectionTitle}>Emergency Response Modes</Text>
          <Text style={styles.description}>
            Choose the action most suitable for your current emergency situation.
          </Text>

          <View style={styles.modeRow}>
            {/* Escape Mode Button */}
            <Pressable
              style={[
                styles.modeButton,
                selectedMode === 'escape' && styles.modeButtonSelected,
              ]}
              onPress={() => handleSelectMode('escape')}
              accessibilityRole="button"
              accessibilityLabel="Escape Mode"
            >
              <Text style={styles.modeTitle}>ESCAPE</Text>
              <Text style={styles.modeDescriptionCentered}>Find a safe place</Text>
            </Pressable>

            {/* Hide & Rescue Mode Button */}
            <Pressable
              style={[
                styles.modeButton,
                selectedMode === 'hide' && styles.modeButtonSelected,
              ]}
              onPress={() => handleSelectMode('hide')}
              accessibilityRole="button"
              accessibilityLabel="Hide and Rescue Mode"
            >
              <Text style={styles.modeTitle}>HIDE & RESCUE</Text>
              <Text style={styles.modeDescriptionCentered}>Stay and seek help</Text>
            </Pressable>
          </View>

          {/* Escape Mode View */}
          {selectedMode === 'escape' && (
            <EscapeModeView
              location={location}
              incidentId={incidentId}
              onRefreshLocation={() => void handleGetLocation()}
              loadingLocation={loadingLocation}
            />
          )}

          {/* Hide & Rescue Mode Stealth View */}
          {selectedMode === 'hide' && (
            <HideRescueModeView
              location={location}
              incidentId={incidentId}
              onRefreshLocation={() => handleGetLocation()}
              loadingLocation={loadingLocation}
            />
          )}
        </View>
      )}

      {/* Phase 0: Advance Trusted Contacts Enrolment */}
      {!sosActive && (
        <TrustedContactsView studentId={currentStudentId} />
      )}

      {/* Non-Emergency Safe Locations Directory (Scenario B) */}
      {!sosActive && (
        <View style={styles.sosCard}>
          <Pressable
            style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}
            onPress={() => {
              const next = !showDirectory;
              setShowDirectory(next);
              if (next) {
                void handleGetLocation();
              }
            }}
            accessibilityRole="button"
          >
            <View style={{ flex: 1, paddingRight: 10 }}>
              <Text style={styles.sectionTitle}>Safe Locations Directory</Text>
              <Text style={[styles.description, { marginBottom: 0 }]}>
                Browse nearby emergency places & USM campus safe zones (Non-emergency)
              </Text>
            </View>
            <Text style={{ color: '#247D78', fontWeight: 'bold', fontSize: 13, flexShrink: 0 }}>
              {showDirectory ? 'Hide ▲' : 'Browse ▼'}
            </Text>
          </Pressable>

          {showDirectory && (
            <SafeDirectoryView
              location={location}
              onRefreshLocation={() => void handleGetLocation()}
              loadingLocation={loadingLocation}
            />
          )}
        </View>
      )}

      {/* Standard GPS Location Details */}
      {selectedMode !== 'hide' && (
        <View style={styles.locationCard}>
          <Pressable
            style={styles.gpsHeader}
            onPress={() => setShowGPSDetails(!showGPSDetails)}
            accessibilityRole="button"
          >
            <View style={styles.gpsHeaderText}>
              <Text style={styles.gpsTitle}>GPS Location</Text>
              <Text style={styles.gpsStatus}>
                {loadingLocation
                  ? 'Acquiring GPS...'
                  : location
                  ? 'Location synchronized'
                  : 'No location yet'}
              </Text>
            </View>
            <Text style={styles.expandText}>{showGPSDetails ? 'Hide ▲' : 'Details ▼'}</Text>
          </Pressable>

          {showGPSDetails && (
            <View style={styles.gpsDetails}>
              <Text style={styles.statusText}>{locationMessage}</Text>

              {loadingLocation && (
                <ActivityIndicator size="large" color="#247D78" style={styles.loader} />
              )}

              {location && (
                <View style={styles.coordinatesBox}>
                  <Text style={styles.coordinateLabel}>Latitude</Text>
                  <Text style={styles.coordinateValue}>{location.latitude.toFixed(6)}</Text>
                  <Text style={styles.coordinateLabel}>Longitude</Text>
                  <Text style={styles.coordinateValue}>{location.longitude.toFixed(6)}</Text>
                  <Text style={styles.coordinateLabel}>Accuracy</Text>
                  <Text style={styles.coordinateValue}>
                    {location.accuracy !== null ? `± ${location.accuracy.toFixed(1)} m` : 'Unavailable'}
                  </Text>
                  <Text style={styles.coordinateLabel}>Last Updated</Text>
                  <Text style={styles.coordinateValue}>
                    {new Date(location.timestamp).toLocaleTimeString()}
                  </Text>
                </View>
              )}

              <Pressable
                style={[styles.locationButton, loadingLocation && styles.disabledButton]}
                onPress={() => handleGetLocation()}
                disabled={loadingLocation}
                accessibilityRole="button"
              >
                <Text style={styles.locationButtonText}>
                  {loadingLocation ? 'Getting Location...' : location ? 'Refresh My Location' : 'Get My Current Location'}
                </Text>
              </Pressable>
            </View>
          )}
        </View>
      )}

      {/* End SOS Session Action */}
      {sosActive && (
        <Pressable
          style={styles.stopButton}
          onPress={handleStopSOS}
          accessibilityRole="button"
          accessibilityLabel="End SOS Session"
        >
          <Text style={styles.stopButtonText}>End SOS Session</Text>
        </Pressable>
      )}

      {/* Footer */}
      <Text style={styles.footerText}>
        SafeSpace Emergency Routing Subsystem • Active Server Integration
      </Text>
    </ScrollView>
  );
}
