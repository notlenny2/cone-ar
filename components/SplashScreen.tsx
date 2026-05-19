"use client";

import { useState } from "react";
import { motion } from "framer-motion";

interface Props {
  onSetLocation: (lat: number, lng: number, label?: string) => void;
}

type Mode = "choose" | "address";

export default function SplashScreen({ onSetLocation }: Props) {
  const [mode, setMode] = useState<Mode>("choose");
  const [address, setAddress] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  function useGps() {
    if (!navigator.geolocation) {
      setErr("This device can't share GPS. Try an address.");
      return;
    }
    setBusy(true);
    setErr(null);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        onSetLocation(pos.coords.latitude, pos.coords.longitude);
      },
      () => {
        setBusy(false);
        setErr("Couldn't read GPS. Try an address instead.");
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }

  async function searchAddress() {
    if (!address.trim()) return;
    setBusy(true);
    setErr(null);
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`;
      const res = await fetch(url, {
        headers: { Accept: "application/json" },
      });
      const arr = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;
      if (!arr.length) {
        setErr("No place found. Try a different search.");
        setBusy(false);
        return;
      }
      onSetLocation(parseFloat(arr[0].lat), parseFloat(arr[0].lon), arr[0].display_name);
    } catch {
      setErr("Search failed. Check your connection.");
      setBusy(false);
    }
  }

  return (
    <motion.div
      className="splash-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="splash-scanlines" />

      <div className="splash-logo-wrap splash-logo-big">
        <div className="splash-ring splash-ring-1" />
        <div className="splash-ring splash-ring-2" />
        <div className="splash-ring splash-ring-3" />
        <img src="/logo.png" alt="Cone-ar — Find ice cream trucks near you" className="splash-logo" />
      </div>

      <div className="splash-controls">
        {mode === "choose" && (
          <>
            <button
              onClick={useGps}
              disabled={busy}
              className="splash-btn splash-btn-primary"
            >
              {busy ? "ACQUIRING…" : "◎ USE MY LOCATION"}
            </button>
            <button
              onClick={() => setMode("address")}
              disabled={busy}
              className="splash-btn"
            >
              TYPE AN ADDRESS
            </button>
          </>
        )}

        {mode === "address" && (
          <>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && searchAddress()}
              placeholder="CITY, ZIP, OR ADDRESS"
              autoFocus
              className="splash-input"
            />
            <div className="splash-row">
              <button
                onClick={() => {
                  setMode("choose");
                  setErr(null);
                }}
                className="splash-btn splash-btn-back"
              >
                ‹ BACK
              </button>
              <button
                onClick={searchAddress}
                disabled={busy || !address.trim()}
                className="splash-btn splash-btn-primary splash-btn-grow"
              >
                {busy ? "…" : "ACQUIRE"}
              </button>
            </div>
          </>
        )}

        {err && <div className="splash-err">{err}</div>}
      </div>

      <div className="splash-footer">PRESS BUTTON TO BEGIN · MODEL CN-7</div>
    </motion.div>
  );
}
