import * as Location from 'expo-location';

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

// Request location permission and retrieve the current location
export async function getCurrentGPSLocation(): Promise<GPSResult> {
  try {
    // Step 1: Check whether location services are enabled
    const servicesEnabled = await Location.hasServicesEnabledAsync();

    if (!servicesEnabled) {
      return {
        success: false,
        message:
          'Location services are disabled. Please turn on GPS in your device settings.',
      };
    }

    // Step 2: Check existing foreground location permission before requesting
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