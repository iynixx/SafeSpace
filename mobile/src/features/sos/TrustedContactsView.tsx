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
import {
  getTrustedContactsApi,
  addTrustedContactApi,
  deleteTrustedContactApi,
  TrustedContact,
} from '../../services/sosApiService';

interface TrustedContactsViewProps {
  studentId: string;
}

export default function TrustedContactsView({ studentId }: TrustedContactsViewProps) {
  const [contacts, setContacts] = useState<TrustedContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);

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
      Alert.alert('Required Fields', 'Please enter both the contact name and phone number.');
      return;
    }

    if (!consent) {
      Alert.alert('Consent Required', 'The recipient must consent to receiving emergency alerts.');
      return;
    }

    setSubmitting(true);
    const res = await addTrustedContactApi({
      studentId,
      name: name.trim(),
      phoneNumber: phone.trim(),
      relationship,
      consentGranted: consent,
      fcmToken: `sample-token-${Date.now()}`,
    });

    if (res.success && res.data) {
      setContacts((prev) => [...prev, res.data!]);
      setName('');
      setPhone('');
      setShowAddForm(false);
      Alert.alert('Contact Enrolled', `${res.data.name} has been enrolled as a trusted contact.`);
    } else {
      Alert.alert('Enrolment Error', res.error || 'Could not enrol contact.');
    }
    setSubmitting(false);
  };

  const handleDelete = (contactId: string, contactName: string) => {
    Alert.alert('Remove Contact?', `Remove ${contactName} from your trusted emergency contacts?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          const res = await deleteTrustedContactApi(contactId);
          if (res.success) {
            setContacts((prev) => prev.filter((c) => c.contactId !== contactId));
          }
        },
      },
    ]);
  };

  return (
    <View style={tcStyles.container}>
      <View style={tcStyles.headerRow}>
        <View style={{ flex: 1 }}>
          <Text style={tcStyles.sectionTitle}>👥 Trusted Emergency Contacts</Text>
          <Text style={tcStyles.sectionSubtitle}>
            Enrolled recipients receive automatic silent push alerts when you activate SOS.
          </Text>
        </View>
        <Pressable
          style={tcStyles.addToggleBtn}
          onPress={() => setShowAddForm(!showAddForm)}
          accessibilityRole="button"
        >
          <Text style={tcStyles.addToggleBtnText}>{showAddForm ? '✕ Close' : '+ Enrol'}</Text>
        </Pressable>
      </View>

      {/* Add Contact Form */}
      {showAddForm && (
        <View style={tcStyles.formCard}>
          <Text style={tcStyles.formTitle}>Enrol New Emergency Contact</Text>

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
                style={[tcStyles.relPill, relationship === rel && tcStyles.relPillActive]}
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
            <View style={[tcStyles.checkbox, consent && tcStyles.checkboxChecked]}>
              {consent && <Text style={tcStyles.checkmark}>✓</Text>}
            </View>
            <Text style={tcStyles.consentText}>
              Recipient has consented to receive automatic emergency alerts from SafeSpace.
            </Text>
          </Pressable>

          <Pressable
            style={[tcStyles.submitBtn, submitting && { opacity: 0.6 }]}
            onPress={handleAddContact}
            disabled={submitting}
            accessibilityRole="button"
          >
            {submitting ? (
              <ActivityIndicator color="#FFFFFF" size="small" />
            ) : (
              <Text style={tcStyles.submitBtnText}>Verify & Save Contact</Text>
            )}
          </Pressable>
        </View>
      )}

      {/* Enrolled Contacts List */}
      {loading ? (
        <ActivityIndicator color="#247D78" style={{ marginVertical: 10 }} />
      ) : contacts.length === 0 ? (
        <View style={tcStyles.emptyBox}>
          <Text style={tcStyles.emptyText}>
            No trusted contacts enrolled yet. Tap "+ Enrol" to add your roommates or family.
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
              <Text style={tcStyles.phoneText}>📞 {c.phoneNumber}</Text>
              <Text style={tcStyles.consentBadge}>✓ Recipient Consent Recorded</Text>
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
