
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Pressable,
  StatusBar,
  Image,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { useRouter, type Href } from 'expo-router';

import { styles } from '../styles/homeStyles';
import { authService, UserSession } from '../services/authService';
import { requestAppPermissionsOnce } from '../services/permissionsService';

export default function HomeScreen() {
  const router = useRouter();

  const [currentUser, setCurrentUser] = useState<UserSession | null>(
    authService.getCurrentUser()
  );

  // Auth gate: redirect to login if no session exists
  useEffect(() => {
    const user = authService.getCurrentUser();

    if (!user || !user.token || user.token === '') {
      router.replace('/login' as any);
      return;
    }

    setCurrentUser(user);

    if (user.role !== 'ROLE_ADMIN') {
      void requestAppPermissionsOnce();
    }
  }, []);

  const handleSOSPress = () => {
    const user = authService.getCurrentUser();

    if (!user || !user.token || user.token === '') {
      router.replace('/login' as any);
      return;
    }

    router.push('/sos');
  };

  const handleSignOut = () => {
    authService.logout();
    router.replace('/login' as any);
  };

  const modules: { name: string; path: Href }[] = [
    { name: 'Record Evidence', path: '/evidence' },
    { name: 'Chat Support', path: '/chatbot' },
    { name: 'Report Incident', path: '/reports' },
    { name: 'My Cases', path: '/cases' as any },
  ];

  if (!currentUser || !currentUser.token) {
    return null;
  }

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F6F8F7' }}
      edges={['top', 'left', 'right']}
    >
      <StatusBar barStyle="dark-content" />

      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{
          alignItems: 'center',
          paddingHorizontal: 24,
          paddingTop: 10,
          paddingBottom: 30,
        }}
      >
        {/* Top Header Bar: User & Sign Out */}
        <View
          style={{
            width: '100%',
            flexDirection: 'row',
            justifyContent: 'space-between',
            alignItems: 'center',
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 16,
            paddingVertical: 10,
            borderRadius: 12,
            marginBottom: 16,
            borderWidth: 1,
            borderColor: '#E2E8F0',
            shadowColor: '#000',
            shadowOffset: { width: 0, height: 1 },
            shadowOpacity: 0.05,
            shadowRadius: 2,
            elevation: 2,
          }}
        >
          <Text
            style={{
              fontSize: 14,
              color: '#172A3A',
              fontWeight: 'bold',
            }}
          >
            👤 {currentUser.role === 'ROLE_ADMIN' ? 'Admin' : 'User'}
          </Text>

          <Pressable
            style={{
              backgroundColor: '#FEE2E2',
              paddingHorizontal: 14,
              paddingVertical: 8,
              borderRadius: 8,
            }}
            onPress={handleSignOut}
            accessibilityRole="button"
          >
            <Text
              style={{
                color: '#DC2626',
                fontSize: 12,
                fontWeight: 'bold',
              }}
            >
              Sign Out
            </Text>
          </Pressable>
        </View>

        {/* Admin Quick Shortcut */}
        {currentUser.role === 'ROLE_ADMIN' && (
          <Pressable
            style={{
              width: '100%',
              backgroundColor: '#0F172A',
              padding: 12,
              borderRadius: 10,
              marginBottom: 16,
              alignItems: 'center',
              borderWidth: 1,
              borderColor: '#334155',
            }}
            onPress={() => router.push('/sos')}
          >
            <Text
              style={{
                color: '#38BDF8',
                fontWeight: 'bold',
                fontSize: 13,
              }}
            >
              🛡️ Open SafeSpace Admin Console →
            </Text>
          </Pressable>
        )}

        {/* SafeSpace Application Logo */}
        <Image
          source={require('../../assets/images/safespace-logo.png')}
          style={styles.logoImage}
          resizeMode="contain"
          accessibilityLabel="SafeSpace Logo"
        />

        {/* Application Name */}
        <Text style={styles.logo}>SafeSpace</Text>

        {/* Subtitle */}
        <Text style={styles.subtitle}>
          Your safety matters.
        </Text>

        {/* Application Description */}
        <Text style={styles.description}>
          A safer space to seek help, preserve
          evidence and report incidents.
        </Text>

        {/* Module 1: SOS & Emergency Routing */}
        <Pressable
          style={styles.sos}
          onPress={handleSOSPress}
        >
          <Text style={styles.sosText}>
            SOS
          </Text>
        </Pressable>

        {/* Module Section Heading */}
        <Text style={styles.heading}>
          How can we help you?
        </Text>

        {/* Navigation to Other Modules */}
        {modules.map((module) => (
          <Pressable
            key={module.name}
            style={styles.button}
            onPress={() => router.push(module.path)}
          >
            <Text style={styles.buttonText}>
              {module.name}
            </Text>
          </Pressable>
        ))}

        {/* Accept Trusted Contact Invitation - Students Only */}
        {currentUser.role === 'ROLE_STUDENT' && (
          <Pressable
            style={styles.button}
            onPress={() => router.push('/accept-invitation' as any)}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>
              Accept Trusted Contact Invitation
            </Text>
          </Pressable>
        )}

        {/* Development Warning */}
        <Text style={styles.note}>
          Development preview — not for real emergencies.
        </Text>
      </ScrollView>
    </SafeAreaView>
  );
}
