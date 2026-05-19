"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { useReports, useStores } from "@/lib/store";
import { triangulate } from "@/lib/triangulation";
import LoudnessPicker from "./LoudnessPicker";
import ListenSheet from "./ListenSheet";
import ErrorBoundary from "./ErrorBoundary";
import MapLoading from "./MapLoading";
import SplashScreen from "./SplashScreen";
import Tutorial from "./Tutorial";

const TUTORIAL_KEY = "cone-ar:tutorial-seen:v1";

const SonarMap = dynamic(() => import("./SonarMap"), {
  ssr: false,
  loading: () => <MapLoading />,
});

const DEFAULT_CENTER: [number, number] = [40.7128, -74.006];

type SheetMode = null | "hear" | "listen";

export default function SonarApp() {
  const [center, setCenter] = useState<[number, number]>(DEFAULT_CENTER);
  const [userPos, setUserPos] = useState<[number, number] | null>(null);
  const [locationSet, setLocationSet] = useState(false);
  const [showTutorial, setShowTutorial] = useState(false);
  const [sheet, setSheet] = useState<SheetMode>(null);
  const [confirmFlash, setConfirmFlash] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const subscriptionCenter = locationSet ? userPos ?? center : null;
  const { reports, addReport, seedDemo, clearAll } = useReports(subscriptionCenter);
  const stores = useStores(subscriptionCenter);

  function handleSetLocation(lat: number, lng: number) {
    const c: [number, number] = [lat, lng];
    setUserPos(c);
    setCenter(c);
    setLocationSet(true);
    const seen = typeof window !== "undefined" && window.localStorage.getItem(TUTORIAL_KEY);
    if (!seen) setShowTutorial(true);
  }

  function dismissTutorial() {
    setShowTutorial(false);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(TUTORIAL_KEY, "1");
    }
  }

  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);

  const estimate = useMemo(() => triangulate(reports), [reports]);

  const lastPing = reports.length > 0 ? Math.max(...reports.map((r) => r.createdAt)) : null;
  const lastPingLabel = lastPing
    ? `${Math.max(0, Math.round((now - lastPing) / 1000))}s`
    : "—";

  async function handleHear(loudness: number) {
    const [lat, lng] = userPos ?? center;
    try {
      await addReport({ type: "hear", lat, lng, loudness });
      haptic();
      setSheet(null);
      flash(`Reported · ${labelFor(loudness)}`);
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not report. Try again.");
    }
  }

  async function handleNear() {
    const [lat, lng] = userPos ?? center;
    try {
      await addReport({ type: "near", lat, lng, loudness: 5 });
      haptic(true);
      flash("Locked · ground truth pin");
    } catch (err) {
      flash(err instanceof Error ? err.message : "Could not report. Try again.");
    }
  }

  function flash(msg: string) {
    setConfirmFlash(msg);
    window.setTimeout(() => setConfirmFlash(null), 1800);
  }

  return (
    <ErrorBoundary>
      <div className="device-stage">
        <div className="device-shell" data-standby={locationSet ? "false" : "true"}>
          <span className="screw screw-tl" />
          <span className="screw screw-tr" />
          <span className="screw screw-bl" />
          <span className="screw screw-br" />

          {/* Top strip: brand + scope + power LED */}
          <div className="top-strip">
            <img src="/logo.png" alt="Cone-ar" className="brand-logo-img" />
            <div className="flex items-center gap-2">
              <div className="printed hidden sm:block">MODEL CN-7</div>
              <div className="scope-eye" aria-hidden />
              <div className="led-bank" aria-hidden>
                <span className="led led-red" />
                <span className="led led-orange" />
                <span className="led led-yellow" />
                <span className="led led-green" />
                <span className="led led-cyan" />
                <span className="led led-violet" />
              </div>
            </div>
          </div>

          {/* Screen window */}
          <div className="screen-window">
            <div className="screen-inner">
              <SonarMap
                center={center}
                userPos={userPos}
                reports={reports}
                estimate={estimate}
                stores={stores}
              />
              <div className="screen-tint" />
              <div className="sonar-grid-overlay" />
              <div className="crosshairs" />
              <div className="crt-glow" />
              <div className="crt-vignette" />
              <div className="crt-scanlines" />

              <AnimatePresence>
                {locationSet && reports.length === 0 && !showTutorial && (
                  <motion.div
                    key="no-trucks"
                    className="no-trucks-banner"
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.25 }}
                  >
                    <span className="no-trucks-emoji">🍦</span>
                    <span>
                      No trucks spotted yet. Be the first to tap{" "}
                      <strong>I HEAR IT</strong> when you hear one.
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              <div className="screen-legend">
                <span className="legend-item"><span className="legend-dot legend-dot-you" /> YOU</span>
                <span className="legend-item"><span className="legend-dot legend-dot-hear" /> HEAR</span>
                <span className="legend-item"><span className="legend-dot legend-dot-near" /> NEAR</span>
                <span className="legend-item"><span className="legend-dot legend-dot-truck" /> TRUCK</span>
                <span className="legend-item"><span className="legend-dot legend-dot-store" /> STORE</span>
              </div>

              {/* Splash screen until user picks a location */}
              <AnimatePresence>
                {!locationSet && <SplashScreen onSetLocation={handleSetLocation} />}
              </AnimatePresence>

              {/* First-visit tutorial */}
              <AnimatePresence>
                {locationSet && showTutorial && <Tutorial onDone={dismissTutorial} />}
              </AnimatePresence>

              {/* Inside-screen confirm flash */}
              <AnimatePresence>
                {confirmFlash && (
                  <motion.div
                    key={confirmFlash}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="pointer-events-none absolute left-1/2 top-3 z-40 -translate-x-1/2 rounded-full border border-sonar/45 bg-deep/90 px-3 py-1 text-[10px] tracking-[0.22em] text-ice backdrop-blur"
                  >
                    {confirmFlash}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>

          {/* VFD status strip */}
          <div className="vfd-strip">
            <Cell label="PINGS" value={String(reports.length).padStart(2, "0")} tone="pink" />
            <div className="vfd-divider" />
            <Cell label="EST" value={estimate ? `${Math.round(estimate.confidence * 100)}%` : "—"} tone="waffle" />
            <div className="vfd-divider" />
            <Cell label="LAST" value={lastPingLabel} tone="cyan" />
            <div className="vfd-divider" />
            <Cell label="SHOPS" value={String(stores.length).padStart(2, "0")} tone="mint" />
          </div>

          {/* Rainbow stripe */}
          <div className="rainbow-stripe" aria-hidden>
            <span style={{ background: "#ff5b5b" }} />
            <span style={{ background: "#ff9a3c" }} />
            <span style={{ background: "#ffd84a" }} />
            <span style={{ background: "#5ee07e" }} />
            <span style={{ background: "#5ef0ff" }} />
            <span style={{ background: "#c47bff" }} />
          </div>

          {/* Speaker grille */}
          <div className="speaker-grille" aria-hidden />

          {/* Mechanical buttons */}
          <div className="button-bank">
            <button
              onClick={() => setSheet("hear")}
              className="mech-button"
              aria-label="I hear it"
            >
              <span className="sub">REPORT</span>
              I HEAR IT
            </button>
            <button
              onClick={handleNear}
              className="mech-button mech-button-hot"
              aria-label="I'm near it"
            >
              <span className="sub">GROUND TRUTH</span>
              I&apos;M NEAR IT
            </button>
          </div>

          {/* Footer strip */}
          <div className="footer-strip">
            <div className="printed">PAT. PEND. · MADE FOR SUMMER</div>
            <div className="flex gap-1.5">
              <button
                onClick={() => userPos && seedDemo(userPos[0], userPos[1])}
                className="tiny-switch"
              >
                + DEMO
              </button>
              <button onClick={clearAll} className="tiny-switch">
                CLEAR
              </button>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {sheet === "hear" && (
          <LoudnessPicker
            onPick={handleHear}
            onListen={() => setSheet("listen")}
            onClose={() => setSheet(null)}
          />
        )}
        {sheet === "listen" && (
          <ListenSheet
            onClose={() => setSheet(null)}
            onResult={(loudness) => {
              handleHear(loudness);
            }}
          />
        )}
      </AnimatePresence>
    </ErrorBoundary>
  );
}

function Cell({
  label,
  value,
  tone,
}: {
  label: string;
  value: string;
  tone?: "pink" | "waffle" | "cyan" | "mint";
}) {
  return (
    <div className={`vfd-cell${tone ? ` vfd-tone-${tone}` : ""}`}>
      <span className="vfd-label">{label}</span>
      <span className="vfd-value">{value}</span>
    </div>
  );
}

function ConeMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden>
      <defs>
        <linearGradient id="bcCone" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor="#ffd98d" />
          <stop offset="100%" stopColor="#F4BE69" />
        </linearGradient>
        <linearGradient id="bcScoop" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ff7fa8" />
          <stop offset="100%" stopColor="#F75B8A" />
        </linearGradient>
      </defs>
      {/* Strawberry scoop */}
      <circle cx="12" cy="9" r="5" fill="url(#bcScoop)" stroke="#08233F" strokeWidth="1.2" />
      {/* Cyan dot (cherry) */}
      <circle cx="12" cy="9" r="0.9" fill="#49E7F2" stroke="#08233F" strokeWidth="0.4" />
      {/* Waffle cone */}
      <path d="M7 11 L17 11 L12 21 Z" fill="url(#bcCone)" stroke="#08233F" strokeWidth="1.2" strokeLinejoin="round" />
      <path d="M9 13 L13 17 M11 11 L11 21 M15 13 L11 17" stroke="#C9873D" strokeWidth="0.5" opacity="0.7" />
    </svg>
  );
}

function labelFor(loudness: number) {
  return ["", "FAINT", "DISTANT", "AUDIBLE", "CLEAR", "LOUD"][loudness] ?? "";
}

function haptic(strong = false) {
  if (typeof navigator !== "undefined" && "vibrate" in navigator) {
    navigator.vibrate(strong ? [30, 20, 60] : 25);
  }
}
