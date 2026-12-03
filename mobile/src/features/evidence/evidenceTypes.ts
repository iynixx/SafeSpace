export type MediaType = 'audio' | 'video';

export type EvidenceLifecycleState =
  | 'IDLE'
  | 'PERMISSION_REQUIRED'
  | 'RECORDING'
  | 'STOPPING'
  | 'DRAFT_SAVED'
  | 'UPLOAD_QUEUED'
  | 'UPLOADING'
  | 'VERIFIED'
  | 'LOCKED'
  | 'RETRYABLE_FAILURE';

export interface EvidenceRecord {
  id: string;
  mediaType: MediaType;
  durationSec: number;
  createdAt: string;
  autoStopped: boolean;
  state: EvidenceLifecycleState;
  locked: boolean;
  fileUri: string;
  fileSizeLabel: string;
  sha256Full: string;
  sha256Preview: string;
  storagePath: string;
  attachedToCaseId?: string;
  adminSynced?: boolean;
  adminSyncNote?: string;
}