import * as Location from 'expo-location';
import { Platform } from 'react-native';

// Structure of the GPS information returned to the SOS screen
export type GPSCoordinates = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
};

// Result returned by the GPS service
export type GPSResult =
  | {
      success: true;
      data: GPSCoordinates;
    }
  | {
      success: false;
      message: string;
    };

let loginLocationPrompted = false;

export function resetLoginLocationPromptState(): void {
  loginLocationPrompted = false;
}

/**
 * Checks whether system location services (GPS) are turned on.
 * On Android, if permission is granted but the system location toggle is off,
 * invokes Google Play Services' native one-tap "Turn on location" dialog.
 */
export async function ensureLocationServicesEnabledAndroid(
  skipIfPromptedAtLogin = false
): Promise<boolean> {
  try {
    const alreadyEnabled = await Location.hasServicesEnabledAsync();
    if (alreadyEnabled) {
      return true;
    }

    if (Platform.OS !== 'android') {
      return false;
    }

    if (skipIfPromptedAtLogin && loginLocationPrompted) {
      return false;
    }

    loginLocationPrompted = true;
    await Location.enableNetworkProviderAsync();
    return await Location.hasServicesEnabledAsync();
  } catch {
    try {
      return await Location.hasServicesEnabledAsync();
    } catch {
      return false;
    }
  }
}

// Request location permission and retrieve the current location
export async function getCurrentGPSLocation(): Promise<GPSResult> {
  try {
    // Step 1: Check existing foreground location permission before requesting
    let permission = await Location.getForegroundPermissionsAsync();
    if (!permission.granted) {
      permission = await Location.requestForegroundPermissionsAsync();
    }

    if (!permission.granted) {
      return {
        success: false,
        message:
          'Location permission was denied. Please allow location access in your device settings.',
      };
    }

    // Step 2: Check whether location services are enabled, prompting Android's native turn-on dialog if off
    const servicesEnabled = await ensureLocationServicesEnabledAndroid(false);

    if (!servicesEnabled) {
      return {
        success: false,
        message:
          'Location services are disabled. Please tap Turn On when prompted or enable GPS in device settings.',
      };
    }

    // Step 3: Obtain the current GPS position
    const position = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.High,
    });

    // Step 4: Return the location information
    return {
      success: true,
      data: {
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
        accuracy: position.coords.accuracy,
        timestamp: position.timestamp,
      },
    };
  } catch (error) {
    console.error('GPS location error:', error);

    return {
      success: false,
      message:
        'Unable to retrieve your current location. Please check your GPS settings and try again.',
    };
  }
}