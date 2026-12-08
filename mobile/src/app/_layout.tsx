
import React, { useCallback, useEffect } from 'react';
import { Stack, useRouter } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { authService } from '../services/authService';
import { notificationNavigationService } from '../services/notificationNavigationService';

// Configure how notifications appear while SafeSpace is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

export default function RootLayout() {
  const router = useRouter();
  const lastNotificationResponse = Notifications.useLastNotificationResponse();

  const handleNotificationTapResponse = useCallback(
    (response: Notifications.NotificationResponse | null | undefined) => {
      if (!response) return;
      if (!notificationNavigationService.markResponseHandled(response)) {
        return;
      }

      const notificationData = response.notification.request.content.data;
      console.log('[FCM] Notification tapped:', notificationData);

      const alertPayload =
        notificationNavigationService.extractSOSAlertFromData(notificationData);
      if (!alertPayload) {
        return;
      }

      const session = authService.getCurrentUser();
      if (!session || !session.token) {
        notificationNavigationService.setPendingAlert(alertPayload);
        router.replace('/login' as any);
        return;
      }

      router.push({
        pathname: '/sos-alert' as any,
        params: { incidentId: alertPayload.incidentId },
      });
    },
    [router]
  );

  useEffect(() => {
    // Handle cold-start notification tap when app was completely closed.
    if (lastNotificationResponse) {
      handleNotificationTapResponse(lastNotificationResponse);
    }
  }, [lastNotificationResponse, handleNotificationTapResponse]);

  useEffect(() => {
    void Notifications.getLastNotificationResponseAsync()
      .then((initialResponse) => {
        if (initialResponse) {
          handleNotificationTapResponse(initialResponse);
        }
      })
      .catch(() => {
        // Ignore on unsupported web environments.
      });

    // Listen for notifications received while the app is running.
    const notificationSubscription =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log(
          '[FCM] Notification received:',
          notification.request.content
        );
      });

    // Listen when the user taps a notification (foreground or background).
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        handleNotificationTapResponse(response);
      });

    // Clean up listeners when the layout unmounts.
    return () => {
      notificationSubscription.remove();
      responseSubscription.remove();
    };
  }, [handleNotificationTapResponse]);

  return (
    <Stack
      screenOptions={{
        headerStyle: {
          backgroundColor: '#F6F8F7',
        },
        headerTintColor: '#172A3A',
        headerTitleStyle: {
          fontWeight: '600',
        },
        headerShadowVisible: false,
        contentStyle: {
          backgroundColor: '#F6F8F7',
        },
      }}
    >
      {/* Login / Auth Gate */}
      <Stack.Screen
        name="login"
        options={{
          headerShown: false,
          gestureEnabled: false,
        }}
      />

      {/* User Registration Screen */}
      <Stack.Screen
        name="signup"
        options={{
          headerShown: false,
          gestureEnabled: true,
        }}
      />

      {/* SafeSpace Home Screen */}
      <Stack.Screen
        name="index"
        options={{
          headerShown: false,
        }}
      />

      {/* Module 1: SOS & Emergency Routing */}
      <Stack.Screen
        name="sos"
        options={{
          title: 'SOS & Emergency',
        }}
      />

      {/* Trusted Contact SOS Alert Details */}
      <Stack.Screen
        name="sos-alert"
        options={{
          title: 'Emergency SOS Alert',
        }}
      />

      {/* Module 2: Record Evidence */}
      <Stack.Screen
        name="evidence"
        options={{
          title: 'Record Evidence',
        }}
      />

      {/* Module 3: NLP Triage Chatbot */}
      <Stack.Screen
        name="chatbot"
        options={{
          title: 'Chat Support',
        }}
      />

      {/* Module 4: Incident Reporting */}
      <Stack.Screen
        name="reports"
        options={{
          title: 'Incident Reporting',
        }}
      />

      {/* My Cases */}
      <Stack.Screen
        name="cases"
        options={{
          title: 'My Cases',
        }}
      />

      {/* Existing Expo starter page */}
      <Stack.Screen
        name="explore"
        options={{
          title: 'Explore',
        }}
      />

      {/* Admin Dashboard */}
      <Stack.Screen
        name="admin-dashboard"
        options={{
          headerShown: false,
          gestureEnabled: false,
        }}
      />

      {/* Admin Live SOS */}
      <Stack.Screen
        name="admin-sos"
        options={{
          title: 'Live SOS',
        }}
      />

      {/* Admin Incident Cases */}
      <Stack.Screen
        name="admin-cases"
        options={{
          title: 'Incident Cases',
        }}
      />
    </Stack>
  );
}
