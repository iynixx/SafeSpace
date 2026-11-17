import React from 'react';
import { Modal, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { CASE_COLORS, myCaseStyles as styles } from '../../styles/MyCasestyles';
import { CaseStatus, IncidentCase } from '../../features/report/types';

interface Props {
  caseItem: IncidentCase | null;
  onClose: () => void;
}

const STATUS_STEPS: CaseStatus[] = ['Submitted', 'Under Review', 'Closed'];

export default function CaseDetailModal({ caseItem, onClose }: Props) {
  if (!caseItem) return null;

  const currentStepIndex = STATUS_STEPS.indexOf(caseItem.status);

  return (
    <Modal
      visible={caseItem !== null}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          <View style={styles.caseHeaderRow}>
            <Text style={styles.caseIdText}>{caseItem.caseId}</Text>
            <Text style={{ fontSize: 13, fontWeight: '700', color: CASE_COLORS.teal }}>
              {caseItem.status}
            </Text>
          </View>

          <ScrollView style={styles.detailScroll}>
            <Text style={[styles.detailLabel, { marginTop: 0 }]}>Category</Text>
            <Text style={styles.detailValue}>{caseItem.category}</Text>

            <Text style={styles.detailLabel}>Incident Date & Time</Text>
            <Text style={styles.detailValue}>{caseItem.occurredAt}</Text>

            <Text style={styles.detailLabel}>Location</Text>
            <Text style={styles.detailValue}>{caseItem.locationText}</Text>

            <Text style={styles.detailLabel}>Narrative Description</Text>
            <Text style={styles.detailValue}>{caseItem.description}</Text>

            <Text style={styles.detailLabel}>Case Lifecycle Progress</Text>
            {STATUS_STEPS.map((step, index) => {
              const isCompleted = index <= currentStepIndex;
              return (
                <View key={step} style={styles.timelineRow}>
                  <View
                    style={
                      isCompleted ? styles.timelineDotActive : styles.timelineDotPending
                    }
                  />
                  <Text
                    style={[
                      styles.timelineText,
                      !isCompleted && { color: CASE_COLORS.textMuted },
                    ]}
                  >
                    {step}
                    {step === caseItem.status ? ' (Current)' : ''}
                  </Text>
                </View>
              );
            })}

            <Text style={styles.detailLabel}>
              Linked Evidence ({caseItem.attachments.length})
            </Text>
            {caseItem.attachments.length === 0 ? (
              <Text style={styles.detailValue}>No evidence files attached.</Text>
            ) : (
              caseItem.attachments.map((file) => (
                <View key={file.id} style={styles.attachmentRow}>
                  <Text style={styles.attachmentTitle}>{file.label}</Text>
                  <Text style={styles.attachmentMeta}>
                    {file.source} • {file.durationOrSize} • SHA-256 Verified
                  </Text>
                </View>
              ))
            )}

            {caseItem.adminNote && (
              <>
                <Text style={styles.detailLabel}>Administrator Update</Text>
                <Text style={styles.detailValue}>{caseItem.adminNote}</Text>
              </>
            )}

            <Text style={styles.detailLabel}>Last Updated</Text>
            <Text style={styles.detailValue}>{caseItem.updatedAt}</Text>
          </ScrollView>

          <TouchableOpacity style={styles.primaryButton} onPress={onClose}>
            <Text style={styles.primaryButtonText}>Close Details</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}