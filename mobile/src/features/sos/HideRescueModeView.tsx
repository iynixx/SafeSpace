import React, { useState } from 'react';
import { View, Text, Pressable, StyleSheet, Linking, Alert } from 'react-native';
import { GPSCoordinates } from '../../services/locationService';

interface HideRescueModeViewProps {
  location: GPSCoordinates | null;
  incidentId: string | null;
  onRefreshLocation: () => void;
  loadingLocation: boolean;
}

export default function HideRescueModeView({
  location,
  incidentId,
  onRefreshLocation,
  loadingLocation,
}: HideRescueModeViewProps) {
  const [screenBlackout, setScreenBlackout] = useState(false);

  const openPhoneDialer = async (number: string) => {
    try {
      await Linking.openURL(`tel:${number}`);
    } catch {
      Alert.alert('Dialer Error', 'Could not open phone dialer.');
    }
  };

  // Full black screen camouflage overlay (protects user in the dark)
  if (screenBlackout) {
    return (
      <Pressable
        style={stealthStyles.blackoutContainer}
        onPress={() => setScreenBlackout(false)}
        accessibilityRole="button"
        accessibilityLabel="Exit black screen"
      >
        <Text style={stealthStyles.blackoutHint}>
          [Tap anywhere to wake screen]
        </Text>
      </Pressable>
    );
  }

  return (
    <View style={stealthStyles.container}>
      {/* Stealth Status Banner */}
      <View style={stealthStyles.stealthHeader}>
        <View style={stealthStyles.statusDot} />
        <Text style={stealthStyles.headerTitle}>STEALTH MODE ACTIVE</Text>
      </View>

      <Text style={stealthStyles.discreetNotice}>
        Display dimmed for your safety. Sound alerts suppressed. Keep silent.
      </Text>

      {/* Camouflage / Blackout Mode Button */}
      <Pressable
        style={stealthStyles.blackoutButton}
        onPress={() => setScreenBlackout(true)}
        accessibilityRole="button"
        accessibilityLabel="Activate screen blackout cover"
      >
        <Text style={stealthStyles.blackoutButtonText}>
          🌑 Darken Screen (Hide Glow)
        </Text>
        <Text style={stealthStyles.blackoutButtonSubtext}>
          Location updates continue silently. Tap anywhere to wake.
        </Text>
      </Pressable>

      {/* Live Location Block */}
      <View style={stealthStyles.coordinatesCard}>
        <Text style={stealthStyles.cardTitle}>CURRENT RESCUE COORDINATES</Text>

        {location ? (
          <>
            <View style={stealthStyles.coordRow}>
              <Text style={stealthStyles.coordLabel}>Latitude:</Text>
              <Text style={stealthStyles.coordVal}>{location.latitude.toFixed(6)}</Text>
            </View>
            <View style={stealthStyles.coordRow}>
              <Text style={stealthStyles.coordLabel}>Longitude:</Text>
              <Text style={stealthStyles.coordVal}>{location.longitude.toFixed(6)}</Text>
            </View>
            <View style={stealthStyles.coordRow}>
              <Text style={stealthStyles.coordLabel}>Accuracy:</Text>
              <Text style={stealthStyles.coordVal}>
                {location.accuracy !== null ? `± ${location.accuracy.toFixed(1)} metres` : 'Acquiring...'}
              </Text>
            </View>
            <View style={stealthStyles.coordRow}>
              <Text style={stealthStyles.coordLabel}>Last Synced:</Text>
              <Text style={stealthStyles.coordVal}>
                {new Date(location.timestamp).toLocaleTimeString()}
              </Text>
            </View>
          </>
        ) : (
          <Text style={stealthStyles.acquiringText}>
            {loadingLocation ? 'Acquiring high-accuracy GPS lock...' : 'Acquiring GPS fix...'}
          </Text>
        )}

        <Pressable
          style={[stealthStyles.refreshButton, loadingLocation && { opacity: 0.5 }]}
          onPress={onRefreshLocation}
          disabled={loadingLocation}
          accessibilityRole="button"
        >
          <Text style={stealthStyles.refreshButtonText}>
            {loadingLocation ? 'Syncing...' : '⟳ Send Location Update'}
          </Text>
        </Pressable>
      </View>

      {/* Stealth 999 Dialer Button */}
      <Pressable
        style={stealthStyles.dialerButton}
        onPress={() => void openPhoneDialer('999')}
        accessibilityRole="button"
      >
        <Text style={stealthStyles.dialerButtonText}>
          📞 Whisper / Silent Call — 999
        </Text>
      </Pressable>

      <Text style={stealthStyles.securityDisclaimer}>
        Session ID: {incidentId} • Location is being logged securely.
      </Text>
    </View>
  );
}

const stealthStyles = StyleSheet.create({
  container: {
    backgroundColor: '#0D1117',
    borderRadius: 16,
    padding: 16,
    marginTop: 14,
    borderWidth: 1,
    borderColor: '#30363D',
  },
  blackoutContainer: {
    backgroundColor: '#000000',
    borderRadius: 16,
    height: 380,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 14,
  },
  blackoutHint: {
    color: '#333333',
    fontSize: 12,
  },
  stealthHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 6,
  },
  statusDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#3FB950',
    marginRight: 8,
  },
  headerTitle: {
    color: '#F0F6FC',
    fontSize: 14,
    fontWeight: 'bold',
    letterSpacing: 0.5,
  },
  discreetNotice: {
    color: '#8B949E',
    fontSize: 12,
    lineHeight: 16,
    marginBottom: 14,
  },
  blackoutButton: {
    backgroundColor: '#161B22',
    borderColor: '#30363D',
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
    alignItems: 'center',
    marginBottom: 14,
  },
  blackoutButtonText: {
    color: '#58A6FF',
    fontSize: 13,
    fontWeight: 'bold',
    marginBottom: 3,
  },
  blackoutButtonSubtext: {
    color: '#8B949E',
    fontSize: 11,
    textAlign: 'center',
  },
  coordinatesCard: {
    backgroundColor: '#161B22',
    borderRadius: 10,
    padding: 12,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: '#21262D',
  },
  cardTitle: {
    color: '#8B949E',
    fontSize: 10,
    fontWeight: 'bold',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  coordRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  coordLabel: {
    color: '#8B949E',
    fontSize: 12,
  },
  coordVal: {
    color: '#F0F6FC',
    fontSize: 12,
    fontWeight: '600',
    fontFamily: 'monospace',
  },
  acquiringText: {
    color: '#8B949E',
    fontSize: 12,
    fontStyle: 'italic',
    marginVertical: 8,
  },
  refreshButton: {
    backgroundColor: '#21262D',
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
    marginTop: 8,
  },
  refreshButtonText: {
    color: '#58A6FF',
    fontSize: 12,
    fontWeight: '600',
  },
  dialerButton: {
    backgroundColor: '#8B1E1E',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginBottom: 10,
  },
  dialerButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  securityDisclaimer: {
    color: '#484F58',
    fontSize: 10,
    textAlign: 'center',
    marginTop: 4,
    fontFamily: 'monospace',
  },
});