"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
import { Diamond } from "@/components/diamond";

const PROMPT = "a ceramic vase, studio light";
const TYPE_MS = 55;        // per character
const STAGE_HOLD_MS = 2400; // how long stages 1 and 2 hold before advancing

type Stage = 0 | 1 | 2; // 0 = typing text, 1 = framed render, 2 = rotating gem

const REDUCED_MOTION_QUERY = "(prefers-reduced-motion: reduce)";

function subscribeToReducedMotion(onChange: () => void): () => void {
  const query = window.matchMedia(REDUCED_MOTION_QUERY);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

/** Subscribes to the media query directly — no setState-in-effect, SSR-safe. */
function useReducedMotion(): boolean {
  return useSyncExternalStore(
    subscribeToReducedMotion,
    () => window.matchMedia(REDUCED_MOTION_QUERY).matches,
    () => false
  );
}

function HeroAnimation() {
  const reduced = useReducedMotion();
  const [stage, setStage] = useState<Stage>(0);
  const [chars, setChars] = useState(0);

  useEffect(() => {
    if (reduced) return;
    if (stage === 0) {
      if (chars < PROMPT.length) {
        const t = setTimeout(() => setChars((c) => c + 1), TYPE_MS);
        return () => clearTimeout(t);
      }
      const t = setTimeout(() => setStage(1), 700);
      return () => clearTimeout(t);
    }
    const t = setTimeout(() => {
      if (stage === 1) setStage(2);
      else {
        setStage(0);
        setChars(0);
      }
    }, STAGE_HOLD_MS);
    return () => clearTimeout(t);
  }, [stage, chars, reduced]);

  if (reduced) {
    // Static lockup: the three-step pipeline at rest.
    return (
      <div className="flex items-center gap-6" aria-hidden>
        <Diamond variant="outline" glyph="diamond" className="size-8 text-paper-2" />
        <Diamond variant="outline" glyph="frame" className="size-8 text-paper-2" />
        <Diamond variant="solid" glyph="gem" className="size-8 text-paper-1" />
      </div>
    );
  }

  return (
    <div className="flex h-[120px] items-center justify-center" aria-hidden>
      {stage === 0 && (
        <p className="phase-enter font-mono text-body text-paper-2">
          {PROMPT.slice(0, chars)}
          <span className="hero-caret text-paper-1">▌</span>
        </p>
      )}
      {stage === 1 && (
        <div className="phase-enter relative flex items-center justify-center">
          <Diamond variant="outline" glyph="frame" className="size-24 text-paper-2" />
          <p className="absolute font-mono text-label text-paper-3 uppercase">Render</p>
        </div>
      )}
      {stage === 2 && (
        <div className="phase-enter hero-gem-turn">
          <Diamond variant="solid" glyph="gem" className="size-24 text-paper-1" />
        </div>
      )}
    </div>
  );
}

export { HeroAnimation };
