import React, { useEffect, useState } from 'react';
import * as Crypto from 'expo-crypto';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { VideoView, useVideoPlayer } from 'expo-video';
import {
  ActivityIndicator,
  Alert,
  Image,
  Linking,
  Modal,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { reportStyles as styles } from '../../styles/reportStyles';
import { loadUserEvidenceFromCloud } from '../evidence/evidenceApi';
import { EvidenceRecord } from '../evidence/evidenceTypes';
import { EvidenceItem } from './types';

interface Props {
  visible: boolean;
  initialModule2Files: EvidenceItem[];
  initialLocalFiles: EvidenceItem[];
  onClose: () => void;
  onConfirm: (module2Files: EvidenceItem[], localFiles: EvidenceItem[]) => void;
  onPickerError: (message: string) => void;
}

const CLOUDINARY_CLOUD_NAME = 'bk4yld2i';
const CLOUDINARY_UPLOAD_PRESET = 'safespace_unsigned';

function formatDuration(totalSeconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safeSeconds / 60);
  const secs = safeSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getLocalTimestamp(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  const hours = String(now.getHours()).padStart(2, '0');
  const minutes = String(now.getMinutes()).padStart(2, '0');
  const seconds = String(now.getSeconds()).padStart(2, '0');
  return `${year}-${month}-${day} ${hours}:${minutes}:${seconds}`;
}

function mapModule2RecordToEvidenceItem(record: EvidenceRecord): EvidenceItem {
  const mediaLabel =
    record.mediaType === 'video' ? 'Video Recording' : 'Audio Recording';

  return {
    id: record.id,
    label: `${mediaLabel} (${record.id})`,
    source: 'My Activity',
    type: record.mediaType === 'video' ? 'video/mp4' : 'audio/m4a',
    durationOrSize: `${formatDuration(record.durationSec)} • ${record.fileSizeLabel}`,
    capturedAt: record.createdAt,
    uri: record.storageUrl || record.fileUri,
    sha256: record.sha256Full,
  };
}

async function ensureReadableLocalUri(
  originalUri: string,
  fileName: string
): Promise<{ readableUri: string; isTemp: boolean }> {
  if (
    Platform.OS === 'web' ||
    originalUri.startsWith('http://') ||
    originalUri.startsWith('https://')
  ) {
    return { readableUri: originalUri, isTemp: false };
  }

  const safeName = (fileName || `upload_${Date.now()}`).replace(
    /[^a-zA-Z0-9._-]/g,
    '_'
  );

  const destUri = `${FileSystem.documentDirectory}temp_${Date.now()}_${safeName}`;

  await FileSystem.copyAsync({
    from: originalUri,
    to: destUri,
  });

  return { readableUri: destUri, isTemp: true };
}

async function computeFileSha256(
  fileUri: string,
  fallbackSeed: string
): Promise<string> {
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

async function uploadLocalMediaToCloudinary(
  fileUri: string,
  fileName: string,
  mimeType: string
): Promise<string> {
  if (fileUri.startsWith('http://') || fileUri.startsWith('https://')) {
    return fileUri;
  }

  const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;

  if (Platform.OS === 'web') {
    const response = await fetch(fileUri);
    const blob = await response.blob();

    const formData = new FormData();
    formData.append('file', blob, fileName || `evidence_${Date.now()}`);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', 'safespace_evidence');

    const res = await fetch(uploadUrl, {
      method: 'POST',
      body: formData,
    });

    const data = await res.json();

    if (!res.ok || !data.secure_url) {
      throw new Error(
        data.error?.message || `Cloudinary web error (${res.status})`
      );
    }

    return data.secure_url;
  }

  const uploadResult = await FileSystem.uploadAsync(uploadUrl, fileUri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: 'file',
    mimeType: mimeType || 'application/octet-stream',
    parameters: {
      upload_preset: CLOUDINARY_UPLOAD_PRESET,
      folder: 'safespace_evidence',
    },
  });

  const data = JSON.parse(uploadResult.body || '{}');

  if (
    uploadResult.status < 200 ||
    uploadResult.status >= 300 ||
    !data.secure_url
  ) {
    throw new Error(
      data.error?.message ||
        `Cloudinary upload failed (HTTP ${uploadResult.status})`
    );
  }

  if (
    mimeType.startsWith('video/') &&
    data.secure_url.includes('/video/upload/')
  ) {
    return data.secure_url.replace(
      '/video/upload/',
      '/video/upload/vc_h264,ac_aac/'
    );
  }

  return data.secure_url;
}

async function openEvidenceFile(uri: string) {
  const canOpen = await Linking.canOpenURL(uri);

  if (!canOpen) {
    throw new Error('This evidence file cannot be opened.');
  }

  await Linking.openURL(uri);
}

function PreviewVideoPlayer({ uri }: { uri: string }) {
  const player = useVideoPlayer(uri, (p) => {
    p.loop = false;
  });

  return (
    <VideoView
      player={player}
      style={{
        width: '100%',
        height: 210,
        borderRadius: 10,
        backgroundColor: '#000000',
        marginBottom: 10,
      }}
      nativeControls
      contentFit="contain"
    />
  );
}

export default function EvidencePickerModal({
  visible,
  initialModule2Files,
  initialLocalFiles,
  onClose,
  onConfirm,
  onPickerError,
}: Props) {
  const [vaultItems, setVaultItems] = useState<EvidenceItem[]>([]);
  const [isLoadingVault, setIsLoadingVault] = useState(false);
  const [isUploadingLocal, setIsUploadingLocal] = useState(false);
  const [draftModule2Ids, setDraftModule2Ids] = useState<string[]>([]);
  const [draftLocalFiles, setDraftLocalFiles] = useState<EvidenceItem[]>([]);
  const [previewingEvidence, setPreviewingEvidence] =
    useState<EvidenceItem | null>(null);

  useEffect(() => {
    if (!visible) return;

    setDraftModule2Ids(initialModule2Files.map((item) => item.id));
    setDraftLocalFiles([...initialLocalFiles]);
    setPreviewingEvidence(null);

    let isMounted = true;
    setIsLoadingVault(true);

    loadUserEvidenceFromCloud()
      .then((records) => {
        if (!isMounted) return;
        const draftRecords = records.filter((record) => !record.locked);
        setVaultItems(draftRecords.map(mapModule2RecordToEvidenceItem));
      })
      .catch(() => {
        if (!isMounted) return;
        setVaultItems([]);
      })
      .finally(() => {
        if (isMounted) setIsLoadingVault(false);
      });

    return () => {
      isMounted = false;
    };
  }, [visible, initialModule2Files, initialLocalFiles]);

  const toggleDraftModule2 = (id: string) => {
    setDraftModule2Ids((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handleOpenPreviewEvidence = async () => {
    if (!previewingEvidence?.uri) {
      Alert.alert('Unavailable', 'No file URL is available for this evidence.');
      return;
    }

    try {
      await openEvidenceFile(previewingEvidence.uri);
    } catch (error) {
      Alert.alert(
        'Cannot Open File',
        error instanceof Error
          ? error.message
          : 'Unable to open this evidence file.'
      );
    }
  };

  const handlePickLocalDeviceMedia = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: ['image/*', 'video/*', 'audio/*', 'application/pdf'],
        multiple: true,
        copyToCacheDirectory: false,
      });

      if (result.canceled || !result.assets || result.assets.length === 0) {
        return;
      }

      setIsUploadingLocal(true);

      const now = getLocalTimestamp();

      const newLocalItems: EvidenceItem[] = await Promise.all(
        result.assets.map(async (asset, index) => {
          const mimeType = asset.mimeType || 'application/octet-stream';

          const { readableUri, isTemp } = await ensureReadableLocalUri(
            asset.uri,
            asset.name
          );

          try {
            const sha256Hash = await computeFileSha256(
              readableUri,
              `${asset.name}-${asset.size ?? 0}-${Date.now()}-${index}`
            );

            const cloudUrl = await uploadLocalMediaToCloudinary(
              readableUri,
              asset.name,
              mimeType
            );

            return {
              id: `local_${Date.now()}_${index}`,
              label: asset.name,
              source: 'Local Device',
              type: mimeType,
              durationOrSize: asset.size
                ? `${Math.round(asset.size / 1024)} KB`
                : 'Local file',
              capturedAt: now,
              uri: cloudUrl,
              sha256: sha256Hash,
            };
          } finally {
            if (isTemp) {
              FileSystem.deleteAsync(readableUri, {
                idempotent: true,
              }).catch(() => {});
            }
          }
        })
      );

      setDraftLocalFiles((prev) => [...prev, ...newLocalItems]);

      Alert.alert(
        'Upload Successful',
        `${newLocalItems.length} file(s) uploaded.`
      );
    } catch (error) {
      const errMsg =
        error instanceof Error
          ? error.message
          : 'Unable to upload selected file.';

      Alert.alert('Upload Failed', errMsg);
      onPickerError(errMsg);
    } finally {
      setIsUploadingLocal(false);
    }
  };

  const handleConfirmSelection = () => {
    const confirmedModule2 = vaultItems.filter((item) =>
      draftModule2Ids.includes(item.id)
    );

    onConfirm(confirmedModule2, draftLocalFiles);
  };

  const draftSelectedCount = draftModule2Ids.length + draftLocalFiles.length;

  const isPreviewImage = Boolean(
    previewingEvidence?.uri &&
      (previewingEvidence.type.startsWith('image/') ||
        /\.(jpg|jpeg|png|webp|gif)(\?|$)/i.test(previewingEvidence.uri))
  );

  const isPreviewVideo = Boolean(
    previewingEvidence?.uri &&
      (previewingEvidence.type.startsWith('video/') ||
        /\.(mp4|mov|m4v|webm)(\?|$)/i.test(previewingEvidence.uri))
  );

  const isPreviewPdf = Boolean(
    previewingEvidence &&
      (previewingEvidence.type === 'application/pdf' ||
        previewingEvidence.label.toLowerCase().endsWith('.pdf') ||
        previewingEvidence.uri?.toLowerCase().endsWith('.pdf'))
  );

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
                {isPreviewImage && previewingEvidence.uri ? (
                  <Image
                    source={{ uri: previewingEvidence.uri }}
                    style={styles.previewImage}
                    resizeMode="contain"
                  />
                ) : isPreviewVideo && previewingEvidence.uri ? (
                  <PreviewVideoPlayer uri={previewingEvidence.uri} />
                ) : (
                  <View style={styles.mediaPlaceholderBadge}>
                    <Text style={styles.mediaPlaceholderText}>
                      {isPreviewPdf
                        ? 'PDF Document Ready — Tap "Open PDF Document" Below'
                        : `${previewingEvidence.type} Ready for Inspection`}
                    </Text>
                  </View>
                )}

                <Text style={styles.evidenceTitle}>
                  {previewingEvidence.label}
                </Text>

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
                onPress={handleOpenPreviewEvidence}
              >
                <Text style={styles.primaryButtonText}>
                  {isPreviewPdf
                    ? 'Open PDF Document'
                    : isPreviewVideo
                    ? 'Open Video in Browser / Player'
                    : 'Open Evidence File'}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={styles.secondaryButton}
                onPress={() => setPreviewingEvidence(null)}
              >
                <Text style={styles.secondaryButtonText}>Close Preview</Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <Text style={styles.sectionHeading}>
                Select Evidence to Attach
              </Text>

              <Text style={styles.helperText}>
                Choose saved draft recordings from My Activity or upload media
                from your phone. Tap Preview to inspect a file.
              </Text>

              <ScrollView style={styles.previewScroll}>
                <Text style={styles.modalSubheading}>
                  From My Activity (Module 2 Vault)
                </Text>

                {isLoadingVault ? (
                  <View style={{ paddingVertical: 16, alignItems: 'center' }}>
                    <ActivityIndicator size="small" />
                    <Text style={styles.evidenceMeta}>
                      Loading saved recordings...
                    </Text>
                  </View>
                ) : vaultItems.length === 0 ? (
                  <Text style={styles.helperText}>
                    No saved draft recordings found in My Activity yet. Record
                    audio or video in the Evidence tab first, or attach a file
                    from your phone below.
                  </Text>
                ) : (
                  vaultItems.map((item) => {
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
                            {item.type} • {item.durationOrSize} •{' '}
                            {item.capturedAt}
                          </Text>
                        </TouchableOpacity>

                        <View style={styles.evidenceActions}>
                          <TouchableOpacity
                            style={styles.previewButton}
                            onPress={() => setPreviewingEvidence(item)}
                          >
                            <Text style={styles.previewButtonText}>
                              Preview
                            </Text>
                          </TouchableOpacity>

                          <TouchableOpacity
                            style={[
                              styles.checkbox,
                              isSelected && styles.checkboxChecked,
                            ]}
                            onPress={() => toggleDraftModule2(item.id)}
                          >
                            {isSelected && (
                              <Text style={styles.checkmark}>✓</Text>
                            )}
                          </TouchableOpacity>
                        </View>
                      </View>
                    );
                  })
                )}

                <Text style={styles.modalSubheading}>
                  From Local Device (Phone)
                </Text>

                <TouchableOpacity
                  style={[
                    styles.localUploadButton,
                    isUploadingLocal && { opacity: 0.6 },
                  ]}
                  onPress={handlePickLocalDeviceMedia}
                  disabled={isUploadingLocal}
                >
                  <Text style={styles.localUploadButtonText}>
                    {isUploadingLocal
                      ? 'Uploading ...'
                      : 'Browse Phone Media / Files'}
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
                style={[
                  styles.primaryButton,
                  isUploadingLocal && { opacity: 0.6 },
                ]}
                onPress={handleConfirmSelection}
                disabled={isUploadingLocal}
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