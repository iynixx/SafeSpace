import {
  collection,
  doc,
  getDoc,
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

const CASES_COLLECTION = 'cases';
const USERS_COLLECTION = 'users';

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

export async function fetchUserContactById(
  userId: string
): Promise<ReporterContact | null> {
  if (!userId || userId === 'USR-ANONYMOUS') return null;
  try {
    const snap = await getDoc(doc(db, USERS_COLLECTION, userId));
    if (!snap.exists()) return null;
    const data = snap.data();
    return {
      email: data.email || 'Not provided',
      phoneNumber: data.phoneNumber || 'Not provided',
    };
  } catch {
    return null;
  }
}