"use client";

import { createContext, useContext, useEffect, useMemo, useState } from "react";
import {
  GoogleAuthProvider,
  User,
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut
} from "firebase/auth";
import { auth, firebaseConfigured } from "@/lib/firebase";

type AuthContextValue = {
  user: User | null;
  ready: boolean;
  configured: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  logOut: () => Promise<void>;
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(!firebaseConfigured);

  useEffect(() => {
    if (!auth) return;
    return onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setReady(true);
    });
  }, []);

  const value = useMemo<AuthContextValue>(() => ({
    user,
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
      await signInWithPopup(auth, provider);
    },
    logOut: async () => {
      if (auth) await signOut(auth);
    }
  }), [user, ready]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth must be used inside AuthProvider.");
  return context;
}
