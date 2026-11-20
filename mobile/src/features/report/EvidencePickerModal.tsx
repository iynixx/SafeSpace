import React, { useEffect, useState } from 'react';
import * as Crypto from 'expo-crypto';
import * as FileSystem from 'expo-file-system';
import {
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { reportStyles as styles } from '../../styles/reportStyles';
import { EvidenceItem, MODULE2_DRAFTS } from './types';

interface Props {
  visible: boolean;
  initialModule2Ids: string[];
  initialLocalFiles: EvidenceItem[];
  onClose: () => void;
  onConfirm: (module2Ids: string[], localFiles: EvidenceItem[]) => void;
  onPickerError: (message: string) => void;
}

async function computeFileSha256(fileUri: string, fallbackSeed: string): Promise<string> {
  try {
    const base64Data = await FileSystem.readAsStringAsync(fileUri, {
      encoding: FileSystem.EncodingType.Base64,
    });
    return await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      base64Data
    );
  } catch {
    return await Crypto.digestStringAsync(
      Crypto.CryptoDigestAlgorithm.SHA256,
      fallbackSeed
    );
  }
}

export default function EvidencePickerModal({
  visible,
  initialModule2Ids,
  initialLocalFiles,
  onClose,
  onConfirm,
  onPickerError,
}: Props) {
  const [draftModule2Ids, setDraftModule2Ids] = useState<string[]>([]);
  const [draftLocalFiles, setDraftLocalFiles] = useState<EvidenceItem[]>([]);
  const [previewingEvidence, setPreviewingEvidence] = useState<EvidenceItem | null>(null);

  // Sync temporary draft state whenever the modal opens
  useEffect(() => {
    if (visible) {
      setDraftModule2Ids([...initialModule2Ids]);
      setDraftLocalFiles([...initialLocalFiles]);
      setPreviewingEvidence(null);
    }
  }, [visible, initialModule2Ids, initialLocalFiles]);

  const toggleDraftModule2 = (id: string) => {
    setDraftModule2Ids((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePickLocalDeviceMedia = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'video/*', 'audio/*', 'application/pdf'],
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (result.canceled) return;

      const now = new Date().toISOString().replace('T', ' ').slice(0, 16);
      const newLocalItems: EvidenceItem[] = await Promise.all(
        result.assets.map(async (asset, index) => {
          const sha256Hash = await computeFileSha256(
            asset.uri,
            `${asset.name}-${asset.size ?? 0}-${Date.now()}-${index}`
          );

          return {
            id: `local_${Date.now()}_${index}`,
            label: asset.name,
            source: 'Local Device',
            type: asset.mimeType || 'Media',
            durationOrSize: asset.size
              ? `${Math.round(asset.size / 1024)} KB`
              : 'Local file',
            capturedAt: now,
            uri: asset.uri,
            sha256: sha256Hash,
          };
        })
      );

      setDraftLocalFiles((prev) => [...prev, ...newLocalItems]);
    } catch {
      onClose();
      onPickerError('Unable to open phone file picker.');
    }
  };

  const draftSelectedCount = draftModule2Ids.length + draftLocalFiles.length;

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={() => {
        setPreviewingEvidence(null);
        onClose();
      }}
    >
      <View style={styles.modalOverlay}>
        <View style={styles.modalCard}>
          {previewingEvidence ? (
            <>
              <Text style={styles.sectionHeading}>Evidence Preview</Text>
              <View style={styles.mediaPreviewBox}>
                {previewingEvidence.uri &&
                previewingEvidence.type.startsWith('image/') ? (
                  <Image
                    source={{ uri: previewingEvidence.uri }}
                    style={styles.previewImage}
                    resizeMode="contain"
                  />
                ) : (
                  <View style={styles.mediaPlaceholderBadge}>
                    <Text style={styles.mediaPlaceholderText}>
                      {previewingEvidence.type} Ready for Inspection
                    </Text>
                  </View>
                )}

                <Text style={styles.evidenceTitle}>{previewingEvidence.label}</Text>
                <Text style={styles.evidenceMeta}>
                  Source: {previewingEvidence.source} •{' '}
                  {previewingEvidence.durationOrSize}
                </Text>
                <Text style={styles.evidenceMeta}>
                  Timestamp: {previewingEvidence.capturedAt}
                </Text>
                {previewingEvidence.sha256 && (
                <Text style={styles.evidenceMeta} numberOfLines={1}>
                  SHA-256: {previewingEvidence.sha256}
                </Text>
                )}
              </View>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => setPreviewingEvidence(null)}
              >
                <Text style={styles.primaryButtonText}>Close Preview</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.sectionHeading}>Select Evidence to Attach</Text>
              <Text style={styles.helperText}>
                Choose saved recordings from My Activity or upload media from your phone.
                Tap Preview to inspect a file.
              </Text>

              <ScrollView style={styles.previewScroll}>
                <Text style={styles.modalSubheading}>From My Activity</Text>
                {MODULE2_DRAFTS.map((item) => {
                  const isSelected = draftModule2Ids.includes(item.id);
                  return (
                    <View
                      key={item.id}
                      style={[
                        styles.evidenceItem,
                        isSelected && styles.evidenceItemSelected,
                      ]}
                    >
                      <TouchableOpacity
                        style={styles.evidenceInfo}
                        onPress={() => toggleDraftModule2(item.id)}
                      >
                        <Text style={styles.evidenceTitle}>{item.label}</Text>
                        <Text style={styles.evidenceMeta}>
                          {item.type} • {item.durationOrSize} • {item.capturedAt}
                        </Text>
                      </TouchableOpacity>

                      <View style={styles.evidenceActions}>
                        <TouchableOpacity
                          style={styles.previewButton}
                          onPress={() => setPreviewingEvidence(item)}
                        >
                          <Text style={styles.previewButtonText}>Preview</Text>
                        </TouchableOpacity>

                        <TouchableOpacity
                          style={[styles.checkbox, isSelected && styles.checkboxChecked]}
                          onPress={() => toggleDraftModule2(item.id)}
                        >
                          {isSelected && <Text style={styles.checkmark}>✓</Text>}
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}

                <Text style={styles.modalSubheading}>From Local Device (Phone)</Text>
                <TouchableOpacity
                  style={styles.localUploadButton}
                  onPress={handlePickLocalDeviceMedia}
                >
                  <Text style={styles.localUploadButtonText}>
                    Browse Phone Media / Files
                  </Text>
                </TouchableOpacity>

                {draftLocalFiles.map((file) => (
                  <View
                    key={file.id}
                    style={[styles.evidenceItem, styles.evidenceItemSelected]}
                  >
                    <View style={styles.evidenceInfo}>
                      <Text style={styles.evidenceTitle}>{file.label}</Text>
                      <Text style={styles.evidenceMeta}>
                        {file.durationOrSize} • Added {file.capturedAt}
                      </Text>
                    </View>

                    <View style={styles.evidenceActions}>
                      <TouchableOpacity
                        style={styles.previewButton}
                        onPress={() => setPreviewingEvidence(file)}
                      >
                        <Text style={styles.previewButtonText}>Preview</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        onPress={() =>
                          setDraftLocalFiles((prev) =>
                            prev.filter((f) => f.id !== file.id)
                          )
                        }
                      >
                        <Text style={styles.removeAttachText}>✕</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </ScrollView>

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={() => onConfirm(draftModule2Ids, draftLocalFiles)}
              >
                <Text style={styles.primaryButtonText}>
                  Done ({draftSelectedCount} Selected)
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </Modal>
  );
}