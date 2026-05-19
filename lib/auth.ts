"use client";

import { useEffect, useState } from "react";
import {
  onAuthStateChanged,
  signInAnonymously,
  type User,
} from "firebase/auth";
import { firebaseAuth, isFirebaseConfigured } from "./firebase";

export function useAnonymousAuth(): { user: User | null; ready: boolean; configured: boolean } {
  const [user, setUser] = useState<User | null>(null);
  const [ready, setReady] = useState(false);
  const configured = isFirebaseConfigured();

  useEffect(() => {
    if (!configured) {
      setReady(true);
      return;
    }
    const auth = firebaseAuth();
    if (!auth) {
      setReady(true);
      return;
    }
    const unsub = onAuthStateChanged(auth, (u) => {
      if (u) {
        setUser(u);
        setReady(true);
      } else {
        signInAnonymously(auth).catch((err) => {
          console.error("[cone-ar] anon sign-in failed:", err);
          setReady(true);
        });
      }
    });
    return () => unsub();
  }, [configured]);

  return { user, ready, configured };
}
