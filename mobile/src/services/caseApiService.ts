import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from './firebaseConfig';
import { authService } from './authService';
import { CaseStatus, IncidentCase } from '../features/report/types';
import { API_BASE_URL } from './apiConfig';

const CASES_COLLECTION = 'cases';

export interface ReporterContact {
  email: string;
  phoneNumber: string;
}

function getLiveTimestamp(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  return `${y}-${m}-${d} ${hh}:${mm}:${ss}`;
}

// Save a new manual or 2-minute auto-locked incident case to Firestore
export async function submitIncidentCaseToFirebase(
  casePayload: Omit<IncidentCase, 'updatedAt'> & {
    updatedAt?: string;
    userId?: string;
  }
): Promise<void> {
  const currentUser = authService.getCurrentUser();
  const now = getLiveTimestamp();

  const docData = {
    ...casePayload,
    userId: casePayload.userId || currentUser?.userId || 'USR-ANONYMOUS',
    updatedAt: casePayload.updatedAt || now,
  };

  await setDoc(doc(db, CASES_COLLECTION, casePayload.caseId), docData);
}

export function subscribeToStudentCases(
  onUpdate: (cases: IncidentCase[]) => void
): () => void {
  const currentUser = authService.getCurrentUser();
  const casesRef = collection(db, CASES_COLLECTION);

  const q = currentUser?.userId
    ? query(casesRef, where('userId', '==', currentUser.userId))
    : query(casesRef, orderBy('createdAt', 'desc'));

  return onSnapshot(
    q,
    (snapshot) => {
      const list: IncidentCase[] = snapshot.docs.map((d) => d.data() as IncidentCase);
      list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
      onUpdate(list);
    },
    (error) => {
      console.warn('Firestore subscribeToStudentCases error:', error);
      onUpdate([]);
    }
  );
}

// Real-time listener for all incident cases on the Administrator dashboard
export function subscribeToAllAdminCases(
  onUpdate: (cases: IncidentCase[]) => void
): () => void {
  const q = query(
    collection(db, CASES_COLLECTION),
    orderBy('createdAt', 'desc')
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const list: IncidentCase[] = snapshot.docs.map((d) => d.data() as IncidentCase);
      onUpdate(list);
    },
    (error) => {
      console.warn('Firestore subscribeToAllAdminCases error:', error);
      onUpdate([]);
    }
  );
}

// Update case tracking status in Firestore
export async function updateCaseStatusInFirebase(
  caseId: string,
  status: CaseStatus,
  adminNote?: string
): Promise<void> {
  const updates: Record<string, any> = {
    status,
    updatedAt: getLiveTimestamp(),
  };
  if (adminNote !== undefined) {
    updates.adminNote = adminNote;
  }
  await updateDoc(doc(db, CASES_COLLECTION, caseId), updates);
}

// Fetch reporter email and phoneNumber via authenticated Spring Boot endpoint
export async function fetchUserContactById(
  userId?: string
): Promise<ReporterContact> {
  if (!userId || userId === 'USR-ANONYMOUS') {
    return { email: 'Not available', phoneNumber: 'Not available' };
  }

  const token = authService.getCurrentUser()?.token;
  if (!token) {
    return { email: 'Not available', phoneNumber: 'Not available' };
  }

  try {
    const response = await fetch(
      `${API_BASE_URL}/auth/users/${encodeURIComponent(userId)}/contact`,
      {
        method: 'GET',
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (response.ok) {
      const data = await response.json();
      return {
        email: data.email?.trim() || 'Not provided',
        phoneNumber: data.phoneNumber?.trim() || 'Not provided',
      };
    }
  } catch (error) {
    console.warn('Failed to fetch user contact:', error);
  }

  return { email: 'Not available', phoneNumber: 'Not available' };
}