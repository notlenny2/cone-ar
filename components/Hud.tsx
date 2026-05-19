"use client";

import { useEffect, useState } from "react";
import type { Report, TruckEstimate } from "@/lib/types";

interface Props {
  reports: Report[];
  estimate: TruckEstimate | null;
  onDemo: () => void;
  onClear: () => void;
}

export default function Hud({ reports, estimate, onDemo, onClear }: Props) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(i);
  }, []);

  const lastPing = reports.length > 0 ? Math.max(...reports.map((r) => r.createdAt)) : null;
  const lastPingLabel = lastPing
    ? `${Math.max(0, Math.round((now - lastPing) / 1000))}s ago`
    : "—";

  return (
    <div className="pointer-events-none fixed inset-x-0 top-0 z-30 px-3 pt-[max(env(safe-area-inset-top),12px)]">
      <div className="pointer-events-auto mx-auto flex max-w-md items-center justify-between gap-2">
        <div className="frost-pane flex items-center gap-2 rounded-2xl px-3 py-2">
          <div className="h-2 w-2 animate-pulse rounded-full bg-sonar shadow-[0_0_8px_rgba(57,229,255,0.9)]" />
          <div>
            <div className="text-[10px] tracking-[0.32em] text-sonar/80">CONE-AR</div>
            <div className="text-[10px] tracking-[0.18em] text-ice/55">SONAR ACTIVE</div>
          </div>
        </div>

        <div className="frost-pane flex items-center gap-3 rounded-2xl px-3 py-2 text-right">
          <Stat label="PINGS" value={String(reports.length)} />
          <div className="h-7 w-px bg-sonar/15" />
          <Stat
            label="EST"
            value={estimate ? `${Math.round(estimate.confidence * 100)}%` : "—"}
          />
          <div className="h-7 w-px bg-sonar/15" />
          <Stat label="LAST" value={lastPingLabel} />
        </div>
      </div>

      <div className="pointer-events-auto mx-auto mt-2 flex max-w-md justify-end gap-2">
        <button
          onClick={onDemo}
          className="rounded-full border border-sonar/25 bg-deep/70 px-3 py-1 text-[10px] tracking-[0.2em] text-ice/65 backdrop-blur hover:text-ice"
        >
          + DEMO PINGS
        </button>
        <button
          onClick={onClear}
          className="rounded-full border border-sonar/25 bg-deep/70 px-3 py-1 text-[10px] tracking-[0.2em] text-ice/65 backdrop-blur hover:text-ice"
        >
          CLEAR
        </button>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="text-right">
      <div className="text-[9px] tracking-[0.28em] text-ice/50">{label}</div>
      <div className="font-hud text-[13px] hud-value">{value}</div>
    </div>
  );
}
