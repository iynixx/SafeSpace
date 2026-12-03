
import * as FileSystem from 'expo-file-system/legacy';
import { EvidenceRecord } from './evidenceTypes';

const VAULT_DIR = `${FileSystem.documentDirectory}safespace_evidence/`;
const VAULT_INDEX_URI = `${VAULT_DIR}vault_index.json`;

// Cloudinary configuration for prototype testing.
// Do not use public uploads for real sensitive evidence.
const CLOUDINARY_CLOUD_NAME = 'bk4yld2i';
const CLOUDINARY_UPLOAD_PRESET = 'safespace_unsigned';

export interface AdminDispatchResult {
  synced: boolean;
  message: string;
}

function getCloudinaryUploadUrl(): string {
  return `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;
}

function toBrowserPlayableVideoUrl(
  secureUrl: string,
  mediaType: 'audio' | 'video'
): string {
  if (
    mediaType === 'video' &&
    secureUrl.includes('/video/upload/') &&
    !secureUrl.includes('/ac_aac')
  ) {
    return secureUrl.replace(
      '/video/upload/',
      '/video/upload/vc_h264,ac_aac/'
    );
  }

  return secureUrl;
}

/**
 * Load evidence records from app-private local storage.
 */
export async function loadLocalEvidenceVault(): Promise<EvidenceRecord[]> {
  try {
    const dirInfo = await FileSystem.getInfoAsync(VAULT_DIR);

    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(VAULT_DIR, {
        intermediates: true,
      });
      return [];
    }

    const indexInfo = await FileSystem.getInfoAsync(VAULT_INDEX_URI);

    if (!indexInfo.exists) {
      return [];
    }

    const rawJson = await FileSystem.readAsStringAsync(VAULT_INDEX_URI);
    const parsed: unknown = JSON.parse(rawJson);

    if (!Array.isArray(parsed)) {
      return [];
    }

    const validRecords: EvidenceRecord[] = [];

    for (const item of parsed as EvidenceRecord[]) {
      if (!item?.fileUri) continue;

      const mediaInfo = await FileSystem.getInfoAsync(item.fileUri);

      if (mediaInfo.exists) {
        validRecords.push(item);
      }
    }

    return validRecords.sort((a, b) =>
      b.createdAt.localeCompare(a.createdAt)
    );
  } catch (error) {
    console.warn('Unable to load local evidence vault:', error);
    return [];
  }
}

/**
 * Save evidence records to app-private local storage.
 */
export async function saveLocalEvidenceVault(
  records: EvidenceRecord[]
): Promise<void> {
  await FileSystem.makeDirectoryAsync(VAULT_DIR, {
    intermediates: true,
  });

  await FileSystem.writeAsStringAsync(
    VAULT_INDEX_URI,
    JSON.stringify(records, null, 2)
  );
}

/**
 * Upload evidence media to Cloudinary.
 *
 * This uploads the media file only.
 * It does NOT save metadata to Firestore or submit an incident case.
 */
export async function saveEvidenceToCloud(
  record: EvidenceRecord
): Promise<EvidenceRecord> {
  const extension = record.mediaType === 'audio' ? 'm4a' : 'mp4';
  const fileName = `${record.id}.${extension}`;

  const uploadResult = await FileSystem.uploadAsync(
    getCloudinaryUploadUrl(),
    record.fileUri,
    {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType:
        record.mediaType === 'video' ? 'video/mp4' : 'audio/m4a',
      parameters: {
        upload_preset: CLOUDINARY_UPLOAD_PRESET,
        folder: 'safespace_evidence',
        public_id: record.id,
      },
    }
  );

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

  const playableUrl = toBrowserPlayableVideoUrl(
    data.secure_url,
    record.mediaType
  );

  return {
    ...record,
    storageUrl: playableUrl,
    ...(data.public_id
      ? { cloudinaryPublicId: data.public_id }
      : {}),
    ...(data.delete_token
      ? { cloudinaryDeleteToken: data.delete_token }
      : {}),
    storagePath: `cloudinary/${CLOUDINARY_CLOUD_NAME}/safespace_evidence/${fileName}`,
    adminSynced: false,
    adminSyncNote: record.autoStopped
      ? 'Recording locked locally. Admin backend integration is not yet implemented.'
      : 'Media uploaded. Evidence metadata remains in local storage.',
  };
}

/**
 * Compatibility function for existing screens.
 *
 * Until an authenticated evidence API is implemented,
 * this returns locally stored records.
 */
export async function loadUserEvidenceFromCloud(): Promise<EvidenceRecord[]> {
  return loadLocalEvidenceVault();
}

/**
 * Compatibility function for existing screens.
 *
 * Deletes Cloudinary media when a valid temporary delete token exists.
 * Local file and vault-index deletion must still be handled by the caller.
 */
export async function deleteEvidenceFromCloud(
  record: EvidenceRecord
): Promise<void> {
  if (record.locked) {
    throw new Error('Locked evidence cannot be deleted.');
  }

  if (!record.cloudinaryDeleteToken) {
    return;
  }

  const formData = new FormData();
  formData.append('token', record.cloudinaryDeleteToken);

  const response = await fetch(
    `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/delete_by_token`,
    {
      method: 'POST',
      body: formData,
    }
  );

  if (!response.ok) {
    throw new Error(
      `Cloudinary deletion failed (HTTP ${response.status}).`
    );
  }
}

/**
 * Placeholder until the authenticated Spring Boot evidence endpoint exists.
 * Never reports a successful dispatch when no endpoint is available.
 */
export async function dispatchAutoLockedEvidenceToDatabase(
  _record: EvidenceRecord
): Promise<AdminDispatchResult> {
  return {
    synced: false,
    message:
      'Evidence is locked and saved locally. Admin Dashboard backend integration is pending.',
  };
}
