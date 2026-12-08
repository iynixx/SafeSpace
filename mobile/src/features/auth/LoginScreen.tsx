import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Image,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Location from 'expo-location';
import { AudioModule } from 'expo-audio';
import { Camera } from 'expo-camera';
import { authService } from '../../services/authService';
import { registerFCMDevice } from '../../services/fcmService';
import {
  ensureLocationServicesEnabledAndroid,
  resetLoginLocationPromptState,
} from '../../services/locationService';
import { notificationNavigationService } from '../../services/notificationNavigationService';

export default function LoginScreen() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setError('Please enter your USM email and password.');
      return;
    }

    setLoading(true);
    setError('');

    const result = await authService.login(
      email.trim(),
      password.trim()
    );

    setLoading(false);

    if (!result.success || !result.data) {
      setError(
        result.error || 'Login failed. Please check your credentials.'
      );
      return;
    }

    // Register this phone's native FCM token
    void registerFCMDevice(result.data.token)
      .then((registration) => {
        if (!registration.success) {
          console.warn(
            '[FCM] Device registration failed:',
            registration.error
          );
        } else {
          console.log('[FCM] Device registered successfully.');
        }
      })
      .catch((err) => {
        console.warn('[FCM] Registration error:', err);
      });

    // Request permissions based on role
    const pendingSOS = notificationNavigationService.consumePendingAlert();
    resetLoginLocationPromptState();

    if (result.data.role === 'ROLE_ADMIN') {
      try {
        const locPerm = await Location.requestForegroundPermissionsAsync();
        if (locPerm.granted) {
          await ensureLocationServicesEnabledAndroid(false);
        }
      } catch {
        // Ignore if dismissed
      }
      if (pendingSOS) {
        router.replace({
          pathname: '/sos-alert' as any,
          params: { incidentId: pendingSOS.incidentId },
        });
      } else {
        router.replace('/admin-dashboard');
      }
    } else {
      try {
        await AudioModule.requestRecordingPermissionsAsync();
        await Camera.requestCameraPermissionsAsync();
        const locPerm = await Location.requestForegroundPermissionsAsync();
        if (locPerm.granted) {
          await ensureLocationServicesEnabledAndroid(false);
        }
      } catch {
        // EvidenceScreen will verify permissions before starting recording
      }
      if (pendingSOS) {
        router.replace({
          pathname: '/sos-alert' as any,
          params: { incidentId: pendingSOS.incidentId },
        });
      } else {
        router.replace('/');
      }
    }
  };

  const fillHint = (preset: 'user' | 'admin') => {
    if (preset === 'admin') {
      const demoEmail =
        process.env.EXPO_PUBLIC_DEMO_ADMIN_EMAIL || '';
      const demoPass =
        process.env.EXPO_PUBLIC_DEMO_ADMIN_PASSWORD || '';

      if (!demoEmail || !demoPass) {
        Alert.alert(
          'Admin Credentials',
          'Enter the configured admin email and password (or set EXPO_PUBLIC_DEMO_ADMIN_EMAIL / EXPO_PUBLIC_DEMO_ADMIN_PASSWORD in .env for local testing).'
        );
        return;
      }

      setEmail(demoEmail);
      setPassword(demoPass);
    }

    setError('');
  };

  return (
    <SafeAreaView style={styles.flex} edges={['top', 'bottom']}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
        >
          {/* SafeSpace Branding Header */}
          <View style={styles.headerBlock}>
            <Image
              source={require('../../../assets/images/safespace-logo.png')}
              style={styles.logoImage}
              resizeMode="contain"
              accessibilityLabel="SafeSpace Logo"
            />

            <Text style={styles.appName}>SafeSpace</Text>
            <Text style={styles.subtitle}>
              USM Campus Safety Platform
            </Text>
            <Text style={styles.tagline}>
              Emergency Safety &amp; Incident Reporting
            </Text>
          </View>

          {/* Sign-in Card */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Sign In</Text>
            <Text style={styles.cardSubtitle}>
              Enter your account credentials
            </Text>

            {/* Email */}
            <Text style={styles.label}>Email Address</Text>
            <TextInput
              style={styles.input}
              placeholder="e.g. user@usm.my"
              placeholderTextColor="#9CA3AF"
              value={email}
              onChangeText={(v) => {
                setEmail(v);
                setError('');
              }}
              autoCapitalize="none"
              keyboardType="email-address"
              autoCorrect={false}
              editable={!loading}
            />

            {/* Password */}
            <Text style={styles.label}>Password</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter password"
              placeholderTextColor="#9CA3AF"
              value={password}
              onChangeText={(v) => {
                setPassword(v);
                setError('');
              }}
              secureTextEntry
              editable={!loading}
            />

            {/* Error */}
            {error !== '' && (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>
                  ⚠️ {error}
                </Text>
              </View>
            )}

            {/* Sign In Button */}
            <TouchableOpacity
              style={[
                styles.loginBtn,
                loading && styles.loginBtnDisabled,
              ]}
              onPress={handleLogin}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.loginBtnText}>
                  Sign In →
                </Text>
              )}
            </TouchableOpacity>

            {/* Switch to Sign Up */}
            <View style={styles.signupPromptRow}>
              <Text style={styles.signupPromptText}>
                Don't have an account?{' '}
              </Text>

              <TouchableOpacity
                onPress={() => router.push('/signup' as any)}
              >
                <Text style={styles.signupPromptLink}>
                  Sign Up
                </Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Footer */}
          <Text style={styles.footer}>
            CAT304 · Universiti Sains Malaysia · 2026/27
          </Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
    backgroundColor: '#F0F4F8',
  },

  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },

  /* Header */
  headerBlock: {
    alignItems: 'center',
    marginBottom: 24,
  },

  logoImage: {
    width: 140,
    height: 140,
    alignSelf: 'center',
    marginBottom: 6,
  },

  appName: {
    fontSize: 32,
    fontWeight: '800',
    color: '#172A3A',
    letterSpacing: 0.5,
  },

  subtitle: {
    fontSize: 14,
    color: '#4B6072',
    marginTop: 4,
  },

  tagline: {
    fontSize: 12,
    color: '#78909C',
    marginTop: 2,
  },

  /* Card */
  card: {
    width: '100%',
    backgroundColor: '#FFFFFF',
    borderRadius: 20,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 12,
    elevation: 4,
    marginBottom: 24,
  },

  cardTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#172A3A',
    marginBottom: 4,
  },

  cardSubtitle: {
    fontSize: 13,
    color: '#78909C',
    marginBottom: 24,
  },

  label: {
    fontSize: 13,
    fontWeight: '600',
    color: '#4B6072',
    marginBottom: 6,
  },

  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: '#172A3A',
    marginBottom: 16,
  },

  errorBox: {
    backgroundColor: '#FEF2F2',
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
    borderLeftWidth: 4,
    borderLeftColor: '#EF4444',
  },

  errorText: {
    color: '#B91C1C',
    fontSize: 13,
  },

  loginBtn: {
    backgroundColor: '#D62828',
    borderRadius: 12,
    paddingVertical: 15,
    alignItems: 'center',
    marginTop: 4,
    shadowColor: '#D62828',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },

  loginBtnDisabled: {
    backgroundColor: '#9CA3AF',
    shadowOpacity: 0,
  },

  loginBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    letterSpacing: 0.5,
  },

  /* Switch prompt */
  signupPromptRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
  },

  signupPromptText: {
    fontSize: 13,
    color: '#64748B',
  },

  signupPromptLink: {
    fontSize: 13,
    color: '#D62828',
    fontWeight: 'bold',
  },

  footer: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
  },
});