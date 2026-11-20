
import React, { useRef, useState } from 'react';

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

type EmergencyMode = 'escape' | 'hide' | null;

export default function SOSScreen() {
  // GPS state
  const [location, setLocation] =
    useState<GPSCoordinates | null>(null);

  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState(
    'Location has not been requested.'
  );

  // Local SOS test state
  const [sosActive, setSosActive] = useState(false);

  // Response mode
  const [selectedMode, setSelectedMode] =
    useState<EmergencyMode>(null);

  // Expandable sections
  const [showGPSDetails, setShowGPSDetails] =
    useState(false);

  const [showDeveloperTools, setShowDeveloperTools] =
    useState(false);

  // GPS request handling
  const requestId = useRef(0);
  const loadingRef = useRef(false);

  // Retrieve the current GPS location
  const handleGetLocation = async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;

    const currentRequest = ++requestId.current;

    setLoading(true);
    setMessage('Retrieving GPS location...');

    try {
      const result = await getCurrentGPSLocation();

      if (currentRequest !== requestId.current) {
        return;
      }

      if (result.success) {
        setLocation(result.data);
        setMessage('GPS location available.');
      } else {
        setLocation(null);
        setMessage(result.message);
      }
    } catch (error) {
      if (currentRequest !== requestId.current) {
        return;
      }

      console.error('GPS error:', error);

      setLocation(null);
      setMessage('Unable to retrieve GPS location.');
    } finally {
      if (currentRequest === requestId.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  };

  // Activate local SOS test immediately
  const handleActivateSOS = () => {
    if (sosActive) return;

    setSosActive(true);
    setSelectedMode(null);

    // GPS runs separately and must not block activation
    void handleGetLocation();
  };

  // Select an emergency response mode
  const handleSelectMode = (mode: EmergencyMode) => {
    if (!sosActive) {
      Alert.alert(
        'Activate SOS First',
        'Start the SOS test session before selecting ' +
          'an emergency response mode.'
      );
      return;
    }

    setSelectedMode(mode);

    if (mode === 'hide') {
      setShowGPSDetails(true);
    }
  };

  // Open the Android phone dialer
  const openPhoneDialer = async (number: string) => {
    try {
      await Linking.openURL(`tel:${number}`);
    } catch (error) {
      console.error('Dialer error:', error);

      Alert.alert(
        'Unable to Open Dialer',
        'The phone dialer could not be opened. ' +
          'Please check your device.'
      );
    }
  };

  // Emergency calling works even without SOS activation
  const handleEmergencyCall = () => {
    Alert.alert(
      'Emergency Services — 999',
      'Open the phone dialer with 999 prefilled? ' +
        'During development, do not place a real ' +
        'emergency call for testing.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Open Dialer',
          onPress: () => {
            void openPhoneDialer('999');
          },
        },
      ]
    );
  };

  // Development-only dialer test
  const handleTestDialer = () => {
    Alert.alert(
      'Phone Dialer Test',
      'This opens the dialer with a dummy number. ' +
        'Do not place the call.',
      [
        {
          text: 'Cancel',
          style: 'cancel',
        },
        {
          text: 'Open Dialer',
          onPress: () => {
            void openPhoneDialer('1234567890');
          },
        },
      ]
    );
  };

  // Stop the SOS test and clear temporary state
  const stopSOSSession = () => {
    requestId.current += 1;
    loadingRef.current = false;

    setSosActive(false);
    setSelectedMode(null);
    setLocation(null);
    setLoading(false);
    setShowGPSDetails(false);

    setMessage(
      'SOS test ended. No emergency alerts were sent.'
    );
  };

  // Prevent accidental session termination
  const handleStopSOS = () => {
    Alert.alert(
      'End SOS Test Session?',
      'This will end the local SOS test and clear ' +
        'its current GPS information.',
      [
        {
          text: 'Keep Active',
          style: 'cancel',
        },
        {
          text: 'End Test',
          style: 'destructive',
          onPress: stopSOSSession,
        },
      ]
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <StatusBar barStyle="dark-content" />

      {/* Header */}
      <Text style={styles.title}>
        SOS & Emergency
      </Text>

      <Text style={styles.subtitle}>
        SafeSpace Emergency Assistance
      </Text>

      {/* Development Notice */}
      <View style={styles.warningBox}>
        <Text style={styles.warningText}>
          DEVELOPMENT PREVIEW: SOS alerts and rescue
          notifications are not yet connected.
        </Text>
      </View>

      {/* Primary SOS Action */}
      <View style={styles.sosCard}>
        {!sosActive ? (
          <>
            <Text style={styles.sectionTitle}>
              Emergency SOS
            </Text>

            <Text style={styles.description}>
              Start an emergency test session.
              GPS location will be requested automatically.
            </Text>

            <Pressable
              style={styles.activateButton}
              onPress={handleActivateSOS}
              accessibilityRole="button"
              accessibilityLabel="Activate SOS test"
            >
              <Text style={styles.activateButtonText}>
                ACTIVATE SOS
              </Text>

              <Text style={styles.activateButtonSubtext}>
                Start emergency test
              </Text>
            </Pressable>
          </>
        ) : (
          <View style={styles.activeSection}>
            <View style={styles.activeStatusBox}>
              <Text style={styles.activeStatusText}>
                SOS TEST ACTIVE
              </Text>

              <Text style={styles.activeDescription}>
                Local test session started.
                No emergency alert has been sent.
              </Text>
            </View>

            <Text style={styles.activeHint}>
              Choose Escape or Hide & Rescue below.
            </Text>
          </View>
        )}
      </View>

      {/* Always-Accessible Emergency Calling */}
      <View style={styles.callSection}>
        <Text style={styles.sectionTitle}>
          Emergency Call
        </Text>

        <Text style={styles.description}>
          You can access the phone dialer at any time,
          even if SOS or GPS is unavailable.
        </Text>

        <Pressable
          style={styles.emergencyCallButton}
          onPress={handleEmergencyCall}
          accessibilityRole="button"
          accessibilityLabel="Open emergency dialer for 999"
        >
          <Text style={styles.callButtonText}>
            Call Emergency Services — 999
          </Text>
        </Pressable>

        <Text style={styles.callNote}>
          Opens the Android dialer. You must confirm
          the call in the phone app.
        </Text>
      </View>

      {/* Emergency Response Modes */}
      <View style={styles.responseSection}>
        <Text style={styles.sectionTitle}>
          Emergency Response
        </Text>

        <Text style={styles.description}>
          {sosActive
            ? 'Choose the action most suitable for your situation.'
            : 'Activate SOS to access the emergency response modes.'}
        </Text>

        <View style={styles.modeRow}>
          {/* Escape Mode */}
          <Pressable
            style={[
              styles.modeButton,
              selectedMode === 'escape' &&
                styles.modeButtonSelected,
              !sosActive && styles.modeButtonDisabled,
            ]}
            onPress={() => handleSelectMode('escape')}
            accessibilityRole="button"
            accessibilityLabel="Escape Mode"
            accessibilityState={{
              disabled: !sosActive,
              selected: selectedMode === 'escape',
            }}
          >
            <Text style={styles.modeIcon}>
              {'\u{1F6B6}'}
            </Text>

            <Text style={styles.modeTitle}>
              ESCAPE
            </Text>

            <Text style={styles.modeDescriptionCentered}>
              Find a safe place
            </Text>
          </Pressable>

          {/* Hide & Rescue Mode */}
          <Pressable
            style={[
              styles.modeButton,
              selectedMode === 'hide' &&
                styles.modeButtonSelected,
              !sosActive && styles.modeButtonDisabled,
            ]}
            onPress={() => handleSelectMode('hide')}
            accessibilityRole="button"
            accessibilityLabel="Hide and Rescue Mode"
            accessibilityState={{
              disabled: !sosActive,
              selected: selectedMode === 'hide',
            }}
          >
            <Text style={styles.modeIcon}>
              {'\u{1F6E1}\uFE0F'}
            </Text>

            <Text style={styles.modeTitle}>
              HIDE & RESCUE
            </Text>

            <Text style={styles.modeDescriptionCentered}>
              Stay and seek help
            </Text>
          </Pressable>
        </View>

        {/* Escape Mode Details */}
        {selectedMode === 'escape' && sosActive && (
          <View style={styles.selectedModeBox}>
            <Text style={styles.selectedModeTitle}>
              Escape Mode Selected
            </Text>

            <Text style={styles.modeDescription}>
              Safe-zone navigation is the next
              feature to be implemented.
            </Text>

            <Text style={styles.modeDescription}>
              No navigation has started yet.
            </Text>
          </View>
        )}

        {/* Hide & Rescue Details */}
        {selectedMode === 'hide' && sosActive && (
          <View style={styles.selectedModeBox}>
            <Text style={styles.selectedModeTitle}>
              Hide & Rescue Mode Selected
            </Text>

            {location ? (
              <>
                <Text style={styles.coordinateLabel}>
                  Your Latitude
                </Text>

                <Text style={styles.coordinateValue}>
                  {location.latitude.toFixed(6)}
                </Text>

                <Text style={styles.coordinateLabel}>
                  Your Longitude
                </Text>

                <Text style={styles.coordinateValue}>
                  {location.longitude.toFixed(6)}
                </Text>
              </>
            ) : (
              <Text style={styles.modeDescription}>
                GPS location is unavailable.
                You can try refreshing it below.
              </Text>
            )}

            <Text style={styles.rescueWarning}>
              No rescue notification or live
              location tracking is active.
              Campus security has not been notified.
            </Text>
          </View>
        )}
      </View>

      {/* Compact GPS Section */}
      <View style={styles.locationCard}>
        <Pressable
          style={styles.gpsHeader}
          onPress={() => setShowGPSDetails(!showGPSDetails)}
          accessibilityRole="button"
          accessibilityLabel="Toggle GPS location details"
        >
          <View style={styles.gpsHeaderText}>
            <Text style={styles.gpsTitle}>
              GPS Location
            </Text>

            <Text style={styles.gpsStatus}>
              {loading
                ? 'Getting location...'
                : location
                  ? 'Location available'
                  : 'Location unavailable'}
            </Text>
          </View>

          <Text style={styles.expandText}>
            {showGPSDetails ? 'Hide ▲' : 'Details ▼'}
          </Text>
        </Pressable>

        {showGPSDetails && (
          <View style={styles.gpsDetails}>
            <Text style={styles.statusText}>
              {message}
            </Text>

            {loading && (
              <ActivityIndicator
                size="large"
                color="#247D78"
                style={styles.loader}
              />
            )}

            {location && (
              <View style={styles.coordinatesBox}>
                <Text style={styles.coordinateLabel}>
                  Latitude
                </Text>

                <Text style={styles.coordinateValue}>
                  {location.latitude.toFixed(6)}
                </Text>

                <Text style={styles.coordinateLabel}>
                  Longitude
                </Text>

                <Text style={styles.coordinateValue}>
                  {location.longitude.toFixed(6)}
                </Text>

                <Text style={styles.coordinateLabel}>
                  Accuracy
                </Text>

                <Text style={styles.coordinateValue}>
                  {location.accuracy !== null
                    ? `± ${location.accuracy.toFixed(1)} metres`
                    : 'Unavailable'}
                </Text>

                <Text style={styles.coordinateLabel}>
                  Last Updated
                </Text>

                <Text style={styles.coordinateValue}>
                  {new Date(
                    location.timestamp
                  ).toLocaleTimeString()}
                </Text>
              </View>
            )}

            <Pressable
              style={[
                styles.locationButton,
                loading && styles.disabledButton,
              ]}
              onPress={handleGetLocation}
              disabled={loading}
              accessibilityRole="button"
            >
              <Text style={styles.locationButtonText}>
                {loading
                  ? 'Getting Location...'
                  : location
                    ? 'Refresh My Location'
                    : 'Get My Current Location'}
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* End SOS Session */}
      {sosActive && (
        <Pressable
          style={styles.stopButton}
          onPress={handleStopSOS}
          accessibilityRole="button"
          accessibilityLabel="End SOS test session"
        >
          <Text style={styles.stopButtonText}>
            End SOS Test Session
          </Text>
        </Pressable>
      )}

      {/* Development Tools */}
      <View style={styles.developerSection}>
        <Pressable
          onPress={() =>
            setShowDeveloperTools(!showDeveloperTools)
          }
          accessibilityRole="button"
        >
          <Text style={styles.developerHeading}>
            {showDeveloperTools
              ? 'Hide Development Tools ▲'
              : 'Development Tools ▼'}
          </Text>
        </Pressable>

        {showDeveloperTools && (
          <View style={styles.developerContent}>
            <Text style={styles.developerDescription}>
              Use this section for testing only.
              Do not place real calls.
            </Text>

            <Pressable
              style={styles.testCallButton}
              onPress={handleTestDialer}
              accessibilityRole="button"
            >
              <Text style={styles.callButtonText}>
                Open Phone Dialer (Test)
              </Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* Footer */}
      <Text style={styles.footerText}>
        SafeSpace development preview.
        GPS data stays on this screen and is not
        transmitted to emergency responders.
      </Text>
    </ScrollView>
  );
}
