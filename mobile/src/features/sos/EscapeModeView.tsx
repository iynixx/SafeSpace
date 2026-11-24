import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, Linking, Alert } from 'react-native';
import { GPSCoordinates } from '../../services/locationService';
import {
  getSortedSafeFacilities,
  launchWalkingNavigation,
  SafeFacility,
} from '../../services/safeFacilitiesService';

interface EscapeModeViewProps {
  location: GPSCoordinates | null;
  incidentId: string | null;
}

export default function EscapeModeView({ location, incidentId }: EscapeModeViewProps) {
  const facilities = useMemo(() => getSortedSafeFacilities(location), [location]);

  const handleStartNavigation = async (facility: SafeFacility) => {
    Alert.alert(
      `Navigate to ${facility.name}`,
      'SafeSpace SOS will remain active in the background while your maps application opens.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Maps Navigation',
          onPress: async () => {
            const success = await launchWalkingNavigation(facility);
            if (!success) {
              Alert.alert('Unable to Open Maps', 'Please check your device maps application.');
            }
          },
        },
      ]
    );
  };

  const handleCallFacility = (phone: string, name: string) => {
    Alert.alert(`Call ${name}?`, phone, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call Station', onPress: () => void Linking.openURL(`tel:${phone}`) },
    ]);
  };

  return (
    <View style={escapeStyles.container}>
      <View style={escapeStyles.headerBanner}>
        <Text style={escapeStyles.headerTitle}>🏃 ESCAPE MODE — SAFE HAVENS</Text>
        <Text style={escapeStyles.headerSubtitle}>
          Select a verified safe location below for one-tap walking directions.
        </Text>
      </View>

      {facilities.map((facility, index) => {
        const isClosest = index === 0 && facility.distanceMeters !== null;

        return (
          <View
            key={facility.id}
            style={[escapeStyles.facilityCard, isClosest && escapeStyles.closestCard]}
          >
            <View style={escapeStyles.cardTopRow}>
              <View style={escapeStyles.nameContainer}>
                {isClosest && (
                  <View style={escapeStyles.closestBadge}>
                    <Text style={escapeStyles.closestBadgeText}>★ CLOSEST SAFE ZONE</Text>
                  </View>
                )}
                <Text style={escapeStyles.facilityName}>{facility.name}</Text>
                <Text style={escapeStyles.facilityDesc}>{facility.description}</Text>
              </View>

              <View style={escapeStyles.distanceBadge}>
                <Text style={escapeStyles.distanceText}>{facility.formattedDistance}</Text>
                {facility.isOpen24Hours && (
                  <Text style={escapeStyles.hoursBadge}>24/7 OPEN</Text>
                )}
              </View>
            </View>

            {/* Action Buttons */}
            <View style={escapeStyles.cardActions}>
              <Pressable
                style={escapeStyles.navButton}
                onPress={() => handleStartNavigation(facility)}
                accessibilityRole="button"
                accessibilityLabel={`Navigate to ${facility.name}`}
              >
                <Text style={escapeStyles.navButtonText}>📍 Start Walking Directions</Text>
              </Pressable>

              {facility.phone && (
                <Pressable
                  style={escapeStyles.callFacilityButton}
                  onPress={() => handleCallFacility(facility.phone!, facility.name)}
                  accessibilityRole="button"
                  accessibilityLabel={`Call ${facility.name}`}
                >
                  <Text style={escapeStyles.callFacilityText}>📞 Call Station</Text>
                </Pressable>
              )}
            </View>
          </View>
        );
      })}

      <Text style={escapeStyles.activeNote}>
        Session ID: {incidentId || 'ACTIVE'} • GPS tracking updates continue in background
      </Text>
    </View>
  );
}

const escapeStyles = StyleSheet.create({
  container: {
    marginTop: 14,
  },
  headerBanner: {
    backgroundColor: '#E0F2F1',
    borderColor: '#80CBC4',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#004D40',
    marginBottom: 4,
  },
  headerSubtitle: {
    fontSize: 12,
    color: '#00695C',
    lineHeight: 16,
  },
  facilityCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8E6',
  },
  closestCard: {
    borderColor: '#247D78',
    borderWidth: 2,
    backgroundColor: '#F7FCFA',
  },
  cardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  nameContainer: {
    flex: 1,
    paddingRight: 10,
  },
  closestBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#247D78',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
    marginBottom: 4,
  },
  closestBadgeText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  facilityName: {
    fontSize: 15,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 4,
  },
  facilityDesc: {
    fontSize: 12,
    color: '#72808A',
    lineHeight: 16,
  },
  distanceBadge: {
    alignItems: 'flex-end',
  },
  distanceText: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#247D78',
    marginBottom: 4,
  },
  hoursBadge: {
    fontSize: 10,
    fontWeight: 'bold',
    color: '#2E7D32',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  cardActions: {
    flexDirection: 'row',
    gap: 8,
  },
  navButton: {
    flex: 2,
    backgroundColor: '#247D78',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  callFacilityButton: {
    flex: 1,
    backgroundColor: '#ECEFF1',
    paddingVertical: 10,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#CFD8DC',
  },
  callFacilityText: {
    color: '#37474F',
    fontSize: 12,
    fontWeight: '600',
  },
  activeNote: {
    fontSize: 11,
    color: '#72808A',
    textAlign: 'center',
    marginTop: 8,
    fontStyle: 'italic',
  },
});