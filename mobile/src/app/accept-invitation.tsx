
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';

import { authService } from '../services/authService';
import { acceptTrustedContactInvitationApi } from '../services/sosApiService';

export default function AcceptInvitationScreen() {
  const router = useRouter();

  const [invitationCode, setInvitationCode] = useState('');
  const [loading, setLoading] = useState(false);

  const handleAcceptInvitation = async () => {
    const user = authService.getCurrentUser();

    if (!user || !user.token) {
      router.replace('/login' as any);
      return;
    }

    if (user.role !== 'ROLE_STUDENT') {
      Alert.alert(
        'Access denied',
        'Only student accounts can accept trusted contact invitations.'
      );
      return;
    }

    const code = invitationCode.trim();

    if (!code) {
      Alert.alert('Missing code', 'Please enter your invitation code.');
      return;
    }

    try {
      setLoading(true);

      await acceptTrustedContactInvitationApi(code);

      Alert.alert(
        'Invitation accepted',
        'You are now linked as a trusted contact. You may receive emergency alerts from this student.',
        [
          {
            text: 'OK',
            onPress: () => router.replace('/'),
          },
        ]
      );

      setInvitationCode('');
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Unable to accept the invitation. Please try again.';

      Alert.alert('Invitation failed', message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView
      style={{ flex: 1, backgroundColor: '#F6F8F7' }}
      edges={['top', 'left', 'right']}
    >
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            paddingHorizontal: 24,
            paddingVertical: 16,
            justifyContent: 'center',
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View
            style={{
              transform: [{ translateY: -18 }],
            }}
          >
            <Pressable onPress={() => router.back()}>
              <Text
                style={{
                  color: '#247D78',
                  fontWeight: '600',
                  marginBottom: 24,
                }}
              >
                ← Back
              </Text>
            </Pressable>

            <View
              style={{
                backgroundColor: '#FFFFFF',
                borderRadius: 16,
                padding: 24,
                borderWidth: 1,
                borderColor: '#E2E8F0',
              }}
            >
              <Text
                style={{
                  fontSize: 25,
                  fontWeight: 'bold',
                  color: '#172A3A',
                  marginBottom: 10,
                }}
              >
                Accept Invitation
              </Text>

              <Text
                style={{
                  fontSize: 14,
                  color: '#64748B',
                  lineHeight: 22,
                  marginBottom: 25,
                }}
              >
                Enter the secure invitation code shared with you by the
                SafeSpace student who wants to add you as a trusted contact.
              </Text>

              <Text
                style={{
                  fontSize: 14,
                  fontWeight: '600',
                  color: '#172A3A',
                  marginBottom: 8,
                }}
              >
                Invitation Code
              </Text>

              <TextInput
                value={invitationCode}
                onChangeText={setInvitationCode}
                placeholder="Enter your invitation code"
                placeholderTextColor="#94A3B8"
                autoCapitalize="none"
                autoCorrect={false}
                editable={!loading}
                style={{
                  borderWidth: 1,
                  borderColor: '#CBD5E1',
                  borderRadius: 10,
                  padding: 14,
                  fontSize: 14,
                  color: '#172A3A',
                  marginBottom: 20,
                  backgroundColor: '#FFFFFF',
                }}
              />

              <Pressable
                onPress={handleAcceptInvitation}
                disabled={loading || !invitationCode.trim()}
                style={{
                  backgroundColor:
                    loading || !invitationCode.trim()
                      ? '#94A3B8'
                      : '#247D78',
                  padding: 15,
                  borderRadius: 10,
                  alignItems: 'center',
                }}
              >
                {loading ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text
                    style={{
                      color: '#FFFFFF',
                      fontSize: 15,
                      fontWeight: 'bold',
                    }}
                  >
                    Accept Invitation
                  </Text>
                )}
              </Pressable>

              <Text
                style={{
                  color: '#64748B',
                  fontSize: 12,
                  lineHeight: 19,
                  marginTop: 20,
                }}
              >
                Please use your own SafeSpace student account. Invitation
                codes are single-use and expire after 24 hours.
              </Text>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
