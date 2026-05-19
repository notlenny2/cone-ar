"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  doc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from "firebase/firestore";
import { firebaseDb, isFirebaseConfigured } from "./firebase";
import { useAnonymousAuth } from "./auth";
import { bucketFor, bucketsAround, roundCoord } from "./triangulation";
import type { Report, Store } from "./types";

class RateLimitError extends Error {
  constructor() {
    super("Slow down — you can only report a few times a minute.");
    this.name = "RateLimitError";
  }
}

async function checkThrottle(uid: string): Promise<void> {
  try {
    const res = await fetch("/api/throttle", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ uid }),
    });
    if (res.status === 429) throw new RateLimitError();
    // Any other non-OK we fail open (server-side issue, not the user's fault).
  } catch (err) {
    if (err instanceof RateLimitError) throw err;
    console.warn("[cone-ar] throttle check failed (failing open):", err);
  }
}

const KEY = "cone-ar:reports:v1";
const TTL_MS = 15 * 60 * 1000;

// ====== Local cache (used as fallback when Firebase isn't configured) ======
function readLocal(): Report[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as Report[];
    const now = Date.now();
    return parsed.filter((r) => r.expiresAt > now);
  } catch {
    return [];
  }
}

function writeLocal(reports: Report[]) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(KEY, JSON.stringify(reports));
}

// ====== Hook ======
export function useReports(center: [number, number] | null = null) {
  const [reports, setReports] = useState<Report[]>([]);
  const { user, configured } = useAnonymousAuth();
  const db = configured ? firebaseDb() : null;

  // Live subscription to Firestore reports (when configured)
  useEffect(() => {
    if (!db) {
      setReports(readLocal());
      const interval = setInterval(() => {
        setReports((prev) => {
          const now = Date.now();
          const active = prev.filter((r) => r.expiresAt > now);
          if (active.length !== prev.length) writeLocal(active);
          return active;
        });
      }, 5000);
      return () => clearInterval(interval);
    }
    // Global read intentionally — early launch wants to see everyone using
    // the app, not just neighbors. Swap back to bucketsAround(center[0], center[1])
    // + a where("bucket","in",...) clause if Spark reads start hitting the cap.
    const q = query(
      collection(db, "reports"),
      where("expiresAt", ">", Timestamp.fromMillis(Date.now())),
    );
    const unsub = onSnapshot(
      q,
      (snap) => {
        const now = Date.now();
        // Dedupe by (userId, type) keeping only the newest doc per user+type.
        // Cleans up leftover history from before we switched to setDoc-by-id.
        const latest = new Map<string, Report>();
        snap.forEach((d) => {
          const data = d.data() as {
            type: "hear" | "near";
            lat: number;
            lng: number;
            loudness: number;
            userId?: string;
            demoId?: string;
            createdAt: Timestamp | null;
            expiresAt: Timestamp;
          };
          const createdAt = data.createdAt?.toMillis() ?? Date.now();
          const r: Report = {
            id: d.id,
            type: data.type,
            lat: data.lat,
            lng: data.lng,
            loudness: data.loudness,
            createdAt,
            expiresAt: data.expiresAt.toMillis(),
          };
          // Demo seeds get a demoId so they don't all collapse into one entry.
          const key = `${data.userId ?? d.id}-${data.type}-${data.demoId ?? ""}`;
          const prev = latest.get(key);
          if (!prev || r.createdAt > prev.createdAt) latest.set(key, r);
        });
        // Filter out expired (Firestore's where-clause snapshot is fixed at subscribe time).
        setReports(Array.from(latest.values()).filter((r) => r.expiresAt > now));
      },
      (err) => console.error("[cone-ar] reports snapshot error:", err),
    );
    // Heartbeat: re-prune the local list every 10s so expired pings disappear in real time
    // even when no new Firestore snapshot arrives.
    const heartbeat = setInterval(() => {
      setReports((prev) => {
        const now = Date.now();
        const filtered = prev.filter((r) => r.expiresAt > now);
        return filtered.length === prev.length ? prev : filtered;
      });
    }, 10_000);
    return () => {
      unsub();
      clearInterval(heartbeat);
    };
  }, [db]);

  async function addReport(input: Omit<Report, "id" | "createdAt" | "expiresAt">) {
    const now = Date.now();
    // Privacy: snap coords to a ~55m grid so an exact driveway is never stored.
    const safe = {
      ...input,
      lat: roundCoord(input.lat),
      lng: roundCoord(input.lng),
    };
    if (db && user) {
      await checkThrottle(user.uid);
      // One report per (user, type) — re-tapping replaces the previous one.
      const docId = `${user.uid}-${safe.type}`;
      await setDoc(doc(db, "reports", docId), {
        ...safe,
        userId: user.uid,
        bucket: bucketFor(safe.lat, safe.lng),
        createdAt: serverTimestamp(),
        expiresAt: Timestamp.fromMillis(now + TTL_MS),
      });
      return;
    }
    // Local fallback — also dedupe by type so behavior matches Firestore mode.
    const r: Report = {
      ...safe,
      id: `local-self-${safe.type}`,
      createdAt: now,
      expiresAt: now + TTL_MS,
    };
    setReports((prev) => {
      const filtered = prev.filter((p) => p.id !== r.id);
      const next = [...filtered, r];
      writeLocal(next);
      return next;
    });
  }

  function seedDemo(lat: number, lng: number) {
    const now = Date.now();
    const id = () => `d-${now}-${Math.random().toString(36).slice(2, 8)}`;
    const jitter = () => (Math.random() - 0.5) * 0.002;
    const demo: Report[] = [
      { id: id(), type: "hear", lat: lat + 0.0035 + jitter(), lng: lng + 0.0028 + jitter(), loudness: 3, createdAt: now - 60_000, expiresAt: now + TTL_MS },
      { id: id(), type: "hear", lat: lat + 0.0018 + jitter(), lng: lng + 0.0049 + jitter(), loudness: 4, createdAt: now - 30_000, expiresAt: now + TTL_MS },
      { id: id(), type: "hear", lat: lat + 0.0042 + jitter(), lng: lng + 0.0055 + jitter(), loudness: 2, createdAt: now - 90_000, expiresAt: now + TTL_MS },
    ];
    if (db && user) {
      // Use fixed doc IDs per slot so re-tapping DEMO replaces (not duplicates) the 3 demos.
      demo.forEach((r, idx) => {
        const slot = idx + 1;
        const docId = `${user.uid}-demo-${slot}`;
        setDoc(doc(db, "reports", docId), {
          type: r.type,
          lat: r.lat,
          lng: r.lng,
          loudness: r.loudness,
          userId: user.uid,
          demoId: `demo-${slot}`,
          bucket: bucketFor(r.lat, r.lng),
          createdAt: serverTimestamp(),
          expiresAt: Timestamp.fromMillis(r.expiresAt),
        }).catch((e) => console.error("[cone-ar] demo seed failed:", e));
      });
      return;
    }
    setReports((prev) => {
      const next = [...prev, ...demo];
      writeLocal(next);
      return next;
    });
  }

  async function clearAll() {
    // Expire only THIS user's reports — other users' pings stay untouched.
    if (db && user) {
      const mine = query(
        collection(db, "reports"),
        where("userId", "==", user.uid),
      );
      const snap = await getDocs(mine);
      const past = Timestamp.fromMillis(Date.now() - 60_000);
      await Promise.all(
        snap.docs.map((d) => updateDoc(d.ref, { expiresAt: past })),
      );
      return;
    }
    setReports([]);
    writeLocal([]);
  }

  return { reports, addReport, seedDemo, clearAll };
}

