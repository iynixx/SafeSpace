import React, { useMemo } from 'react';
import { View, Text, Pressable, StyleSheet, Linking, Alert } from 'react-native';
import { GPSCoordinates } from '../../services/locationService';
import {
  getSortedSafeFacilities,
  launchWalkingNavigation,
  SafeFacility,
} from '../../services/safeFacilitiesService';

interface SafeDirectoryViewProps {
  location: GPSCoordinates | null;
}

export default function SafeDirectoryView({ location }: SafeDirectoryViewProps) {
  const facilities = useMemo(() => getSortedSafeFacilities(location), [location]);

  const handleNavigate = async (facility: SafeFacility) => {
    Alert.alert(
      `Walking Directions to ${facility.name}`,
      'This is a non-emergency navigation. No alert or security notification will be generated.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Open Maps Navigation',
          onPress: async () => {
            const success = await launchWalkingNavigation(facility);
            if (!success) {
              Alert.alert('Map Error', 'Could not open map application.');
            }
          },
        },
      ]
    );
  };

  const handleCall = (phone: string, name: string) => {
    Alert.alert(`Contact ${name}`, phone, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Call Info Line', onPress: () => void Linking.openURL(`tel:${phone}`) },
    ]);
  };

  return (
    <View style={dirStyles.container}>
      {/* Non-Emergency Notice */}
      <View style={dirStyles.nonEmergencyNotice}>
        <Text style={dirStyles.noticeIcon}>ℹ️</Text>
        <View style={dirStyles.noticeTextContainer}>
          <Text style={dirStyles.noticeTitle}>Non-Emergency Directory</Text>
          <Text style={dirStyles.noticeSubtitle}>
            Browse campus facilities and directions. No emergency alerts are sent.
          </Text>
        </View>
      </View>

      {/* Facility List */}
      {facilities.map((fac) => (
        <View key={fac.id} style={dirStyles.card}>
          <View style={dirStyles.cardHeader}>
            <View style={{ flex: 1, paddingRight: 8 }}>
              <Text style={dirStyles.name}>{fac.name}</Text>
              <Text style={dirStyles.desc}>{fac.description}</Text>
            </View>
            <View style={dirStyles.badgeCol}>
              <Text style={dirStyles.distText}>{fac.formattedDistance}</Text>
              {fac.isOpen24Hours ? (
                <Text style={dirStyles.badge24h}>24 Hours</Text>
              ) : (
                <Text style={dirStyles.badgeOffice}>Office Hours</Text>
              )}
            </View>
          </View>

          <View style={dirStyles.actionRow}>
            <Pressable
              style={dirStyles.navBtn}
              onPress={() => handleNavigate(fac)}
              accessibilityRole="button"
            >
              <Text style={dirStyles.navBtnText}>🗺️ Walking Route</Text>
            </Pressable>

            {fac.phone && (
              <Pressable
                style={dirStyles.callBtn}
                onPress={() => handleCall(fac.phone!, fac.name)}
                accessibilityRole="button"
              >
                <Text style={dirStyles.callBtnText}>📞 Inquiries</Text>
              </Pressable>
            )}
          </View>
        </View>
      ))}
    </View>
  );
}

const dirStyles = StyleSheet.create({
  container: {
    marginTop: 10,
  },
  nonEmergencyNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#E8F5E9',
    borderColor: '#A5D6A7',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  noticeIcon: {
    fontSize: 20,
    marginRight: 10,
  },
  noticeTextContainer: {
    flex: 1,
  },
  noticeTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#1B5E20',
  },
  noticeSubtitle: {
    fontSize: 11,
    color: '#2E7D32',
    lineHeight: 15,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: '#E2E8E6',
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  name: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 3,
  },
  desc: {
    fontSize: 11,
    color: '#72808A',
    lineHeight: 15,
  },
  badgeCol: {
    alignItems: 'flex-end',
  },
  distText: {
    fontSize: 12,
    fontWeight: 'bold',
    color: '#247D78',
    marginBottom: 4,
  },
  badge24h: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#2E7D32',
    backgroundColor: '#E8F5E9',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeOffice: {
    fontSize: 9,
    fontWeight: '600',
    color: '#E65100',
    backgroundColor: '#FFF3E0',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  actionRow: {
    flexDirection: 'row',
    gap: 8,
  },
  navBtn: {
    flex: 2,
    backgroundColor: '#F0F7F5',
    borderColor: '#247D78',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  navBtnText: {
    color: '#247D78',
    fontSize: 12,
    fontWeight: 'bold',
  },
  callBtn: {
    flex: 1,
    backgroundColor: '#F6F8F7',
    borderColor: '#CFD8DC',
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: 'center',
  },
  callBtnText: {
    color: '#546E7A',
    fontSize: 12,
    fontWeight: '600',
  },
});