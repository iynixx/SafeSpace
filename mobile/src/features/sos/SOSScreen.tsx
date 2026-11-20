
import React, { useRef, useState } from 'react';

import {
  View,
  Text,
  Pressable,
  ScrollView,
  ActivityIndicator,
  StatusBar,
} from 'react-native';

import { styles } from '../../styles/sosStyles';

import {
  getCurrentGPSLocation,
  type GPSCoordinates,
} from '../../services/locationService';

type EmergencyMode = 'escape' | 'hide' | null;

export default function SOSScreen() {
  // GPS information
  const [location, setLocation] =
    useState<GPSCoordinates | null>(null);

  const [loading, setLoading] = useState(false);

  const [message, setMessage] = useState(
    'Tap the button below to retrieve your current location.'
  );

  // SOS emergency state
  const [sosActive, setSosActive] = useState(false);

  // Selected emergency response mode
  const [selectedMode, setSelectedMode] =
    useState<EmergencyMode>(null);

  // Prevent outdated GPS requests from updating the screen
  const requestId = useRef(0);

  // Prevent multiple GPS requests at the same time
  const loadingRef = useRef(false);

  // Retrieve the current GPS location
  const handleGetLocation = async () => {
    if (loadingRef.current) return;

    loadingRef.current = true;

    const currentRequest = ++requestId.current;

    setLoading(true);
    setMessage('Retrieving your current GPS location...');

    try {
      const result = await getCurrentGPSLocation();

      // Ignore outdated location requests
      if (currentRequest !== requestId.current) return;

      if (result.success) {
        setLocation(result.data);
        setMessage('Location retrieved successfully.');
      } else {
        setLocation(null);
        setMessage(result.message);
      }
    } catch (error) {
      if (currentRequest !== requestId.current) return;

      console.error('Location error:', error);

      setLocation(null);
      setMessage('Unable to retrieve your location.');
    } finally {
      if (currentRequest === requestId.current) {
        loadingRef.current = false;
        setLoading(false);
      }
    }
  };

  // Activate a local SOS test session
  const handleActivateSOS = () => {
    if (sosActive) return;

    // Activate SOS immediately
    setSosActive(true);
    setSelectedMode(null);

    setMessage(
      'SOS test activated. Retrieving GPS location...'
    );

    // Retrieve GPS without delaying SOS activation
    void handleGetLocation();
  };

  // Select Escape Mode or Hide & Rescue Mode
  const handleSelectMode = (mode: EmergencyMode) => {
    if (!sosActive) return;

    setSelectedMode(mode);
  };

  // End the local SOS test session
  const handleStopSOS = () => {
    // Invalidate any unfinished location request
    requestId.current += 1;
    loadingRef.current = false;

    // Clear the emergency state
    setSosActive(false);
    setSelectedMode(null);
    setLoading(false);
    setLocation(null);

    setMessage(
      'SOS test session ended. No emergency alerts were sent.'
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
    >
      <StatusBar barStyle="dark-content" />

      {/* Screen Header */}
      <Text style={styles.title}>
        SOS & Emergency Routing
      </Text>

      <Text style={styles.subtitle}>
        Your safety is our priority.
      </Text>

      {/* Development Notice */}
      <View style={styles.warningBox}>
        <Text style={styles.warningText}>
          Development preview only. SOS activation does
          not yet notify emergency contacts or authorities.
        </Text>
      </View>

      {/* Emergency SOS Section */}
      <View style={styles.sosCard}>
        <Text style={styles.sectionTitle}>
          Emergency SOS
        </Text>

        <Text style={styles.description}>
          Activate a local emergency test session.
          Your latest GPS location will be requested.
        </Text>

        {!sosActive ? (
          // SOS Activation Button
          <Pressable
            style={styles.activateButton}
            onPress={handleActivateSOS}
            accessibilityRole="button"
            accessibilityLabel="Activate SOS test"
          >
            <Text style={styles.activateButtonText}>
              ACTIVATE SOS
            </Text>
          </Pressable>
        ) : (
          <View style={styles.activeSection}>
            {/* Active SOS Status */}
            <View style={styles.activeStatusBox}>
              <Text style={styles.activeStatusText}>
                SOS TEST ACTIVE
              </Text>

              <Text style={styles.activeDescription}>
                Emergency mode is active on this device.
                No alert has been transmitted.
              </Text>
            </View>

            <Text style={styles.modeHeading}>
              Emergency Response Options
            </Text>

            {/* Clickable Escape Mode */}
            <Pressable
              style={[
                styles.modeBox,
                selectedMode === 'escape' &&
                  styles.selectedModeBox,
              ]}
              onPress={() => handleSelectMode('escape')}
              accessibilityRole="button"
              accessibilityLabel="Select Escape Mode"
            >
              <Text style={styles.modeTitle}>
                Escape Mode
              </Text>

              <Text style={styles.modeDescription}>
                Find a nearby safe location and get
                directions.
              </Text>
            </Pressable>

            {/* Clickable Hide & Rescue Mode */}
            <Pressable
              style={[
                styles.modeBox,
                selectedMode === 'hide' &&
                  styles.selectedModeBox,
              ]}
              onPress={() => handleSelectMode('hide')}
              accessibilityRole="button"
              accessibilityLabel="Select Hide and Rescue Mode"
            >
              <Text style={styles.modeTitle}>
                Hide & Rescue Mode
              </Text>

              <Text style={styles.modeDescription}>
                View your GPS coordinates for emergency
                assistance.
              </Text>
            </Pressable>

            {/* Escape Mode Information */}
            {selectedMode === 'escape' && (
              <View style={styles.selectedModeBox}>
                <Text style={styles.selectedModeTitle}>
                  Escape Mode Selected
                </Text>

                <Text style={styles.modeDescription}>
                  Safe-zone navigation will be implemented
                  in the next development stage.
                </Text>

                <Text style={styles.modeDescription}>
                  No directions have been started yet.
                </Text>
              </View>
            )}

            {/* Hide & Rescue Mode Information */}
            {selectedMode === 'hide' && (
              <View style={styles.selectedModeBox}>
                <Text style={styles.selectedModeTitle}>
                  Hide & Rescue Mode Selected
                </Text>

                {location ? (
                  <View>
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
                  </View>
                ) : (
                  <Text style={styles.modeDescription}>
                    Your GPS location is currently
                    unavailable. Check your location
                    permission or refresh your location.
                  </Text>
                )}

                <Text style={styles.modeDescription}>
                  Your location has not been sent to
                  campus security. Live tracking is not
                  available in this development version.
                </Text>
              </View>
            )}

            {/* Stop SOS Test */}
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
          </View>
        )}
      </View>

      {/* GPS Location Section */}
      <View style={styles.locationCard}>
        <Text style={styles.sectionTitle}>
          Current GPS Location
        </Text>

        <Text style={styles.description}>
          Your location can help emergency responders
          identify where you are.
        </Text>

        {/* GPS Status */}
        <Text style={styles.statusText}>
          {message}
        </Text>

        {/* GPS Loading Indicator */}
        {loading && (
          <ActivityIndicator
            size="large"
            color="#247D78"
            style={styles.loader}
          />
        )}

        {/* Current GPS Coordinates */}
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

        {/* Get / Refresh Location */}
        <Pressable
          style={[
            styles.locationButton,
            loading && styles.disabledButton,
          ]}
          onPress={handleGetLocation}
          disabled={loading}
          accessibilityRole="button"
          accessibilityLabel={
            location
              ? 'Refresh my location'
              : 'Get my current location'
          }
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

      {/* Footer Warning */}
      <Text style={styles.footerText}>
        Test session only. Location is not being
        transmitted to emergency services.
      </Text>
    </ScrollView>
  );
}
