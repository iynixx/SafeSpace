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

export const MODULE2_DRAFTS: EvidenceItem[] = [
  {
    id: 'evi_draft_001',
    label: 'Audio Recording — Library Corridor',
    source: 'My Activity',
    type: 'Audio (M4A)',
    durationOrSize: '02:14',
    capturedAt: '2026-11-16 14:20',
  },
  {
    id: 'evi_draft_002',
    label: 'Video Clip — Hostel Stairwell',
    source: 'My Activity',
    type: 'Video (MP4)',
    durationOrSize: '00:48',
    capturedAt: '2026-11-16 18:05',
  },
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
  adminNote?: string;
}

export const MOCK_STUDENT_CASES: IncidentCase[] = [
  {
    caseId: 'SS-2026-8F92A1',
    category: 'Cyberbullying',
    occurredAt: '2026-11-15 21:15:00',
    locationText: 'Desasiswa Tekun Hostel Block',
    description:
      'Repeated harassing messages and edited photos shared inside the course group chat.',
    status: 'Under Review',
    createdAt: '2026-11-15 21:22:10',
    updatedAt: '2026-11-16 10:05:00',
    attachments: [
      {
        id: 'evi_draft_001',
        label: 'Audio Recording — Library Corridor',
        source: 'My Activity',
        type: 'Audio (M4A)',
        durationOrSize: '02:14',
        capturedAt: '2026-11-15 21:10',
      },
    ],
    adminNote: 'Assigned to Student Affairs investigator; SHA-256 digest verified.',
  },
  {
    caseId: 'SS-2026-3C41E9',
    category: 'Verbal Harassment',
    occurredAt: '2026-11-17 14:30:00',
    locationText: 'School of Computer Sciences Foyer, USM',
    description:
      'Threatening remarks made outside lecture hall DK G31 after tutorial session.',
    status: 'Submitted',
    createdAt: '2026-11-17 14:35:42',
    updatedAt: '2026-11-17 14:35:42',
    attachments: [],
  },
  {
    caseId: 'SS-2026-1A77B0',
    category: 'Property Tampering',
    occurredAt: '2026-10-28 16:10:00',
    locationText: 'Hamzah Sendut Library Locker Area',
    description: 'Locker padlock deliberately damaged and personal notes scattered.',
    status: 'Closed',
    createdAt: '2026-10-28 16:40:00',
    updatedAt: '2026-11-04 15:20:00',
    attachments: [],
    adminNote: 'CCTV review completed and case resolved with campus security.',
  },
];