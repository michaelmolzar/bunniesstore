import { initializeApp } from 'firebase/app';
import { getAuth, GoogleAuthProvider } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string;
    email?: string | null;
    emailVerified?: boolean;
    isAnonymous?: boolean;
    tenantId?: string | null;
    providerInfo: {
      providerId: string;
      displayName: string | null;
      email: string | null;
      photoUrl: string | null;
    }[];
  }
}

export function getUserFriendlyErrorMessage(error: any): string {
  if (!error) return "Ein unbekannter Fehler ist aufgetreten.";
  
  const errorMessage = error instanceof Error ? error.message : String(error);
  
  if (errorMessage.includes("Missing or insufficient permissions") || errorMessage.includes("permission-denied")) {
    return "Du hast keine Berechtigung für diese Aktion.";
  }
  if (errorMessage.includes("not-found")) {
    return "Das angeforderte Element wurde nicht gefunden.";
  }
  if (errorMessage.includes("already-exists")) {
    return "Dieses Element existiert bereits.";
  }
  if (errorMessage.includes("unauthenticated")) {
    return "Bitte melde dich an, um diese Aktion durchzuführen.";
  }
  if (errorMessage.includes("network-request-failed") || errorMessage.includes("offline")) {
    return "Keine Internetverbindung. Bitte überprüfe deine Verbindung.";
  }
  if (errorMessage.includes("quota-exceeded")) {
    return "Das System ist derzeit überlastet. Bitte versuche es später erneut.";
  }
  
  return "Ein Fehler ist aufgetreten. Bitte versuche es erneut.";
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo: auth.currentUser?.providerData.map(provider => ({
        providerId: provider.providerId,
        displayName: provider.displayName,
        email: provider.email,
        photoUrl: provider.photoURL
      })) || []
    },
    operationType,
    path
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}
