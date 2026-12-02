
import React from 'react';
import { Stack } from 'expo-router';

export default function RootLayout() {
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

      {/* Module 2: Evidence Management */}
      <Stack.Screen
        name="evidence"
        options={{
          title: 'Evidence Management',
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

      {/* Existing Expo starter page */}
      <Stack.Screen
        name="explore"
        options={{
          title: 'Explore',
        }}
      />
    </Stack>
  );
}
