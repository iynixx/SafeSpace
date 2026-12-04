
import React, { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as Notifications from 'expo-notifications';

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
  useEffect(() => {
    // Listen for notifications received while the app is running.
    const notificationSubscription =
      Notifications.addNotificationReceivedListener((notification) => {
        console.log(
          '[FCM] Notification received:',
          notification.request.content
        );
      });

    // Listen when the user taps a notification.
    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        const notificationData =
          response.notification.request.content.data;

        console.log(
          '[FCM] Notification tapped:',
          notificationData
        );
      });

    // Clean up listeners when the layout unmounts.
    return () => {
      notificationSubscription.remove();
      responseSubscription.remove();
    };
  }, []);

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
