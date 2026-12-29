"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  User,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getRedirectResult,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  setPersistence,
  signOut
} from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";

const googleRedirectPendingKey = "rooma-google-redirect-pending";

type AuthContextValue = {
  user: User | null;
  authError: string | null;
  ready: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  clearAuthError: () => void;
  logOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);
  const [ready, setReady] = useState(!firebaseConfigured);

  useEffect(() => {
    if (!auth) return;
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setReady(true);
    });
    getRedirectResult(auth)
      .then((result) => {
        if (result?.user) window.location.replace("/dashboard?welcome=1");
        else if (window.sessionStorage.getItem(googleRedirectPendingKey) === "1") {
          setAuthError("Google returned without signing in. Check that Google sign-in is enabled and this Vercel hostname is authorized in Firebase.");
        }
        window.sessionStorage.removeItem(googleRedirectPendingKey);
      })
      .catch((error: unknown) => {
        window.sessionStorage.removeItem(googleRedirectPendingKey);
        if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
          setAuthError(error.code);
        } else if (typeof error === "string") {
          setAuthError(error);
        } else {
          setAuthError(error instanceof Error ? error.message : "Google sign-in failed.");
        }
      });
    return unsubscribe;
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
    authError,
    ready,
    configured: firebaseConfigured,
    signIn: async (email, password) => {
      if (!auth) throw new Error("Firebase login is not configured yet.");
      await setPersistence(auth, browserLocalPersistence);
      const result = await signInWithEmailAndPassword(auth, email, password);
      setUser(result.user);
    },
    signUp: async (email, password) => {
      if (!auth) throw new Error("Firebase signup is not configured yet.");
      await setPersistence(auth, browserLocalPersistence);
      const result = await createUserWithEmailAndPassword(auth, email, password);
      setUser(result.user);
    },
    signInWithGoogle: async () => {
      if (!auth) throw new Error("Firebase login is not configured yet.");
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      setAuthError(null);
      try {
        await setPersistence(auth, browserLocalPersistence);
        const result = await signInWithPopup(auth, provider);
        setUser(result.user);
      } catch (error) {
        const code = error && typeof error === "object" && "code" in error && typeof error.code === "string"
          ? error.code
          : "";
        if (code === "auth/popup-blocked" || code === "auth/cancelled-popup-request") {
          window.sessionStorage.setItem(googleRedirectPendingKey, "1");
          await signInWithRedirect(auth, provider);
          return;
        }
        throw error;
      }
    },
    clearAuthError: () => setAuthError(null),
    logOut: async () => {
      if (auth) await signOut(auth);
    }
  }), [user, authError, ready]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
