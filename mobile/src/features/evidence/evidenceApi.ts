import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  setDoc,
  where,
} from 'firebase/firestore';
import * as FileSystem from 'expo-file-system/legacy';
import { authService } from '../../services/authService';
import { db } from '../../services/firebaseConfig';
import { EvidenceRecord } from './evidenceTypes';

const CLOUDINARY_CLOUD_NAME = 'bk4yld2i';
const CLOUDINARY_UPLOAD_PRESET = 'safespace_unsigned';

const EVIDENCE_COLLECTION = 'evidence_activities';
const CASES_COLLECTION = 'cases';

function getActiveUserId(): string {
  const user = authService.getCurrentUser();
  return user?.userId || user?.email || 'user@usm.my';
}

// Ensure Cloudinary video URLs transcode audio to browser-compatible AAC-LC
function toBrowserPlayableVideoUrl(secureUrl: string, mediaType: 'audio' | 'video'): string {
  if (mediaType === 'video' && secureUrl.includes('/video/upload/') && !secureUrl.includes('/ac_aac')) {
    return secureUrl.replace('/video/upload/', '/video/upload/vc_h264,ac_aac/');
  }
  return secureUrl;
}

// Upload audio (.m4a) or video (.mp4) to Cloudinary using native multipart upload
async function uploadMediaToCloudinary(
  fileUri: string,
  mediaType: 'audio' | 'video',
  fileName: string
): Promise<{ secureUrl: string; publicId?: string; deleteToken?: string }> {
  const uploadUrl = `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/video/upload`;

  const uploadResult = await FileSystem.uploadAsync(uploadUrl, fileUri, {
    httpMethod: 'POST',
    uploadType: FileSystem.FileSystemUploadType.MULTIPART,
    fieldName: 'file',
    mimeType: mediaType === 'video' ? 'video/mp4' : 'audio/m4a',
    parameters: {
      upload_preset: CLOUDINARY_UPLOAD_PRESET,
      folder: 'safespace_evidence',
      public_id: fileName.replace(/\.[^/.]+$/, ''),
    },
  });

  const data = JSON.parse(uploadResult.body || '{}');
  if (uploadResult.status < 200 || uploadResult.status >= 300 || !data.secure_url) {
    throw new Error(data.error?.message || `Cloudinary upload failed (HTTP ${uploadResult.status})`);
  }

  return {
    secureUrl: data.secure_url as string,
    publicId: data.public_id as string | undefined,
    deleteToken: data.delete_token as string | undefined,
  };
}

// 1. Save recording to Cloudinary + Firestore `evidence_activities`,
//    and automatically create a Case in `cases` if 2-minute auto-stop occurred.
export async function saveEvidenceToCloud(
  record: EvidenceRecord
): Promise<EvidenceRecord> {
  const userId = getActiveUserId();
  const ext = record.mediaType === 'audio' ? 'm4a' : 'mp4';
  const fileName = `${record.id}.${ext}`;

  const uploadResult = await uploadMediaToCloudinary(
    record.fileUri,
    record.mediaType,
    fileName
  );

  const playableUrl = toBrowserPlayableVideoUrl(uploadResult.secureUrl, record.mediaType);

  const enrichedRecord: EvidenceRecord = {
    ...record,
    userId,
    storageUrl: playableUrl,
    ...(uploadResult.publicId ? { cloudinaryPublicId: uploadResult.publicId } : {}),
    ...(uploadResult.deleteToken ? { cloudinaryDeleteToken: uploadResult.deleteToken } : {}),
    storagePath: `cloudinary/${CLOUDINARY_CLOUD_NAME}/safespace_evidence/${fileName}`,
    adminSynced: record.autoStopped,
    adminSyncNote: record.autoStopped
      ? 'Auto-locked at 2m and escalated to Admin Cases.'
      : 'Saved to My Activity database.',
  };

  // Situation A: 2-minute auto-stop -> create a Case in `cases` & link to Admin Dashboard
  if (record.autoStopped) {
    const generatedCaseId = `SS-2026-${record.id.replace('evi_', '').toUpperCase()}`;
    enrichedRecord.linkedCaseId = generatedCaseId;

    await setDoc(doc(db, CASES_COLLECTION, generatedCaseId), {
      caseId: generatedCaseId,
      userId,
      category: 'Auto-Escalated Emergency Recording (2m)',
      occurredAt: record.createdAt,
      locationText: record.locationText || 'GPS Location Unavailable',
      description: `Automatic 2-minute ${record.mediaType.toUpperCase()} recording reached the 02:00 limit and was locked read-only with SHA-256 verification.`,
      status: 'Submitted',
      createdAt: record.createdAt,
      updatedAt: record.createdAt,
      autoEscalated: true,
      attachments: [
        {
          id: enrichedRecord.id,
          label: `${record.mediaType === 'video' ? 'Video' : 'Audio'} Recording (${enrichedRecord.id})`,
          source: 'My Activity',
          type: record.mediaType === 'video' ? 'video/mp4' : 'audio/m4a',
          durationOrSize: `02:00 • ${enrichedRecord.fileSizeLabel}`,
          capturedAt: enrichedRecord.createdAt,
          uri: playableUrl,
          sha256: enrichedRecord.sha256Full,
        },
      ],
    });
  }

  // Save to user's My Activity collection in Firestore
  await setDoc(doc(db, EVIDENCE_COLLECTION, enrichedRecord.id), enrichedRecord);
  return enrichedRecord;
}

// 2. Fetch only the currently logged-in user's recordings for My Activity
export async function loadUserEvidenceFromCloud(): Promise<EvidenceRecord[]> {
  const userId = getActiveUserId();
  const q = query(
    collection(db, EVIDENCE_COLLECTION),
    where('userId', '==', userId)
  );

  const snapshot = await getDocs(q);
  const records = snapshot.docs.map((docSnap) => docSnap.data() as EvidenceRecord);
  return records.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

// Alias so EvidencePickerModal in Incident Reporting automatically loads from Firestore
export const loadLocalEvidenceVault = loadUserEvidenceFromCloud;

// 3. Delete an unlocked recording (< 2m) from Cloudinary (within 10-min window) & Firestore
export async function deleteEvidenceFromCloud(
  record: EvidenceRecord
): Promise<void> {
  if (record.locked) {
    throw new Error('Locked 2-minute recordings cannot be deleted.');
  }

  // Attempt to delete media file from Cloudinary using the 10-minute delete_token
  if (record.cloudinaryDeleteToken) {
    try {
      const formData = new FormData();
      formData.append('token', record.cloudinaryDeleteToken);

      await fetch(
        `https://api.cloudinary.com/v1_1/${CLOUDINARY_CLOUD_NAME}/delete_by_token`,
        {
          method: 'POST',
          body: formData,
        }
      );
    } catch {
      // Ignore if token expired (> 10 minutes) and proceed to remove from Firestore
    }
  }

  await deleteDoc(doc(db, EVIDENCE_COLLECTION, record.id));
}