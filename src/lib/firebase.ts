import { getApp, getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const firebaseConfig = {
  apiKey: 'AIzaSyDKdyNgrYn-kXkZ1RYlEu8ZQegjG3UDhII',
  authDomain: 'jurisnova-law-review.firebaseapp.com',
  projectId: 'jurisnova-law-review',
  storageBucket: 'jurisnova-law-review.firebasestorage.app',
  messagingSenderId: '441914818701',
  appId: '1:441914818701:web:bf30ba6ef866a15e6a62c4',
};

const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);
export const FIREBASE_PROJECT_ID = firebaseConfig.projectId;
export const FIREBASE_STORAGE_BUCKET = firebaseConfig.storageBucket;

