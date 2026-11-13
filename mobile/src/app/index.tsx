
import React from 'react';
import {
  View,
  Text,
  Pressable,
  StatusBar,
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

      <Text style={styles.logo}>SafeSpace</Text>

      <Text style={styles.subtitle}>
        Your safety matters.
      </Text>

      <Text style={styles.description}>
        A safer space to seek help, preserve
        evidence and report incidents.
      </Text>

      {/* Module 1: SOS */}
      <Pressable
        style={styles.sos}
        onPress={() => router.push('/sos')}
      >
        <Text style={styles.sosText}>
          SOS
        </Text>
      </Pressable>

      <Text style={styles.heading}>
        How can we help you?
      </Text>

      {/* Navigation to the other modules */}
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

      <Text style={styles.note}>
        Development preview — not for real emergencies.
      </Text>
    </View>
  );
}
