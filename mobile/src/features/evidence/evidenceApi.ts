import * as FileSystem from 'expo-file-system/legacy';
import { EvidenceRecord } from './evidenceTypes';

const VAULT_DIR = `${FileSystem.documentDirectory}safespace_evidence/`;
const VAULT_INDEX_URI = `${VAULT_DIR}vault_index.json`;

// Uses your team's backend URL if configured, otherwise defaults to local Spring Boot port
const API_BASE_URL =
  process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, '') || 'http://10.0.2.2:8080';

export interface AdminDispatchResult {
  synced: boolean;
  message: string;
}

/**
 * Load persisted Evidence Vault records from app-private storage so My Activity survives restarts.
 */
export async function loadLocalEvidenceVault(): Promise<EvidenceRecord[]> {
  try {
    const dirInfo = await FileSystem.getInfoAsync(VAULT_DIR);
    if (!dirInfo.exists) {
      await FileSystem.makeDirectoryAsync(VAULT_DIR, { intermediates: true });
      return [];
    }

    const indexInfo = await FileSystem.getInfoAsync(VAULT_INDEX_URI);
    if (!indexInfo.exists) return [];

    const rawJson = await FileSystem.readAsStringAsync(VAULT_INDEX_URI);
    const parsed = JSON.parse(rawJson);
    if (!Array.isArray(parsed)) return [];

    // Filter out any entries whose underlying media file was manually removed
    const validRecords: EvidenceRecord[] = [];
    for (const item of parsed as EvidenceRecord[]) {
      const mediaInfo = await FileSystem.getInfoAsync(item.fileUri);
      if (mediaInfo.exists) {
        validRecords.push(item);
      }
    }
    return validRecords;
  } catch {
    return [];
  }
}

/**
 * Save the updated Evidence Vault index to app-private storage.
 */
export async function saveLocalEvidenceVault(records: EvidenceRecord[]): Promise<void> {
  await FileSystem.makeDirectoryAsync(VAULT_DIR, { intermediates: true });
  await FileSystem.writeAsStringAsync(VAULT_INDEX_URI, JSON.stringify(records, null, 2));
}

/**
 * Automatically send 15-minute auto-locked evidence to the backend database for Admin Dashboard review.
 */
export async function dispatchAutoLockedEvidenceToDatabase(
  record: EvidenceRecord
): Promise<AdminDispatchResult> {
  const endpoint = `${API_BASE_URL}/api/v1/evidence/auto-lock`;

  try {
    const uploadResponse = await FileSystem.uploadAsync(endpoint, record.fileUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      parameters: {
        evidenceId: record.id,
        mediaType: record.mediaType,
        durationSec: String(record.durationSec),
        createdAt: record.createdAt,
        sha256: record.sha256Full,
        locked: 'true',
        autoStopped: 'true',
        adminReviewStatus: 'PENDING_REVIEW',
      },
    });

    if (uploadResponse.status >= 200 && uploadResponse.status < 300) {
      return {
        synced: true,
        message: 'Sent to database & queued for Admin Dashboard review.',
      };
    }

    return {
      synced: false,
      message: `Backend returned HTTP ${uploadResponse.status}; locked locally for retry.`,
    };
  } catch {
    return {
      synced: false,
      message: 'Backend unreachable right now; locked locally and queued for Admin Dashboard sync.',
    };
  }
}