import {
  collection,
  doc,
  onSnapshot,
  query,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { CaseStatus, IncidentCase } from '../features/report/types';
import { authService } from './authService';
import { db } from './firebaseConfig';

const CASES_COLLECTION = 'cases';

function getActiveUserId(): string {
  const user = authService.getCurrentUser();
  return user?.userId || user?.email || 'user@usm.my';
}

export async function submitIncidentCaseToFirebase(
  newCase: IncidentCase
): Promise<void> {
  const userId = getActiveUserId();
  await setDoc(doc(db, CASES_COLLECTION, newCase.caseId), {
    ...newCase,
    userId,
  });
}

export function subscribeToStudentCases(
  onUpdate: (cases: IncidentCase[]) => void
) {
  const userId = getActiveUserId();
  const q = query(
    collection(db, CASES_COLLECTION),
    where('userId', '==', userId)
  );

  return onSnapshot(q, (snapshot) => {
    const list = snapshot.docs.map((d) => d.data() as IncidentCase);
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    onUpdate(list);
  });
}

export function subscribeToAllAdminCases(
  onUpdate: (cases: IncidentCase[]) => void
) {
  const q = query(collection(db, CASES_COLLECTION));

  return onSnapshot(q, (snapshot) => {
    const list = snapshot.docs.map((d) => d.data() as IncidentCase);
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    onUpdate(list);
  });
}

export async function updateCaseStatusInFirebase(
  caseId: string,
  newStatus: CaseStatus
): Promise<void> {
  const nowStr = new Date().toISOString().slice(0, 19).replace('T', ' ');
  await updateDoc(doc(db, CASES_COLLECTION, caseId), {
    status: newStatus,
    updatedAt: nowStr,
  });
}