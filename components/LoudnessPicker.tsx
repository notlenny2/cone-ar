"use client";

import { motion } from "framer-motion";

interface Props {
  onPick: (loudness: number) => void;
  onListen: () => void;
  onClose: () => void;
}

const LEVELS = [
  { n: 1, label: "FAINT",   hint: "Way off in the distance",  tone: "#C47BFF" },
  { n: 2, label: "DISTANT", hint: "A few blocks away",        tone: "#7BBFF6" },
  { n: 3, label: "AUDIBLE", hint: "Getting closer",           tone: "#5EBF7E" },
  { n: 4, label: "CLEAR",   hint: "Just down the street",     tone: "#E0A23A" },
  { n: 5, label: "LOUD",    hint: "It's right here",          tone: "#E34272" },
];

function hexAlpha(hex: string, alpha: number) {
  const h = hex.replace("#", "");
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export default function LoudnessPicker({ onPick, onListen, onClose }: Props) {
  return (
    <motion.div
      className="sheet-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="sheet-pane sheet-pane-bottom"
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        exit={{ y: 60 }}
        transition={{ type: "spring", stiffness: 360, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-grabber" />
        <div className="sheet-header">
          <div>
            <div className="sheet-eyebrow">SIGNAL STRENGTH</div>
            <div className="sheet-title">HOW LOUD?</div>
          </div>
          <button onClick={onClose} className="sheet-cancel">
            CANCEL
          </button>
        </div>

        <div className="loud-list">
          {LEVELS.map((l) => (
            <button
              key={l.n}
              onClick={() => onPick(l.n)}
              className="loud-row"
              style={{
                background: `linear-gradient(180deg, ${hexAlpha(l.tone, 0.18)} 0%, ${hexAlpha(l.tone, 0.05)} 100%)`,
                borderColor: hexAlpha(l.tone, 0.55),
              }}
            >
              <div className="loud-row-left">
                <span
                  className="loud-num"
                  style={{ color: l.tone, textShadow: `0 1px 0 rgba(255,255,255,0.5)` }}
                >
                  {l.n}
                </span>
                <div className="loud-row-text">
                  <div className="loud-label" style={{ color: l.tone }}>
                    {l.label}
                  </div>
                  <div className="loud-hint">{l.hint}</div>
                </div>
              </div>
              <Bars level={l.n} color={l.tone} />
            </button>
          ))}
        </div>

        <div className="sheet-divider">
          <span>OR</span>
        </div>

        <button onClick={onListen} className="sheet-btn-primary listen-btn">
          <SonarIcon className="listen-btn-icon" />
          LISTEN FOR JINGLE
        </button>
        <div className="listen-note">
          Phone listens for 8 seconds. Mic stays off otherwise.
        </div>
      </motion.div>
    </motion.div>
  );
}

function Bars({ level, color }: { level: number; color: string }) {
  return (
    <div className="loud-bars">
      {[1, 2, 3, 4, 5].map((i) => (
        <div
          key={i}
          className="loud-bar"
          style={{
            height: `${i * 18}%`,
            background: i <= level ? color : hexAlpha(color, 0.15),
            boxShadow: i <= level ? `0 0 6px ${hexAlpha(color, 0.7)}` : "none",
          }}
        />
      ))}
    </div>
  );
}

function SonarIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className}>
      <circle cx="12" cy="12" r="2" fill="currentColor" />
      <path d="M12 12 L 22 6" stroke="currentColor" strokeWidth="1.6" />
      <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="1.4" opacity="0.55" />
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="1.2" opacity="0.3" />
    </svg>
  );
}
