"use client";

import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";

interface Props {
  onClose: () => void;
  onResult: (loudness: number) => void;
}

type Phase = "ready" | "listening" | "done" | "error";

const LISTEN_SECONDS = 8;
const LABELS = ["", "FAINT", "DISTANT", "AUDIBLE", "CLEAR", "LOUD"];
const TONES = ["", "#C47BFF", "#7BBFF6", "#5EBF7E", "#E0A23A", "#E34272"];

function peakToLoudness(p: number): number {
  if (p < 0.02) return 1;
  if (p < 0.06) return 2;
  if (p < 0.15) return 3;
  if (p < 0.3) return 4;
  return 5;
}

export default function ListenSheet({ onClose, onResult }: Props) {
  const [phase, setPhase] = useState<Phase>("ready");
  const [seconds, setSeconds] = useState(LISTEN_SECONDS);
  const [level, setLevel] = useState(0);
  const [err, setErr] = useState<string | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const peakRef = useRef(0);
  const rafRef = useRef<number | null>(null);

  function stopAudio() {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    audioCtxRef.current?.close().catch(() => {});
    audioCtxRef.current = null;
  }

  useEffect(() => {
    return () => stopAudio();
  }, []);

  useEffect(() => {
    if (phase !== "listening") return;
    if (seconds <= 0) {
      stopAudio();
      setPhase("done");
      return;
    }
    const t = window.setTimeout(() => setSeconds((s) => s - 1), 1000);
    return () => window.clearTimeout(t);
  }, [phase, seconds]);

  async function startListening() {
    setErr(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setErr("This browser cannot access the microphone.");
      setPhase("error");
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      streamRef.current = stream;
      const Ctx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new Ctx();
      audioCtxRef.current = ctx;
      if (ctx.state === "suspended") await ctx.resume();
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 2048;
      source.connect(analyser);

      const buf = new Float32Array(analyser.fftSize);
      peakRef.current = 0;

      const sample = () => {
        if (!audioCtxRef.current) return;
        analyser.getFloatTimeDomainData(buf);
        let rms = 0;
        for (let i = 0; i < buf.length; i++) rms += buf[i] * buf[i];
        rms = Math.sqrt(rms / buf.length);
        if (rms > peakRef.current) peakRef.current = rms;
        setLevel(rms);
        rafRef.current = requestAnimationFrame(sample);
      };

      setPhase("listening");
      setSeconds(LISTEN_SECONDS);
      sample();
    } catch (e) {
      const name = (e as { name?: string }).name;
      setErr(
        name === "NotAllowedError"
          ? "Mic blocked. Use the 1-5 picker instead."
          : "Could not start mic. Use the 1-5 picker instead.",
      );
      setPhase("error");
      stopAudio();
    }
  }

  function submitResult() {
    const loudness = peakToLoudness(peakRef.current);
    onResult(loudness);
  }

  function cancelListening() {
    stopAudio();
    onClose();
  }

  const detectedLoudness = peakToLoudness(peakRef.current);
  const detectedTone = TONES[detectedLoudness];

  return (
    <motion.div
      className="sheet-backdrop sheet-backdrop-center"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        className="sheet-pane listen-pane"
        initial={{ scale: 0.92 }}
        animate={{ scale: 1 }}
        exit={{ scale: 0.92 }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="listen-eyebrow">CONE-AR · LISTEN MODE</div>

        <div className="listen-orb-wrap">
          <div className="listen-orb-ring listen-orb-ring-1" />
          <div className="listen-orb-ring listen-orb-ring-2" />
          <div className="listen-orb-ring listen-orb-ring-3" />
          {phase === "listening" && (
            <div
              className="listen-orb-pulse"
              style={{
                transform: `scale(${1 + Math.min(level * 6, 1.4)})`,
                opacity: 0.6 - Math.min(level * 3, 0.4),
              }}
            />
          )}
          <div className="listen-orb">
            <span
              className="listen-orb-text"
              style={{
                color:
                  phase === "done"
                    ? detectedTone
                    : phase === "error"
                    ? "#E34272"
                    : "#E34272",
              }}
            >
              {phase === "ready"
                ? "✦"
                : phase === "listening"
                ? seconds
                : phase === "done"
                ? detectedLoudness
                : "✕"}
            </span>
          </div>
        </div>

        {phase === "ready" && (
          <>
            <div className="listen-title">HOLD PHONE UP</div>
            <div className="listen-body">
              I'll listen for {LISTEN_SECONDS} seconds. Mic stays off after.
            </div>
            <button onClick={startListening} className="sheet-btn-primary listen-btn-full">
              START
            </button>
          </>
        )}

        {phase === "listening" && (
          <>
            <div className="listen-title" style={{ color: "#E34272" }}>
              LISTENING...
            </div>
            <div className="listen-meter">
              <div
                className="listen-meter-fill"
                style={{ width: `${Math.min(100, level * 250)}%` }}
              />
            </div>
            <div className="listen-body">
              Detected so far: <strong>{LABELS[detectedLoudness]}</strong>
            </div>
            <button onClick={cancelListening} className="listen-cancel">
              CANCEL
            </button>
          </>
        )}

        {phase === "done" && (
          <>
            <div className="listen-title" style={{ color: detectedTone }}>
              {LABELS[detectedLoudness]}
            </div>
            <div className="listen-body">
              Reading: <strong>{detectedLoudness} of 5</strong>. Submit this as a hear ping?
            </div>
            <div className="listen-actions">
              <button onClick={onClose} className="sheet-btn-secondary listen-btn-half">
                CANCEL
              </button>
              <button onClick={submitResult} className="sheet-btn-primary listen-btn-grow">
                REPORT
              </button>
            </div>
          </>
        )}

        {phase === "error" && (
          <>
            <div className="listen-title">CAN'T LISTEN</div>
            <div className="listen-body">{err}</div>
            <button onClick={onClose} className="sheet-btn-primary listen-btn-full">
              CLOSE
            </button>
          </>
        )}
      </motion.div>
    </motion.div>
  );
}
