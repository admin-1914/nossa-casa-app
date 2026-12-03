import { Capacitor } from '@capacitor/core';
import { initializeApp } from 'firebase/app';
import {
  getAuth,
  indexedDBLocalPersistence,
  initializeAuth,
} from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDXN8rNMgYLN2tWOeMCmK5gkwOA-spY74c',
  authDomain: 'nossa-casa-1914.firebaseapp.com',
  projectId: 'nossa-casa-1914',
  storageBucket: 'nossa-casa-1914.firebasestorage.app',
  messagingSenderId: '505246075384',
  appId: '1:505246075384:android:5ba50a078209779a5cee0d',
};

export const firebaseApp = initializeApp(firebaseConfig);

function createAuth() {
  if (Capacitor.isNativePlatform()) {
    try {
      return initializeAuth(firebaseApp, {
        persistence: indexedDBLocalPersistence,
      });
    } catch (error) {
      // Reutiliza a instância caso o módulo seja carregado novamente no mesmo runtime.
      if (error instanceof Error && error.message.toLowerCase().includes('already')) {
        return getAuth(firebaseApp);
      }
      throw error;
    }
  }
  return getAuth(firebaseApp);
}

export const auth = createAuth();
export const db = getFirestore(firebaseApp);
