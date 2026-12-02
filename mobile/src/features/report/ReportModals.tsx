import React from 'react';
import { Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { reportStyles as styles } from '../../styles/reportStyles';
import { EvidenceItem } from './types';

interface ValidationModalProps {
  visible: boolean;
  errors: string[];
  onClose: () => void;
}

export function ValidationWarningModal({
  visible,
  errors,
  onClose,
}: ValidationModalProps) {
  return (
    <Modal visible={visible} animationType="fade" transparent onRequestClose={onClose}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.warningBadge}>
            <Text style={styles.warningBadgeText}>REQUIRED INFORMATION MISSING</Text>
          </View>
          <Text style={styles.sectionHeading}>Incomplete Incident Form</Text>
          <Text style={styles.helperText}>
            Please fill in all the required information first before reviewing your
            dossier:
          </Text>

          <View style={styles.previewScroll}>
            {errors.map((err, idx) => (
              <Text key={idx} style={styles.previewValue}>
                • {err}
              </Text>
            ))}
          </View>

          <TouchableOpacity style={styles.primaryButton} onPress={onClose}>
            <Text style={styles.primaryButtonText}>OK, Complete Form</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

interface ConfirmModalProps {
  visible: boolean;
  category: string;
  occurredDate: string;
  occurredTime: string;
  locationText: string;
  description: string;
  attachments: EvidenceItem[];
  isSubmitting: boolean;
  onConfirm: () => void;
  onEdit: () => void;
}

export function ConfirmDossierModal({
  visible,
  category,
  occurredDate,
  occurredTime,
  locationText,
  description,
  attachments,
  isSubmitting,
  onConfirm,
  onEdit,
}: ConfirmModalProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onEdit}>
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <Text style={styles.sectionHeading}>Confirm Dossier Submission</Text>
          <Text style={styles.helperText}>
            Please verify all details below. Once submitted, a unique Case ID will be
            generated for administrator review.
          </Text>

          <ScrollView style={styles.previewScroll}>
            <Text style={styles.previewLabel}>Category</Text>
            <Text style={styles.previewValue}>{category}</Text>

            <Text style={styles.previewLabel}>Date & Time (Live Timestamp)</Text>
            <Text style={styles.previewValue}>
              {occurredDate} at {occurredTime}
            </Text>

            <Text style={styles.previewLabel}>Location</Text>
            <Text style={styles.previewValue}>{locationText}</Text>

            <Text style={styles.previewLabel}>Description</Text>
            <Text style={styles.previewValue}>{description}</Text>

            <Text style={styles.previewLabel}>Attached Evidence</Text>
            <Text style={styles.previewValue}>
              {attachments.length === 0
                ? 'None attached'
                : attachments.map((e) => `• ${e.label} (${e.source})`).join('\n')}
            </Text>
          </ScrollView>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={onConfirm}
            disabled={isSubmitting}
          >
            <Text style={styles.primaryButtonText}>
              {isSubmitting ? 'Submitting Dossier...' : 'Confirm & Submit Report'}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={onEdit}
            disabled={isSubmitting}
          >
            <Text style={styles.secondaryButtonText}>Edit Details</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}