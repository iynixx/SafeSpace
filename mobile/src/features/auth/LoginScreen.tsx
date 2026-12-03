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
import { authService } from '../../services/authService';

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

    const result = await authService.login(email.trim(), password.trim());

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error || 'Login failed. Please check your credentials.');
      return;
    }

    // Route based on role
    if (result.data.role === 'ROLE_ADMIN') {
      router.replace('/admin-dashboard'); // Security Admin goes to Security Command Console
    } else {
      router.replace('/'); // Student goes to SafeSpace Main Home Menu (all proposal modules)
    }
  };

  const fillHint = (preset: 'user' | 'admin') => {
    if (preset === 'user') {
      setEmail('user@usm.my');
      setPassword('user123');
    } else {
      setEmail('admin@usm.my');
      setPassword('admin123');
    }
    setError('');
  };

  return (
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
          <Text style={styles.subtitle}>USM Campus Safety Platform</Text>
          <Text style={styles.tagline}>Emergency Safety &amp; Incident Reporting</Text>
        </View>

        {/* Sign-in Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign In</Text>
          <Text style={styles.cardSubtitle}>Enter your account credentials</Text>

          {/* Email */}
          <Text style={styles.label}>Email Address</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. user@usm.my"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={(v) => { setEmail(v); setError(''); }}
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
            onChangeText={(v) => { setPassword(v); setError(''); }}
            secureTextEntry
            editable={!loading}
          />

          {/* Error */}
          {error !== '' && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          )}

          {/* Sign In Button */}
          <TouchableOpacity
            style={[styles.loginBtn, loading && styles.loginBtnDisabled]}
            onPress={handleLogin}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.loginBtnText}>Sign In →</Text>
            )}
          </TouchableOpacity>

          {/* Demo shortcuts */}
          <View style={styles.hintRow}>
            <Text style={styles.hintLabel}>Quick fill:</Text>
            <TouchableOpacity
              style={styles.hintChip}
              onPress={() => fillHint('user')}
              disabled={loading}
            >
              <Text style={styles.hintChipText}>👤 User</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.hintChip, styles.hintChipAdmin]}
              onPress={() => fillHint('admin')}
              disabled={loading}
            >
              <Text style={styles.hintChipText}>🛡️ Admin</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>
          CAT304 · Universiti Sains Malaysia · 2026/27
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#F0F4F8' },

  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 40,
  },

  /* Header */
  headerBlock: { alignItems: 'center', marginBottom: 24 },
  logoImage: {
    width: 140,
    height: 140,
    alignSelf: 'center',
    marginBottom: 6,
  },
  appName: { fontSize: 32, fontWeight: '800', color: '#172A3A', letterSpacing: 0.5 },
  subtitle: { fontSize: 14, color: '#4B6072', marginTop: 4 },
  tagline: { fontSize: 12, color: '#78909C', marginTop: 2 },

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
  cardTitle: { fontSize: 22, fontWeight: '700', color: '#172A3A', marginBottom: 4 },
  cardSubtitle: { fontSize: 13, color: '#78909C', marginBottom: 24 },

  label: { fontSize: 13, fontWeight: '600', color: '#4B6072', marginBottom: 6 },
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
  errorText: { color: '#B91C1C', fontSize: 13 },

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
  loginBtnDisabled: { backgroundColor: '#9CA3AF', shadowOpacity: 0 },
  loginBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },

  /* Demo hint chips */
  hintRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 20,
    gap: 8,
    flexWrap: 'wrap',
  },
  hintLabel: { fontSize: 12, color: '#78909C', marginRight: 4 },
  hintChip: {
    backgroundColor: '#EFF6FF',
    borderRadius: 20,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderWidth: 1,
    borderColor: '#BFDBFE',
  },
  hintChipAdmin: { backgroundColor: '#F0FDF4', borderColor: '#BBF7D0' },
  hintChipText: { fontSize: 12, color: '#1E40AF', fontWeight: '600' },

  footer: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 8,
  },
});