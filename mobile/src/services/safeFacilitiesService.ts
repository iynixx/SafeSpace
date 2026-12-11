import * as Location from 'expo-location';
import { Linking, Platform } from 'react-native';
import {
  ensureLocationServicesEnabledAndroid,
  GPSCoordinates,
} from './locationService';

export type FacilityCategory = 'security' | 'police' | 'medical' | 'student_affairs';

export interface SafeFacility {
  id: string;
  name: string;
  category: FacilityCategory;
  description: string;
  latitude: number;
  longitude: number;
  phone?: string;
  isOpen24Hours: boolean;
}

export interface FacilityWithDistance extends SafeFacility {
  distanceMeters: number | null;
  formattedDistance: string;
}

/**
 * Verified Campus and Community Safe Havens
 */
export const VERIFIED_SAFE_FACILITIES: SafeFacility[] = [
  {
    id: 'fac-1',
    name: 'USM Main Guard House (Pintu Utama)',
    category: 'security',
    description: '24/7 Security Post • Manned security officers and gate control',
    latitude: 5.3585,
    longitude: 100.3018,
    phone: '+6046533888',
    isOpen24Hours: true,
  },
  {
    id: 'fac-2',
    name: 'USM Hamzah Sendut Library (Safe Zone)',
    category: 'security',
    description: '24/7 Learning Commons • Staff and student presence',
    latitude: 5.3562,
    longitude: 100.3035,
    phone: '+6046533888',
    isOpen24Hours: true,
  },
  {
    id: 'fac-3',
    name: 'Pusat Sejahtera (USM Health & Medical Clinic)',
    category: 'medical',
    description: 'Campus Medical & Emergency First Aid Station',
    latitude: 5.3541,
    longitude: 100.2995,
    phone: '+6046532222',
    isOpen24Hours: true,
  },
  {
    id: 'fac-4',
    name: 'Balai Polis Sungai Dua (Police Station)',
    category: 'police',
    description: 'Royal Malaysia Police (PDRM) Station • Full official assistance',
    latitude: 5.3498,
    longitude: 100.2982,
    phone: '+6046582222',
    isOpen24Hours: true,
  },
  {
    id: 'fac-5',
    name: 'BHEPA (Student Affairs & Alumni Office)',
    category: 'student_affairs',
    description: 'University Student Welfare and Emergency Officer Support',
    latitude: 5.3571,
    longitude: 100.3025,
    isOpen24Hours: false,
  },
];

/**
 * Calculates distance between two GPS coordinates using the Haversine formula
 */
export function calculateDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371e3; // Earth radius in metres
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const deltaPhi = ((lat2 - lat1) * Math.PI) / 180;
  const deltaLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return Math.round(R * c);
}

export function formatDistance(meters: number | null): string {
  if (meters === null) return 'Distance calculating...';
  if (meters < 1000) return `${meters} m away`;
  return `${(meters / 1000).toFixed(1)} km away`;
}

/**
 * Returns facilities sorted by proximity to the user's current GPS location
 */
export function getSortedSafeFacilities(userCoords: GPSCoordinates | null): FacilityWithDistance[] {
  return VERIFIED_SAFE_FACILITIES.map((facility) => {
    let dist: number | null = null;
    if (userCoords) {
      dist = calculateDistanceMeters(
        userCoords.latitude,
        userCoords.longitude,
        facility.latitude,
        facility.longitude
      );
    }
    return {
      ...facility,
      distanceMeters: dist,
      formattedDistance: formatDistance(dist),
    };
  }).sort((a, b) => {
    if (a.distanceMeters === null) return 1;
    if (b.distanceMeters === null) return -1;
    return a.distanceMeters - b.distanceMeters;
  });
}

/**
 * Opens Google Maps walking navigation directly to the safe facility
 */
