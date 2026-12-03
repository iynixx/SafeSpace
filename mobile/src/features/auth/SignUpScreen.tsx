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
import { authService } from '../../services/authService';

export default function SignUpScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSignUp = async () => {
    // Validation
    if (!email.trim() || !password.trim()) {
      setError('Please enter your email and password.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);
    setError('');

    const result = await authService.register(
      email.trim(),
      password.trim(),
      fullName.trim(),
      phone.trim()
    );

    setLoading(false);

    if (!result.success || !result.data) {
      setError(result.error || 'Registration failed. Please try again.');
      return;
    }

    Alert.alert(
      'Account Created!',
      'Your SafeSpace account has been registered. Please sign in with your credentials.',
      [
        {
          text: 'Go to Sign In →',
          onPress: () => router.replace('/login' as any),
        },
      ]
    );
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
          <Text style={styles.subtitle}>USM Campus Safety Platform</Text>
          <Text style={styles.tagline}>Create an account to preserve evidence & access emergency support</Text>
        </View>

        {/* Sign-Up Card */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Sign Up</Text>
          <Text style={styles.cardSubtitle}>Enter your details to create an account</Text>

          {/* Full Name */}
          <Text style={styles.label}>Full Name</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. John Doe"
            placeholderTextColor="#9CA3AF"
            value={fullName}
            onChangeText={(v) => { setFullName(v); setError(''); }}
            autoCapitalize="words"
            autoCorrect={false}
            editable={!loading}
          />

          {/* Email */}
          <Text style={styles.label}>Email Address *</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. yourname@student.usm.my"
            placeholderTextColor="#9CA3AF"
            value={email}
            onChangeText={(v) => { setEmail(v); setError(''); }}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
            editable={!loading}
          />

          {/* Phone Number */}
          <Text style={styles.label}>Phone Number</Text>
          <TextInput
            style={styles.input}
            placeholder="e.g. 0123456789"
            placeholderTextColor="#9CA3AF"
            value={phone}
            onChangeText={(v) => { setPhone(v); setError(''); }}
            keyboardType="phone-pad"
            editable={!loading}
          />

          {/* Password */}
          <Text style={styles.label}>Password * (min 6 characters)</Text>
          <TextInput
            style={styles.input}
            placeholder="Create password"
            placeholderTextColor="#9CA3AF"
            value={password}
            onChangeText={(v) => { setPassword(v); setError(''); }}
            secureTextEntry
            editable={!loading}
          />

          {/* Confirm Password */}
          <Text style={styles.label}>Confirm Password *</Text>
          <TextInput
            style={styles.input}
            placeholder="Re-enter password"
            placeholderTextColor="#9CA3AF"
            value={confirmPassword}
            onChangeText={(v) => { setConfirmPassword(v); setError(''); }}
            secureTextEntry
            editable={!loading}
          />

          {/* Error */}
          {error !== '' && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          )}

          {/* Sign Up Button */}
          <TouchableOpacity
            style={[styles.signupBtn, loading && styles.signupBtnDisabled]}
            onPress={handleSignUp}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.signupBtnText}>Create Account →</Text>
            )}
          </TouchableOpacity>

          {/* Switch to Sign In */}
          <View style={styles.signinPromptRow}>
            <Text style={styles.signinPromptText}>Already have an account? </Text>
            <TouchableOpacity onPress={() => router.replace('/login' as any)}>
              <Text style={styles.signinPromptLink}>Sign In</Text>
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
  flex: { flex: 1, backgroundColor: '#F0F4F8' },

  container: {
    flexGrow: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 36,
  },

  /* Header */
  headerBlock: { alignItems: 'center', marginBottom: 20 },
  logoImage: {
    width: 120,
    height: 120,
    alignSelf: 'center',
    marginBottom: 4,
  },
  appName: { fontSize: 30, fontWeight: '800', color: '#172A3A', letterSpacing: 0.5 },
  subtitle: { fontSize: 13, color: '#4B6072', marginTop: 3 },
  tagline: { fontSize: 11, color: '#78909C', marginTop: 2, textAlign: 'center', paddingHorizontal: 16 },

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
    marginBottom: 20,
  },
  cardTitle: { fontSize: 22, fontWeight: '700', color: '#172A3A', marginBottom: 4 },
  cardSubtitle: { fontSize: 13, color: '#78909C', marginBottom: 20 },

  label: { fontSize: 13, fontWeight: '600', color: '#4B6072', marginBottom: 6 },
  input: {
    backgroundColor: '#F8FAFC',
    borderWidth: 1.5,
    borderColor: '#E2E8F0',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 11,
    fontSize: 15,
    color: '#172A3A',
    marginBottom: 14,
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

  signupBtn: {
    backgroundColor: '#247D78',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
    shadowColor: '#247D78',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 6,
  },
  signupBtnDisabled: { backgroundColor: '#9CA3AF', shadowOpacity: 0 },
  signupBtnText: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', letterSpacing: 0.5 },

  /* Switch prompt */
  signinPromptRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 18,
  },
  signinPromptText: { fontSize: 13, color: '#64748B' },
  signinPromptLink: { fontSize: 13, color: '#247D78', fontWeight: 'bold' },

  footer: {
    fontSize: 11,
    color: '#94A3B8',
    textAlign: 'center',
    marginTop: 4,
  },
});
