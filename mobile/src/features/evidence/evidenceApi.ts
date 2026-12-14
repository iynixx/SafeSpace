import * as FileSystem from 'expo-file-system/legacy';
import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import { Platform } from 'react-native';
import { db } from '../../services/firebaseConfig';
import { authService } from '../../services/authService';
import { submitIncidentCaseToFirebase } from '../../services/caseApiService';
import { EvidenceRecord } from './evidenceTypes';

const EVIDENCE_COLLECTION = 'evidence_activities';
const CLOUDINARY_CLOUD_NAME = 'bk4yld2i';
const CLOUDINARY_UPLOAD_PRESET = 'safespace_unsigned';

function formatDuration(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

// Upload audio/video file to Cloudinary and return HTTPS URL + delete token
async function uploadEvidenceToCloudinary(record: EvidenceRecord): Promise<{
  secureUrl: string;
  deleteToken?: string;
}> {
  if (
    record.storageUrl &&
    (record.storageUrl.startsWith('http://') ||
      record.storageUrl.startsWith('https://'))
  ) {
    return { secureUrl: record.storageUrl };
  }

  const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/auto/upload`;
  const mimeType = record.mediaType === 'video' ? 'video/mp4' : 'audio/m4a';
  const ext = record.mediaType === 'video' ? 'mp4' : 'm4a';

  let data: any = {};

  if (Platform.OS === 'web') {
    const response = await fetch(record.fileUri);
    const blob = await response.blob();
    const formData = new FormData();
    formData.append('file', blob, `${record.id}.${ext}`);
    formData.append('upload_preset', CLOUDINARY_UPLOAD_PRESET);
    formData.append('folder', 'safespace_evidence');

    const res = await fetch(uploadUrl, { method: 'POST', body: formData });
    data = await res.json();
    if (!res.ok || !data.secure_url) {
      throw new Error(data.error?.message || `Cloudinary error (${res.status})`);
    }
  } else {
    const uploadResult = await FileSystem.uploadAsync(uploadUrl, record.fileUri, {
      httpMethod: 'POST',
      uploadType: FileSystem.FileSystemUploadType.MULTIPART,
      fieldName: 'file',
      mimeType,
      parameters: {
        upload_preset: CLOUDINARY_UPLOAD_PRESET,
        folder: 'safespace_evidence',
      },
    });

    data = JSON.parse(uploadResult.body || '{}');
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
  }

  let finalUrl: string = data.secure_url;
  if (
    record.mediaType === 'video' &&
    finalUrl.includes('/video/upload/') &&
    !finalUrl.includes('/vc_h264')
  ) {
    finalUrl = finalUrl.replace(
      '/video/upload/',
      '/video/upload/vc_h264,ac_aac/'
    );
  }

  return {
    secureUrl: finalUrl,
    deleteToken: data.delete_token,
  };
}

// Save evidence to Firestore and auto-create an Admin case if auto-locked at 2 minutes
export async function saveEvidenceToCloud(
  record: EvidenceRecord
): Promise<EvidenceRecord> {
  const currentUser = authService.getCurrentUser();
  const userId = currentUser?.userId || 'USR-ANONYMOUS';

  const cloud = await uploadEvidenceToCloudinary(record);

  let linkedCaseId = record.linkedCaseId;
  if (record.autoStopped && !linkedCaseId) {
    const suffix = record.id.replace(/^evi_/, '') || Date.now().toString().slice(-6);
    linkedCaseId = `SS-2026-${suffix}`;
  }

  const enrichedRecord: EvidenceRecord = {
    ...record,
    userId,
    storageUrl: cloud.secureUrl,
    ...(cloud.deleteToken ? { cloudinaryDeleteToken: cloud.deleteToken } : {}),
    ...(linkedCaseId ? { linkedCaseId } : {}),
  };

  await setDoc(
    doc(db, EVIDENCE_COLLECTION, enrichedRecord.id),
    enrichedRecord
  );

  // Auto-create case in Firestore `cases` using the same schema as manual cases
  if (record.autoStopped && linkedCaseId) {
    const mediaLabel =
      record.mediaType === 'video' ? 'Video Recording' : 'Audio Recording';

    await submitIncidentCaseToFirebase({
      caseId: linkedCaseId,
      category: 'Emergency Auto-Locked Evidence',
      occurredAt: record.createdAt,
      locationText: record.locationText || 'GPS Location Unavailable',
      description: `Automatic 2-minute emergency ${record.mediaType} capture (${record.id}) locked read-only with SHA-256 integrity hash.`,
      status: 'Submitted',
      createdAt: record.createdAt,
      updatedAt: record.createdAt,
      userId,
      attachments: [
        {
          id: record.id,
          label: `${mediaLabel} (${record.id})`,
          source: 'My Activity',
          type: record.mediaType === 'video' ? 'video/mp4' : 'audio/m4a',
          durationOrSize: `${formatDuration(record.durationSec)} • ${record.fileSizeLabel}`,
          capturedAt: record.createdAt,
          uri: cloud.secureUrl,
          sha256: record.sha256Full,
        },
      ],
    });
  }

  return enrichedRecord;
}

export async function loadUserEvidenceFromCloud(): Promise<EvidenceRecord[]> {
  const currentUser = authService.getCurrentUser();
  if (!currentUser?.userId) {
    return [];
  }

  const q = query(
    collection(db, EVIDENCE_COLLECTION),
    where('userId', '==', currentUser.userId)
  );

  const snapshot = await getDocs(q);
  const records = snapshot.docs.map((d) => d.data() as EvidenceRecord);
  records.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
  return records;
}

// Delete unlocked draft from Cloudinary (via delete token) and Firestore
export async function deleteEvidenceFromCloud(
  record: EvidenceRecord
): Promise<void> {
  if (record.locked) {
    throw new Error('Locked 2-minute evidence cannot be deleted.');
  }

  if (record.cloudinaryDeleteToken) {
    try {
      const formData = new FormData();
      formData.append('token', record.cloudinaryDeleteToken);
      await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/delete_by_token`,
        { method: 'POST', body: formData }
      );
    } catch {
      // Ignore expired Cloudinary delete token
    }
  }

  await deleteDoc(doc(db, EVIDENCE_COLLECTION, record.id));
}