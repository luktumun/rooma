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
  signInWithRedirect,
  setPersistence,
  signOut
} from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";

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
        if (result?.user) window.location.replace("/dashboard");
      })
      .catch((error: unknown) => {
        if (error && typeof error === "object" && "code" in error && typeof error.code === "string") {
          setAuthError(error.code);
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
      await signInWithEmailAndPassword(auth, email, password);
    },
    signUp: async (email, password) => {
      if (!auth) throw new Error("Firebase signup is not configured yet.");
      await createUserWithEmailAndPassword(auth, email, password);
    },
    signInWithGoogle: async () => {
      if (!auth) throw new Error("Firebase login is not configured yet.");
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({ prompt: "select_account" });
      setAuthError(null);
      await setPersistence(auth, browserLocalPersistence);
      await signInWithRedirect(auth, provider);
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