export async function launchWalkingNavigation(facility: SafeFacility): Promise<boolean> {
  const lat = facility.latitude;
  const lng = facility.longitude;
  const label = encodeURIComponent(facility.name);

  // Android navigation intent
  const androidUrl = `google.navigation:q=${lat},${lng}&mode=w`;
  // Fallback web/iOS maps URL
  const webUrl = `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;

  try {
    if (Platform.OS === 'android') {
      const supported = await Linking.canOpenURL(androidUrl);
      if (supported) {
        await Linking.openURL(androidUrl);
        return true;
      }
    }
    await Linking.openURL(webUrl);
    return true;
  } catch (error) {
    console.error('Failed to open map navigation:', error);
    try {
      await Linking.openURL(webUrl);
      return true;
    } catch {
      return false;
    }
  }
}

export type NearbyEmergencyCategory = 'police' | 'hospital';

export function isOutsideCampusRadius(
  userCoords: GPSCoordinates | null,
  thresholdMeters = 15000
): boolean {
  if (!userCoords) return false;
  const sorted = getSortedSafeFacilities(userCoords);
  const closestDist = sorted[0]?.distanceMeters;
  return closestDist !== null && closestDist !== undefined && closestDist > thresholdMeters;
}

async function resolveFreshCoordinates(
  fallbackCoords: GPSCoordinates | null
): Promise<GPSCoordinates | null> {
  try {
    const perm = await Location.getForegroundPermissionsAsync();
    if (!perm.granted) {
      return fallbackCoords;
    }

    const enabled = await ensureLocationServicesEnabledAndroid(true);
    if (!enabled) {
      return fallbackCoords;
    }

    const timeoutPromise = new Promise<null>((resolve) =>
      setTimeout(() => resolve(null), 2500)
    );
    const livePosition = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      }),
      timeoutPromise,
    ]);

    if (livePosition) {
      return {
        latitude: livePosition.coords.latitude,
        longitude: livePosition.coords.longitude,
        accuracy: livePosition.coords.accuracy,
        timestamp: livePosition.timestamp,
      };
    }

    const lastKnown = await Location.getLastKnownPositionAsync({
      maxAge: 60000,
    });
    if (lastKnown) {
      return {
        latitude: lastKnown.coords.latitude,
        longitude: lastKnown.coords.longitude,
        accuracy: lastKnown.coords.accuracy,
        timestamp: lastKnown.timestamp,
      };
    }
  } catch {
    // Fall back to existing coordinates or let Google Maps search around device GPS
  }

  return fallbackCoords;
}

/**
 * Opens Google Maps searching for the nearest police station or hospital/clinic
 * centered dynamically around the user's current live GPS coordinates anywhere.
 */
export async function launchNearbyEmergencySearch(
  category: NearbyEmergencyCategory,
  fallbackCoords: GPSCoordinates | null
): Promise<{ opened: boolean; usedCoords: GPSCoordinates | null }> {
  const coords = await resolveFreshCoordinates(fallbackCoords);
  const query = category === 'police' ? 'police station' : 'hospital clinic';
  const encodedQuery = encodeURIComponent(query);

  const webUrl = coords
    ? `https://www.google.com/maps/search/${encodedQuery}/@${coords.latitude},${coords.longitude},14z`
    : `https://www.google.com/maps/search/?api=1&query=${encodedQuery}`;

  const androidGeoUrl = coords
    ? `geo:${coords.latitude},${coords.longitude}?q=${encodedQuery}`
    : null;

  try {
    if (Platform.OS === 'android' && androidGeoUrl) {
      const supported = await Linking.canOpenURL(androidGeoUrl);
      if (supported) {
        await Linking.openURL(androidGeoUrl);
        return { opened: true, usedCoords: coords };
      }
    }
    await Linking.openURL(webUrl);
    return { opened: true, usedCoords: coords };
  } catch (error) {
    console.error('Failed to open Google Maps nearby search:', error);
    try {
      await Linking.openURL(webUrl);
      return { opened: true, usedCoords: coords };
    } catch {
      return { opened: false, usedCoords: coords };
    }
  }
}