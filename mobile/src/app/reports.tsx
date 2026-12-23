import React, { useEffect, useState } from 'react';
import * as Location from 'expo-location';
import {
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { reportStyles as styles } from '../styles/reportStyles';
import EvidencePickerModal from '../features/report/EvidencePickerModal';
import {
  ConfirmDossierModal,
  ValidationWarningModal,
} from '../features/report/ReportModals';
import {
  EvidenceItem,
  INCIDENT_CATEGORIES,
  SubmittedReceipt,
} from '../features/report/types';
import { submitIncidentCaseToFirebase } from '../services/caseApiService';
import { ensureLocationServicesEnabledAndroid } from '../services/locationService';

function getLiveDateTime() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return {
    dateStr: `${year}-${month}-${day}`,
    timeStr: `${hours}:${minutes}:${seconds}`,
  };
}

export default function ReportsScreen() {
  const router = useRouter();

  const initialDateTime = getLiveDateTime();
  const [occurredDate, setOccurredDate] = useState(initialDateTime.dateStr);
  const [occurredTime, setOccurredTime] = useState(initialDateTime.timeStr);

  useEffect(() => {
    const interval = setInterval(() => {
      const { dateStr, timeStr } = getLiveDateTime();
      setOccurredDate(dateStr);
      setOccurredTime(timeStr);
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Form fields
  const [category, setCategory] = useState(INCIDENT_CATEGORIES[0]);
  const [locationText, setLocationText] = useState('');
  const [description, setDescription] = useState('');

  // Pre-fill category & description when navigated from Module 3 NLP Triage Chatbot
  const params = useLocalSearchParams<{
    prefillCategory?: string;
    prefillDescription?: string;
  }>();

  useEffect(() => {
    if (
      params.prefillCategory &&
      INCIDENT_CATEGORIES.includes(params.prefillCategory)
    ) {
      setCategory(params.prefillCategory);
    }
    if (params.prefillDescription) {
      setDescription(params.prefillDescription);
    }
  }, [params.prefillCategory, params.prefillDescription]);

  // Validation & Modals
  const [validationErrors, setValidationErrors] = useState<string[]>([]);
  const [showValidationModal, setShowValidationModal] = useState(false);
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [showPreviewModal, setShowPreviewModal] = useState(false);

  // Confirmed Evidence & Receipt
  const [module2Files, setModule2Files] = useState<EvidenceItem[]>([]);
  const [localFiles, setLocalFiles] = useState<EvidenceItem[]>([]);
  const [receiptCase, setReceiptCase] = useState<SubmittedReceipt | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const attachedEvidence: EvidenceItem[] = [...module2Files, ...localFiles];

  const removeConfirmedEvidence = (item: EvidenceItem) => {
    if (item.source === 'My Activity') {
      setModule2Files((prev) => prev.filter((file) => file.id !== item.id));
    } else {
      setLocalFiles((prev) => prev.filter((file) => file.id !== item.id));
    }
  };

  const validateAndOpenPreview = () => {
    const missing: string[] = [];
    if (!category.trim()) missing.push('Incident Category');
    if (!locationText.trim()) missing.push('Incident Location');
    if (!description.trim()) {
      missing.push('Incident Description / Narrative');
    } else if (description.trim().length < 15) {
      missing.push('Incident Description (must be at least 15 characters)');
    }

    if (missing.length > 0) {
      setValidationErrors(missing);
      setShowValidationModal(true);
      return;
    }

    setValidationErrors([]);
    setShowPreviewModal(true);
  };

  const [isLocating, setIsLocating] = useState(false);

  const handleUseCurrentLocation = async () => {
    setIsLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        setValidationErrors([
          'Location permission was denied. Please enter the incident location manually.',
        ]);
        setShowValidationModal(true);
        return;
      }

      const servicesEnabled = await ensureLocationServicesEnabledAndroid(false);
      if (!servicesEnabled) {
        setValidationErrors([
          'Location services are turned off. Please enable GPS to fetch your current location.',
        ]);
        setShowValidationModal(true);
        return;
      }

      const position = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const { latitude, longitude } = position.coords;

      // Reverse-geocode coordinates into a readable campus/street address
      const places = await Location.reverseGeocodeAsync({ latitude, longitude });
      const place = places[0];
      const addressParts = [
        place?.name,
        place?.street,
        place?.district || place?.city,
      ].filter(Boolean);

      const formattedLocation =
        addressParts.length > 0
          ? `${addressParts.join(', ')} (${latitude.toFixed(4)}, ${longitude.toFixed(4)})`
          : `GPS Coordinates: ${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;

      setLocationText(formattedLocation);
      if (validationErrors.length > 0) setValidationErrors([]);
    } catch {
      setValidationErrors([
        'Unable to fetch GPS location right now. Please type the location manually.',
      ]);
      setShowValidationModal(true);
    } finally {
      setIsLocating(false);
    }
  };

  const handleConfirmSubmit = async () => {
    setIsSubmitting(true);
    try {
      const randomHex = Math.random().toString(16).substring(2, 8).toUpperCase();
      const { dateStr, timeStr } = getLiveDateTime();

      const newCasePayload = {
        caseId: `SS-2026-${randomHex}`,
        category,
        occurredAt: `${dateStr} ${timeStr}`,
        locationText: locationText.trim(),
        description: description.trim(),
        status: 'Submitted' as const,
        createdAt: `${dateStr} ${timeStr}`,
        updatedAt: `${dateStr} ${timeStr}`,
        attachments: attachedEvidence,
      };

      await submitIncidentCaseToFirebase(newCasePayload);
      setReceiptCase(newCasePayload);

      setShowPreviewModal(false);
      setLocationText('');
      setDescription('');
      setModule2Files([]);
      setLocalFiles([]);
      setValidationErrors([]);
    } catch (error) {
      setShowPreviewModal(false);
      setValidationErrors([
        `Failed to submit case to Firebase: ${error instanceof Error ? error.message : String(error)}`,
      ]);
      setShowValidationModal(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const hasLocationError =
    validationErrors.includes('Incident Location') && !locationText.trim();
  const hasDescriptionError =
    validationErrors.some((err) => err.startsWith('Incident Description')) &&
    description.trim().length < 15;

  return (
    <SafeAreaView style={styles.container} edges={['bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.scrollContent}>
        <View style={styles.pageTitleContainer}>
          <Text style={styles.pageTitle}>New Incident Form</Text>
          <Text style={styles.pageSubtitle}>
            Fields marked with <Text style={styles.requiredStar}>*</Text> are required.
          </Text>
        </View>

        {receiptCase ? (
          <View style={styles.card}>
            <View style={styles.receiptBadge}>
              <Text style={styles.receiptBadgeText}>CASE SUBMITTED</Text>
            </View>
            <Text style={styles.sectionHeading}>Official Case Receipt</Text>
            <Text style={styles.helperText}>
              Your incident report and linked evidence digests have been recorded with
              SHA-256 integrity tracking.
            </Text>

            <View style={styles.receiptBox}>
              <Text style={styles.receiptLabel}>Unique Case ID</Text>
              <Text style={styles.receiptCaseId}>{receiptCase.caseId}</Text>
              <Text style={styles.receiptLabel}>Current Status</Text>
              <Text style={styles.receiptValue}>{receiptCase.status}</Text>
              <Text style={styles.receiptLabel}>Submitted Timestamp</Text>
              <Text style={styles.receiptValue}>{receiptCase.createdAt}</Text>
              <Text style={styles.receiptLabel}>Attached Evidence Items</Text>
              <Text style={styles.receiptValue}>
                {receiptCase.attachments.length} file(s) linked
              </Text>
            </View>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => {
                setReceiptCase(null);
                router.replace('/cases');
              }}
            >
              <Text style={styles.primaryButtonText}>View My Cases</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => router.back()}
            >
              <Text style={styles.secondaryButtonText}>Back to Home</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <View style={styles.card}>
            <View style={[styles.labelRow, { marginTop: 0 }]}>
              <Text style={styles.label}>
                Incident Category <Text style={styles.requiredStar}>*</Text>
              </Text>
            </View>
            <View style={styles.chipContainer}>
              {INCIDENT_CATEGORIES.map((cat) => (
                <TouchableOpacity
                  key={cat}
                  style={[styles.chip, category === cat && styles.chipSelected]}
                  onPress={() => setCategory(cat)}
                >
                  <Text
                    style={[styles.chipText, category === cat && styles.chipTextSelected]}
                  >
                    {cat}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <View style={styles.row}>
              <View style={styles.halfColumn}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>
                    Date <Text style={styles.requiredStar}>*</Text>
                  </Text>
                </View>
                <TextInput
                  style={styles.readOnlyInput}
                  value={occurredDate}
                  editable={false}
                />
              </View>

              <View style={styles.halfColumn}>
                <View style={styles.labelRow}>
                  <Text style={styles.label}>
                    Time <Text style={styles.requiredStar}>*</Text>
                  </Text>
                  <Text style={styles.liveBadge}>● Live</Text>
                </View>
                <TextInput
                  style={styles.readOnlyInput}
                  value={occurredTime}
                  editable={false}
                />
              </View>
            </View>

            <View style={styles.labelRow}>
              <Text style={styles.label}>
                Incident Location <Text style={styles.requiredStar}>*</Text>
              </Text>
              <TouchableOpacity
                style={styles.gpsButton}
                onPress={handleUseCurrentLocation}
                disabled={isLocating}
              >
                <Text style={styles.gpsButtonText}>
                  {isLocating ? 'Locating...' : 'Use Current GPS'}
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              style={[styles.input, hasLocationError && styles.inputError]}
              value={locationText}
              onChangeText={(text) => {
                setLocationText(text);
                if (validationErrors.length > 0) setValidationErrors([]);
              }}
              placeholder="e.g., School of Computer Sciences Foyer, USM"
              placeholderTextColor="#64748B"
            />

            <View style={styles.labelRow}>
              <Text style={styles.label}>
                Incident Description / Narrative <Text style={styles.requiredStar}>*</Text>
              </Text>
            </View>
            <TextInput
              style={[
                styles.input,
                styles.textArea,
                hasDescriptionError && styles.inputError,
              ]}
              value={description}
              onChangeText={(text) => {
                setDescription(text);
                if (validationErrors.length > 0) setValidationErrors([]);
              }}
              placeholder="Describe what happened, who was involved, and any immediate context..."
              multiline
              placeholderTextColor="#64748B"
              numberOfLines={5}
              textAlignVertical="top"
            />

            <View style={styles.labelRow}>
              <Text style={styles.label}>Attach Evidence (Optional)</Text>
            </View>
            <TouchableOpacity
              style={styles.selectEvidenceButton}
              onPress={() => setShowEvidenceModal(true)}
            >
              <Text style={styles.selectEvidenceButtonText}>
                {attachedEvidence.length > 0
                  ? `+ Select Evidence (${attachedEvidence.length} selected)`
                  : '+ Select Evidence'}
              </Text>
            </TouchableOpacity>

            {attachedEvidence.length > 0 && (
              <View style={styles.attachedSummaryList}>
                {attachedEvidence.map((item) => (
                  <View key={item.id} style={styles.attachedChip}>
                    <View style={styles.attachedChipInfo}>
                      <Text style={styles.attachedChipTitle}>{item.label}</Text>
                      <Text style={styles.attachedChipMeta}>
                        {item.source} • {item.durationOrSize}
                      </Text>
                    </View>
                    <TouchableOpacity onPress={() => removeConfirmedEvidence(item)}>
                      <Text style={styles.removeAttachText}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}

            {validationErrors.length > 0 && (
              <View style={styles.errorBanner}>
                <Text style={styles.errorBannerText}>
                  Please fill in all the required information first:{'\n'}
                  {validationErrors.map((err) => `• ${err}`).join('\n')}
                </Text>
              </View>
            )}

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={validateAndOpenPreview}
            >
              <Text style={styles.primaryButtonText}>Review & Preview Case</Text>
            </TouchableOpacity>
          </View>
        )}
      </ScrollView>

      <ValidationWarningModal
        visible={showValidationModal}
        errors={validationErrors}
        onClose={() => setShowValidationModal(false)}
      />

      <EvidencePickerModal
        visible={showEvidenceModal}
        initialModule2Files={module2Files}
        initialLocalFiles={localFiles}
        onClose={() => setShowEvidenceModal(false)}
        onConfirm={(mod2Files, locFiles) => {
          setModule2Files(mod2Files);
          setLocalFiles(locFiles);
          setShowEvidenceModal(false);
        }}
        onPickerError={(msg) => {
          setValidationErrors([msg]);
          setShowValidationModal(true);
        }}
      />

      <ConfirmDossierModal
        visible={showPreviewModal}
        category={category}
        occurredDate={occurredDate}
        occurredTime={occurredTime}
        locationText={locationText}
        description={description}
        attachments={attachedEvidence}
        isSubmitting={isSubmitting}
        onConfirm={handleConfirmSubmit}
        onEdit={() => setShowPreviewModal(false)}
      />
    </SafeAreaView>
  );
}