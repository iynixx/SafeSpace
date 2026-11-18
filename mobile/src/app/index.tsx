
import React from 'react';
import {
  View,
  Text,
  Pressable,
  StatusBar,
  Image,
} from 'react-native';

import { useRouter, type Href } from 'expo-router';

import { styles } from '../styles/homeStyles';

export default function HomeScreen() {
  const router = useRouter();

  const modules: { name: string; path: Href }[] = [
    { name: 'Record Evidence', path: '/evidence' },
    { name: 'Chat Support', path: '/chatbot' },
    { name: 'Report Incident', path: '/reports' },
    { name: 'My Cases', path: '/reports' },
  ];

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" />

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
        onPress={() => router.push('/sos')}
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

      {/* Development Warning */}
      <Text style={styles.note}>
        Development preview — not for real emergencies.
      </Text>
    </View>
  );
}
