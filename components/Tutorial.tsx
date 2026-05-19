"use client";

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";

interface Props {
  onDone: () => void;
}

const STEPS = [
  {
    eyebrow: "STEP 1 OF 4",
    title: "PROXIMITY SONAR",
    body: "Cone-ar listens for ice cream trucks crowdsourced from everyone nearby. The truck shows up where enough reports overlap.",
  },
  {
    eyebrow: "STEP 2 OF 4",
    title: "TAP I HEAR IT",
    body: "When you hear the jingle, tap I HEAR IT and pick how loud — 1 is faint, 5 is right here. Bigger circle = bigger uncertainty.",
  },
  {
    eyebrow: "STEP 3 OF 4",
    title: "TAP I'M NEAR IT",
    body: "Standing at the truck? Tap I'M NEAR IT to drop the exact pin for everyone else.",
  },
  {
    eyebrow: "STEP 4 OF 4",
    title: "ICE CREAM SHOPS",
    body: "Pink-roof shops on the map are real ice cream stores. Tap one for address, hours, and directions.",
  },
];

export default function Tutorial({ onDone }: Props) {
  const [step, setStep] = useState(0);
  const s = STEPS[step];
  const isLast = step === STEPS.length - 1;

  function next() {
    if (isLast) onDone();
    else setStep(step + 1);
  }

  function back() {
    if (step > 0) setStep(step - 1);
  }

  return (
    <motion.div
      className="tutorial-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.25 }}
    >
      <div className="tutorial-card">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -16 }}
            transition={{ duration: 0.2 }}
          >
            <div className="tutorial-eyebrow">{s.eyebrow}</div>
            <div className="tutorial-title">{s.title}</div>
            <div className="tutorial-body">{s.body}</div>
          </motion.div>
        </AnimatePresence>

        <div className="tutorial-dots">
          {STEPS.map((_, i) => (
            <span
              key={i}
              className={`tutorial-dot${i === step ? " active" : ""}`}
            />
          ))}
        </div>

        <div className="tutorial-actions">
          {step > 0 ? (
            <button onClick={back} className="tutorial-btn">
              ‹ BACK
            </button>
          ) : (
            <button onClick={onDone} className="tutorial-btn">
              SKIP
            </button>
          )}
          <button onClick={next} className="tutorial-btn tutorial-btn-primary">
            {isLast ? "LET'S GO" : "NEXT ›"}
          </button>
        </div>
      </div>
    </motion.div>
  );
}
