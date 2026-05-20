import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithCredential, signInAnonymously, signOut } from 'firebase/auth';
import { initializeFirestore } from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { Capacitor } from '@capacitor/core';
import { GoogleAuth } from '@codetrix-studio/capacitor-google-auth';

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = initializeFirestore(app, {
  experimentalForceLongPolling: true,
}, firebaseConfig.firestoreDatabaseId);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

// Initialize GoogleAuth if running on Capacitor
if (Capacitor.isNativePlatform()) {
  GoogleAuth.initialize({
    clientId: 'YOUR_WEB_CLIENT_ID_FROM_FIREBASE', // ⚠️ استبدل هذا بـ Web Client ID من إعدادات جوجل في فايربيز ⚠️
    scopes: ['profile', 'email'],
    grantOfflineAccess: true,
  });
}

export const signInWithGoogle = async () => {
  if (Capacitor.isNativePlatform()) {
    try {
      const googleUser = await GoogleAuth.signIn();
      const credential = GoogleAuthProvider.credential(googleUser.authentication.idToken);
      return await signInWithCredential(auth, credential);
    } catch (error) {
      console.error("Capacitor Google Auth Error:", error);
      throw error;
    }
  } else {
    // Fallback to web popup
    return await signInWithPopup(auth, googleProvider);
  }
};

export const logout = () => signOut(auth);
