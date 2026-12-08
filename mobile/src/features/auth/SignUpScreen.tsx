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
  Modal,
} from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { authService } from '../../services/authService';

const PRIVACY_POLICY_VERSION = 'MY-PDPA-2026-v1';

export default function SignUpScreen() {
  const router = useRouter();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [privacyAccepted, setPrivacyAccepted] = useState(false);
  const [privacyModalVisible, setPrivacyModalVisible] = useState(false);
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

    if (!privacyAccepted) {
      setError(
        'Please read and accept the Privacy Notice (Malaysia PDPA 2010 Principles) before creating an account.'
      );
      return;
    }

    setLoading(true);
    setError('');

    const result = await authService.register(
      email.trim(),
      password.trim(),
      fullName.trim(),
      phone.trim(),
      {
        accepted: true,
        policyVersion: PRIVACY_POLICY_VERSION,
      }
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

          {/* PDPA Privacy Notice & Consent */}
          <View style={styles.privacyBox}>
            <View style={styles.privacyHeaderRow}>
              <Text style={styles.privacyTitle}>Privacy Notice (Malaysia PDPA 2010)</Text>
              <TouchableOpacity
                onPress={() => setPrivacyModalVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Read full Privacy Notice"
              >
                <Text style={styles.privacyReadLink}>Read Full Notice</Text>
              </TouchableOpacity>
            </View>
            <Text style={styles.privacySummaryText}>
              • Collects profile, emergency GPS coordinates, SOS alerts, and user-captured or SOS auto-recorded evidence solely for campus emergency response and case integrity.{'\n'}
              • Automatic emergency recording starts only after an active SOS is confirmed and only if permissions were granted.{'\n'}
              • Admins can only view submitted cases, active SOS incidents, and SafeSpace evidence — never unrestricted access to personal galleries, chats, or unrelated device files.
            </Text>

            <TouchableOpacity
              style={styles.checkboxRow}
              onPress={() => {
                setPrivacyAccepted((prev) => !prev);
                if (error) setError('');
              }}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: privacyAccepted }}
            >
              <View
                style={[
                  styles.checkboxBox,
                  privacyAccepted && styles.checkboxBoxChecked,
                ]}
              >
                {privacyAccepted && <Text style={styles.checkboxMark}>✓</Text>}
              </View>
              <Text style={styles.checkboxLabel}>
                I have read and consent to the SafeSpace Privacy Notice ({PRIVACY_POLICY_VERSION}).
              </Text>
            </TouchableOpacity>
          </View>

          {/* Error */}
          {error !== '' && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>⚠️ {error}</Text>
            </View>
          )}

          {/* Sign Up Button */}
          <TouchableOpacity
            style={[
              styles.signupBtn,
              (loading || !privacyAccepted) && styles.signupBtnDisabled,
            ]}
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

    <Modal
      visible={privacyModalVisible}
      animationType="slide"
      transparent
      onRequestClose={() => setPrivacyModalVisible(false)}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>
            SafeSpace Privacy Notice & PDPA Consent
          </Text>
          <Text style={styles.modalVersion}>
            Policy Version: {PRIVACY_POLICY_VERSION} (Aligned with Malaysian PDPA 2010 Principles)
          </Text>

          <ScrollView style={styles.modalScroll} showsVerticalScrollIndicator>
            <Text style={styles.modalHeading}>1. Personal Data Collected</Text>
            <Text style={styles.modalBody}>
              We collect your registration details (full name, email, phone number), emergency trusted contact details you enrol, real-time GPS coordinates during active SOS alerts, incident report descriptions, and audio/video evidence captured within SafeSpace along with SHA-256 integrity hashes.
            </Text>

            <Text style={styles.modalHeading}>2. Purpose & Processing</Text>
            <Text style={styles.modalBody}>
              Your data is processed strictly to authenticate your account, notify your accepted trusted contacts and USM campus safety responders during emergencies, preserve tamper-evident incident evidence, and manage safety support cases.
            </Text>

            <Text style={styles.modalHeading}>3. Automatic Emergency Recording Trigger</Text>
            <Text style={styles.modalBody}>
              Emergency video/audio (or audio-only fallback) recording starts automatically only when an SOS emergency is actively dispatched after the 3-second countdown completes, and only if you have already granted device Camera/Microphone permissions.
            </Text>

            <Text style={styles.modalHeading}>4. Role-Restricted Admin Access</Text>
            <Text style={styles.modalBody}>
              Authorized USM SafeSpace security/admin accounts have strictly scoped access to active SOS alerts, submitted incident cases, and evidence explicitly captured or submitted inside SafeSpace. Administrators do NOT receive unrestricted access to your personal photo gallery, private chats, contacts list, or unrelated device files.
            </Text>

            <Text style={styles.modalHeading}>5. Storage, Retention & Disclosure</Text>
            <Text style={styles.modalBody}>
              Records are stored securely in Firebase Cloud Firestore, SafeSpace backend services, and Cloudinary media storage. Emergency location and status are disclosed only to your accepted trusted contacts and authorized campus responders for safety response and institutional audit retention.
            </Text>

            <Text style={styles.modalHeading}>6. Your Rights & Contact</Text>
            <Text style={styles.modalBody}>
              You may request access to, correction of, or withdrawal of consent for your personal data (subject to safety audit obligations) by contacting the SafeSpace Project & USM Campus Security team at safespace-privacy@usm.my.
            </Text>

            <View style={styles.disclaimerBox}>
              <Text style={styles.disclaimerText}>
                Legal Notice: This Privacy Notice is designed to address Malaysian Personal Data Protection Act 2010 (PDPA) principles for academic and prototype deployment and requires formal institutional legal review before asserting full statutory compliance.
              </Text>
            </View>
          </ScrollView>

          <View style={styles.modalActions}>
            <TouchableOpacity
              style={styles.modalCloseBtn}
              onPress={() => setPrivacyModalVisible(false)}
            >
              <Text style={styles.modalCloseBtnText}>Close</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.modalAcceptBtn}
              onPress={() => {
                setPrivacyAccepted(true);
                setPrivacyModalVisible(false);
                if (error) setError('');
              }}
            >
              <Text style={styles.modalAcceptBtnText}>Accept & Continue</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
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

  /* PDPA Privacy Notice */
  privacyBox: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#CBD5E1',
    padding: 12,
    marginBottom: 14,
  },
  privacyHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
    gap: 8,
  },
  privacyTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#172A3A',
    flex: 1,
  },
  privacyReadLink: {
    fontSize: 12,
    fontWeight: '700',
    color: '#247D78',
    textDecorationLine: 'underline',
  },
  privacySummaryText: {
    fontSize: 11.5,
    color: '#475569',
    lineHeight: 16.5,
    marginBottom: 10,
  },
  checkboxRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  checkboxBox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 2,
    borderColor: '#64748B',
    backgroundColor: '#FFFFFF',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkboxBoxChecked: {
    backgroundColor: '#247D78',
    borderColor: '#247D78',
  },
  checkboxMark: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
  },
  checkboxLabel: {
    flex: 1,
    fontSize: 12.5,
    color: '#1E293B',
    fontWeight: '600',
    lineHeight: 18,
  },

  /* Privacy Modal */
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    padding: 18,
  },
  modalCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    maxHeight: '85%',
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#172A3A',
  },
  modalVersion: {
    fontSize: 12,
    color: '#247D78',
    fontWeight: '600',
    marginTop: 4,
    marginBottom: 12,
  },
  modalScroll: {
    marginBottom: 14,
  },
  modalHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#172A3A',
    marginTop: 8,
    marginBottom: 4,
  },
  modalBody: {
    fontSize: 12.5,
    color: '#475569',
    lineHeight: 18,
  },
  disclaimerBox: {
    marginTop: 12,
    backgroundColor: '#FEF3C7',
    borderRadius: 8,
    padding: 10,
    borderLeftWidth: 3,
    borderLeftColor: '#D97706',
  },
  disclaimerText: {
    fontSize: 11.5,
    color: '#92400E',
    lineHeight: 16.5,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 10,
  },
  modalCloseBtn: {
    flex: 1,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#E2E8F0',
    alignItems: 'center',
  },
  modalCloseBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#334155',
  },
  modalAcceptBtn: {
    flex: 1.5,
    paddingVertical: 11,
    borderRadius: 10,
    backgroundColor: '#247D78',
    alignItems: 'center',
  },
  modalAcceptBtnText: {
    fontSize: 14,
    fontWeight: '700',
    color: '#FFFFFF',
  },
});