// ====== Stores (OpenStreetMap) ======
// 5 mi radius ≈ ~80 sq mi area. Broad enough for suburbs and small towns.
const STORE_RADIUS_M = 8000;
const STORE_CACHE_KEY = "cone-ar:stores:v10";
const STORE_CACHE_TTL_MS = 24 * 60 * 60 * 1000;

interface StoreCache {
  lat: number;
  lng: number;
  fetchedAt: number;
  stores: Store[];
}

function readStoreCache(): StoreCache | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(STORE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoreCache;
    if (Date.now() - parsed.fetchedAt > STORE_CACHE_TTL_MS) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeStoreCache(c: StoreCache) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(STORE_CACHE_KEY, JSON.stringify(c));
}

function metersBetween(a: [number, number], b: [number, number]): number {
  const R = 6371000;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const x =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}

async function fetchIceCreamStores(
  lat: number,
  lng: number,
  radiusM: number,
): Promise<Store[]> {
  // Go through our own /api/stores proxy — Overpass sometimes 406s on iOS
  // Safari user agents, and the server-side proxy can also try mirrors.
  const url = `/api/stores?lat=${lat}&lng=${lng}&radius=${radiusM}`;
  const res = await fetch(url, { headers: { Accept: "application/json" } });
  if (!res.ok) throw new Error(`stores proxy ${res.status}`);
  const data = (await res.json()) as { stores?: Store[]; count?: number };
  console.log(`[cone-ar] stores: ${data.count ?? 0}`);
  return data.stores ?? [];
}

export function useStores(center: [number, number] | null): Store[] {
  const [stores, setStores] = useState<Store[]>([]);

  useEffect(() => {
    if (!center) return;
    let cancelled = false;

    const cached = readStoreCache();
    if (
      cached &&
      cached.stores.length > 0 &&
      metersBetween([cached.lat, cached.lng], center) < 1000
    ) {
      setStores(cached.stores);
      return;
    }

    fetchIceCreamStores(center[0], center[1], STORE_RADIUS_M)
      .then((s) => {
        if (cancelled) return;
        setStores(s);
        // Only cache when we actually got results — otherwise a single empty
        // response would lock the app out of shops for 24 hours.
        if (s.length > 0) {
          writeStoreCache({
            lat: center[0],
            lng: center[1],
            fetchedAt: Date.now(),
            stores: s,
          });
        }
      })
      .catch((err) => {
        console.warn("[cone-ar] store fetch failed:", err);
      });

    return () => {
      cancelled = true;
    };
  }, [center?.[0].toFixed(3), center?.[1].toFixed(3)]);

  return stores;
}
