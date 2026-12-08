export type MediaType = 'audio' | 'video';

export type EvidenceLifecycleState =
  | 'IDLE'
  | 'PERMISSION_REQUIRED'
  | 'RECORDING'
  | 'STOPPING'
  | 'UPLOADING'
  | 'DRAFT_SAVED'
  | 'LOCKED'
  | 'RETRYABLE_FAILURE';

export interface EvidenceRecord {
  id: string;
  userId?: string;
  mediaType: MediaType;
  durationSec: number;
  createdAt: string;
  autoStopped: boolean;
  state: 'DRAFT_SAVED' | 'LOCKED';
  locked: boolean;
  fileUri: string;
  fileSizeLabel: string;
  sha256Full: string;
  storagePath: string;
  storageUrl?: string;
  cloudinaryDeleteToken?: string;
  locationText?: string;
  linkedCaseId?: string;
  sosIncidentId?: string;
  captureSource?: 'MANUAL' | 'SOS_AUTO';
}