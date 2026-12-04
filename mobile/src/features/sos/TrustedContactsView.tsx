
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from 'react-native';
import * as Clipboard from 'expo-clipboard';

import {
  getTrustedContactsApi,
  addTrustedContactApi,
  deleteTrustedContactApi,
  TrustedContact,
} from '../../services/sosApiService';

interface TrustedContactsViewProps {
  studentId: string;
}

interface InvitationDetails {
  contactName: string;
  code: string;
  expiresAt: string | null;
}

export default function TrustedContactsView({
  studentId,
}: TrustedContactsViewProps) {
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [latestInvitation, setLatestInvitation] =
    useState<InvitationDetails | null>(null);

  // Form state
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [relationship, setRelationship] = useState('Friend');
  const [consent, setConsent] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    void fetchContacts();
  }, []);

  const fetchContacts = async () => {
    setLoading(true);
    const res = await getTrustedContactsApi(studentId);

    if (res.success && res.data) {
      setContacts(res.data);
    }

    setLoading(false);
  };

  const handleAddContact = async () => {
    if (!name.trim() || !phone.trim()) {
      Alert.alert(
        'Required Fields',
        'Please enter both the contact name and phone number.',
      );
      return;
    }

    if (!consent) {
      Alert.alert(
        'Consent Required',
        'The recipient must consent to receiving emergency alerts.',
      );
      return;
    }

    setSubmitting(true);

    try {
      const res = await addTrustedContactApi({
        name: name.trim(),
        phoneNumber: phone.trim(),
        relationship,
        consentGranted: consent,
      });

      if (res.success && res.data) {
        const createdContact = res.data;

        setContacts((prev) => [...prev, createdContact]);

        if (createdContact.invitationCode) {
          setLatestInvitation({
            contactName: createdContact.name,
            code: createdContact.invitationCode,
            expiresAt: createdContact.invitationExpiresAt ?? null,
          });
        } else {
          setLatestInvitation(null);
          Alert.alert(
            'Contact Added',
            'The contact was added, but no invitation code was returned. Please check the backend response.',
          );
        }

        setName('');
        setPhone('');
        setRelationship('Friend');
        setConsent(true);
        setShowAddForm(false);
      } else {
        Alert.alert(
          'Enrolment Error',
          res.error || 'Could not enrol contact.',
        );
      }
    } catch {
      Alert.alert(
        'Enrolment Error',
        'Something went wrong while adding the contact.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyInvitationCode = async () => {
    if (!latestInvitation?.code) return;

    try {
      await Clipboard.setStringAsync(latestInvitation.code);

      Alert.alert(
        'Code Copied',
        'Share this invitation code with your trusted contact.',
      );
    } catch {
      Alert.alert(
        'Copy Failed',
        'Unable to copy the invitation code. Please copy it manually.',
      );
    }
  };

  const getExpiryText = () => {
    if (!latestInvitation?.expiresAt) {
      return 'This code expires 24 hours after creation.';
    }

    const expiryDate = new Date(latestInvitation.expiresAt);

    if (Number.isNaN(expiryDate.getTime())) {
      return 'This code expires 24 hours after creation.';
    }

    return `Expires: ${expiryDate.toLocaleString()}`;
  };

  const handleDelete = (contactId: string, contactName: string) => {
    Alert.alert(
      'Remove Contact?',
      `Remove ${contactName} from your trusted emergency contacts?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Remove',
          style: 'destructive',
          onPress: async () => {
            const res = await deleteTrustedContactApi(contactId);

            if (res.success) {
              setContacts((prev) =>
                prev.filter((c) => c.contactId !== contactId),
              );

              if (latestInvitation?.contactName === contactName) {
                setLatestInvitation(null);
              }
            }
          },
        },
      ],
    );
  };

  return (
    <View style={tcStyles.container}>
      <View style={tcStyles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={tcStyles.sectionTitle}>
            👥 Trusted Emergency Contacts
          </Text>
          <Text style={tcStyles.sectionSubtitle}>
            Enrolled recipients receive automatic silent push alerts when you
            activate SOS.
          </Text>
        </View>

        <Pressable
          style={tcStyles.addToggleBtn}
          onPress={() => setShowAddForm(!showAddForm)}
          accessibilityRole="button"
        >
          <Text style={tcStyles.addToggleBtnText}>
            {showAddForm ? '✕ Close' : '+ Enrol'}
          </Text>
        </Pressable>
      </View>

      {/* Add Contact Form */}
      {showAddForm && (
        <View style={tcStyles.formCard}>
          <Text style={tcStyles.formTitle}>
            Enrol New Emergency Contact
          </Text>

          <Text style={tcStyles.label}>Full Name</Text>
          <TextInput
            style={tcStyles.input}
            placeholder="e.g. Aiman (Roommate)"
            placeholderTextColor="#9E9E9E"
            value={name}
            onChangeText={setName}
          />

          <Text style={tcStyles.label}>Malaysian Phone Number</Text>
          <TextInput
            style={tcStyles.input}
            placeholder="e.g. 0123456789 or +60123456789"
            placeholderTextColor="#9E9E9E"
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
          />

          <Text style={tcStyles.label}>Relationship</Text>
          <View style={tcStyles.relRow}>
            {['Family', 'Roommate', 'Friend', 'Lecturer'].map((rel) => (
              <Pressable
                key={rel}
                style={[
                  tcStyles.relPill,
                  relationship === rel && tcStyles.relPillActive,
                ]}
                onPress={() => setRelationship(rel)}
              >
                <Text
                  style={[
                    tcStyles.relPillText,
                    relationship === rel && tcStyles.relPillTextActive,
                  ]}
                >
                  {rel}
                </Text>
              </Pressable>
            ))}
          </View>

          {/* Consent Checkbox */}
          <Pressable
            style={tcStyles.consentRow}
            onPress={() => setConsent(!consent)}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: consent }}
          >
            <View
              style={[
                tcStyles.checkbox,
                consent && tcStyles.checkboxChecked,
              ]}
            >
              {consent && <Text style={tcStyles.checkmark}>✓</Text>}
            </View>

            <Text style={tcStyles.consentText}>
              Recipient has consented to receive automatic emergency alerts
              from SafeSpace.
            </Text>
          </Pressable>

          <Pressable
            style={[
              tcStyles.submitBtn,
              submitting && { opacity: 0.6 },
            ]}
            onPress={handleAddContact}
            disabled={submitting}
            accessibilityRole="button"
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={tcStyles.submitBtnText}>
                Verify & Save Contact
              </Text>
            )}
          </Pressable>
        </View>
      )}

      {/* One-time Invitation Code */}
      {latestInvitation && (
        <View style={tcStyles.invitationCard}>
          <Text style={tcStyles.invitationTitle}>
            Invitation Code Generated
          </Text>

          <Text style={tcStyles.invitationDescription}>
            Share this code with {latestInvitation.contactName}. They must
            log in using their own SafeSpace student account and accept your
            invitation.
          </Text>

          <View style={tcStyles.codeBox}>
            <Text selectable style={tcStyles.invitationCode}>
              {latestInvitation.code}
            </Text>
          </View>

          <Pressable
            style={tcStyles.copyCodeBtn}
            onPress={handleCopyInvitationCode}
            accessibilityRole="button"
          >
            <Text style={tcStyles.copyCodeBtnText}>
              Copy Invitation Code
            </Text>
          </Pressable>

          <Text style={tcStyles.expiryText}>
            {getExpiryText()}
          </Text>

          <Text style={tcStyles.pendingNote}>
            This invitation can only be used once. The contact will become
            active after they accept it.
          </Text>
        </View>
      )}

      {/* Enrolled Contacts List */}
      {loading ? (
        <ActivityIndicator
          color="#247D78"
          style={{ marginVertical: 10 }}
        />
      ) : contacts.length === 0 ? (
        <View style={tcStyles.emptyBox}>
          <Text style={tcStyles.emptyText}>
            No trusted contacts enrolled yet. Tap "+ Enrol" to add your
            roommates or family.
          </Text>
        </View>
      ) : (
        contacts.map((c) => (
          <View key={c.contactId} style={tcStyles.contactCard}>
            <View style={{ flex: 1 }}>
              <View style={tcStyles.nameRow}>
                <Text style={tcStyles.contactName}>{c.name}</Text>
                <Text style={tcStyles.relBadge}>{c.relationship}</Text>
              </View>

              <Text style={tcStyles.phoneText}>
                📞 {c.phoneNumber}
              </Text>

              <Text style={tcStyles.consentBadge}>
                ✓ Recipient Consent Recorded
              </Text>

              <Text style={tcStyles.statusText}>
                Invitation: {c.invitationStatus ?? 'PENDING'}
              </Text>
            </View>

            <Pressable
              style={tcStyles.deleteBtn}
              onPress={() => handleDelete(c.contactId, c.name)}
              accessibilityRole="button"
            >
              <Text style={tcStyles.deleteBtnText}>Remove</Text>
            </Pressable>
          </View>
        ))
      )}
    </View>
  );
}

const tcStyles = StyleSheet.create({
  container: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 16,
    marginBottom: 16,
    borderWidth: 1,
    borderColor: '#E2E8E6',
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 10,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 2,
  },
  sectionSubtitle: {
    fontSize: 11,
    color: '#72808A',
    lineHeight: 15,
  },
  addToggleBtn: {
    backgroundColor: '#F0F7F5',
    borderColor: '#247D78',
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
    marginLeft: 8,
  },
  addToggleBtnText: {
    color: '#247D78',
    fontSize: 12,
    fontWeight: 'bold',
  },
  formCard: {
    backgroundColor: '#F9FBFA',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#D8E2DF',
  },
  formTitle: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 8,
  },
  label: {
    fontSize: 11,
    color: '#546E7A',
    marginBottom: 4,
    fontWeight: '600',
  },
  input: {
    backgroundColor: '#FFFFFF',
    borderColor: '#CFD8DC',
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 8,
    fontSize: 13,
    color: '#172A3A',
    marginBottom: 8,
  },
  relRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  relPill: {
    backgroundColor: '#ECEFF1',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
  },
  relPillActive: {
    backgroundColor: '#247D78',
  },
  relPillText: {
    fontSize: 11,
    color: '#546E7A',
  },
  relPillTextActive: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  consentRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 10,
  },
  checkbox: {
    width: 18,
    height: 18,
    borderRadius: 4,
    borderColor: '#247D78',
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  checkboxChecked: {
    backgroundColor: '#247D78',
  },
  checkmark: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: 'bold',
  },
  consentText: {
    fontSize: 11,
    color: '#37474F',
    flex: 1,
    lineHeight: 15,
  },
  submitBtn: {
    backgroundColor: '#247D78',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  submitBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: 'bold',
  },
  invitationCard: {
    backgroundColor: '#F0F7F5',
    borderColor: '#247D78',
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
  },
  invitationTitle: {
    fontSize: 14,
    fontWeight: 'bold',
    color: '#172A3A',
    marginBottom: 6,
  },
  invitationDescription: {
    fontSize: 11,
    color: '#546E7A',
    lineHeight: 16,
    marginBottom: 10,
  },
  codeBox: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#CFD8DC',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginBottom: 8,
  },
  invitationCode: {
    fontSize: 16,
    fontWeight: 'bold',
    color: '#172A3A',
    letterSpacing: 1,
    textAlign: 'center',
  },
  copyCodeBtn: {
    backgroundColor: '#247D78',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
  },
  copyCodeBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: 'bold',
  },
  expiryText: {
    fontSize: 10,
    color: '#546E7A',
    marginTop: 8,
  },
  pendingNote: {
    fontSize: 10,
    color: '#8A5A00',
    lineHeight: 15,
    marginTop: 5,
  },
  emptyBox: {
    paddingVertical: 14,
    alignItems: 'center',
  },
  emptyText: {
    color: '#8A9BA8',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 16,
  },
  contactCard: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#F7FCFA',
    borderColor: '#D0E5DF',
    borderWidth: 1,
    borderRadius: 10,
    padding: 10,
    marginTop: 6,
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 2,
  },
  contactName: {
    fontSize: 13,
    fontWeight: 'bold',
    color: '#172A3A',
  },
  relBadge: {
    fontSize: 9,
    fontWeight: 'bold',
    color: '#00796B',
    backgroundColor: '#E0F2F1',
    paddingHorizontal: 5,
    paddingVertical: 1,
    borderRadius: 4,
  },
  phoneText: {
    fontSize: 12,
    color: '#546E7A',
    marginBottom: 2,
  },
  consentBadge: {
    fontSize: 10,
    color: '#2E7D32',
    fontWeight: '500',
  },
  statusText: {
    fontSize: 10,
    color: '#8A5A00',
    marginTop: 3,
    fontWeight: '600',
  },
  deleteBtn: {
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  deleteBtnText: {
    color: '#C62828',
    fontSize: 11,
    fontWeight: '600',
  },
});
