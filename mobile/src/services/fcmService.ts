
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import { API_BASE_URL } from './apiConfig';

export interface FCMRegistrationResult {
  success: boolean;
  token?: string;
  error?: string;
}

/**
 * Request notification permission and create the Android notification channel.
 */
async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'SafeSpace Notifications',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#247D78',
    });
  }

  const currentPermission = await Notifications.getPermissionsAsync();

  if (currentPermission.granted) {
    return true;
  }

  const requestedPermission = await Notifications.requestPermissionsAsync();

  return requestedPermission.granted;
}

/**
 * Retrieve this phone's native FCM device token
 * and register it with the authenticated SafeSpace account.
 */
export async function registerFCMDevice(
  sessionToken: string
): Promise<FCMRegistrationResult> {
  try {
    if (!sessionToken || !sessionToken.trim()) {
      return {
        success: false,
        error: 'User authentication token is missing.',
      };
    }

    const hasPermission = await requestNotificationPermission();

    if (!hasPermission) {
      return {
        success: false,
        error: 'Notification permission was not granted.',
      };
    }

    const deviceToken = await Notifications.getDevicePushTokenAsync();

    if (!deviceToken.data || typeof deviceToken.data !== 'string') {
      return {
        success: false,
        error: 'Unable to retrieve the native FCM device token.',
      };
    }

    const response = await fetch(`${API_BASE_URL}/auth/fcm-token`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`,
      },
      body: JSON.stringify({
        fcmToken: deviceToken.data,
      }),
    });

    if (!response.ok) {
      let errorMessage = `Backend registration failed (HTTP ${response.status}).`;

      try {
        const body = await response.json();

        if (typeof body.message === 'string' && body.message.trim()) {
          errorMessage = body.message;
        }
      } catch {
        // Keep the fallback error message.
      }

      return {
        success: false,
        error: errorMessage,
      };
    }

    return {
      success: true,
      token: deviceToken.data,
    };
  } catch (error: any) {
    return {
      success: false,
      error: error.message || 'Failed to register the FCM device.',
    };
  }
}
