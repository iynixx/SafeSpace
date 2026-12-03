import { getApp, getApps, initializeApp } from 'firebase/app';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyAih04htlsLy4yKfTHs7Y09ClM_8D2M41M',
  authDomain: 'safespace-23589.firebaseapp.com',
  projectId: 'safespace-23589',
  storageBucket: 'safespace-23589.firebasestorage.app',
  messagingSenderId: '942984196516',
  appId: '1:942984196516:web:c4e093d6106b6314a2d131',
};

const app = getApps().length === 0 ? initializeApp(firebaseConfig) : getApp();

export const db = getFirestore(app);