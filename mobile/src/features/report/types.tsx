export interface EvidenceItem {
  id: string;
  label: string;
  source: 'My Activity' | 'Local Device';
  type: string;
  durationOrSize: string;
  capturedAt: string;
  uri?: string;
  sha256?: string;
}

export interface SubmittedReceipt {
  caseId: string;
  category: string;
  occurredAt: string;
  locationText: string;
  description: string;
  status: 'Submitted';
  createdAt: string;
  attachments: EvidenceItem[];
}

export const INCIDENT_CATEGORIES = [
  'Verbal Harassment',
  'Cyberbullying',
  'Physical Intimidation',
  'Stalking / Following',
  'Property Tampering',
  'Other',
];

export type CaseStatus = 'Submitted' | 'Under Review' | 'Closed';

export interface IncidentCase {
  caseId: string;
  category: string;
  occurredAt: string;
  locationText: string;
  description: string;
  status: CaseStatus;
  createdAt: string;
  updatedAt: string;
  attachments: EvidenceItem[];
}