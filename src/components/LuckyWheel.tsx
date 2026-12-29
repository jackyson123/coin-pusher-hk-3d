"use client";

import { useEffect, useRef, useState } from "react";
import {
  LUCKY_OUTCOMES,
  luckyOutcomeById,
  wheelGradient,
  wheelTargetRotation,
  type LuckyOutcome,
} from "@/lib/game/lucky";

export interface LuckySpinData {
  id: number;
  outcome: LuckyOutcome;
  detail: string;
}

/**
 * 轉轉幸運輪 overlay: a brief (1.5s spin) non-blocking neon wheel that lands on the
 * outcome the engine actually awarded, then shows the result banner for ~2.5s.
 */
export function LuckyWheel({ spin }: { spin: LuckySpinData | null }) {
  const [rotation, setRotation] = useState(0);
  const [phase, setPhase] = useState<"idle" | "spinning" | "result">("idle");
  const rotRef = useRef(0);
  const timersRef = useRef<number[]>([]);

  useEffect(() => {
    if (!spin) return;
    for (const t of timersRef.current) window.clearTimeout(t);
    timersRef.current = [];
    const target = wheelTargetRotation(spin.outcome, rotRef.current);
    rotRef.current = target;
    setRotation(target);
    setPhase("spinning");
    // Chain the idle timeout inside the result timeout: if a slow frame delays the
    // 1.5s timer, the result banner still gets its full time on screen.
    const t1 = window.setTimeout(() => {
      setPhase("result");
      const t2 = window.setTimeout(() => setPhase("idle"), 4700);
      timersRef.current = [t2];
    }, 1500);
    timersRef.current = [t1];
  }, [spin]);

  useEffect(() => {
    return () => {
      for (const t of timersRef.current) window.clearTimeout(t);
    };
  }, []);

  // hide the centre cascade badge while the wheel overlay is on screen
  useEffect(() => {
    const visible = phase !== "idle" && Boolean(spin);
    document.body.classList.toggle("lucky-open", visible);
    return () => {
      document.body.classList.remove("lucky-open");
    };
  }, [phase, spin]);

  if (phase === "idle" || !spin) return null;
  const def = luckyOutcomeById(spin.outcome);

  return (
    <div
      className="lucky-overlay"
      data-testid="lucky-overlay"
      data-outcome={spin.outcome}
      data-phase={phase}
      aria-live="polite"
    >
      <div className="lucky-caption">{phase === "spinning" ? "🎰 轉轉幸運輪…" : `🎉 中獎：${def.headline}`}</div>
      <div className="lucky-wheel-wrap">
        <div className="lucky-pointer" aria-hidden />
        <div
          data-testid="lucky-wheel"
          className="lucky-wheel"
          style={{
            background: wheelGradient(),
            transform: `rotate(${rotation}deg)`,
            transition: phase === "spinning" || phase === "result" ? "transform 1.5s cubic-bezier(0.17, 0.67, 0.16, 1)" : "none",
          }}
        >
          {LUCKY_OUTCOMES.map((o) => (
            <div key={o.id} className="lucky-slice-label" style={{ transform: `rotate(${o.slice * 90 + 45}deg)` }}>
              <span>
                <span className="lucky-slice-emoji" aria-hidden>
                  {o.emoji}
                </span>
                <br />
                {o.label}
              </span>
            </div>
          ))}
        </div>
        <div className="lucky-hub" aria-hidden>
          🎰
        </div>
      </div>
      {phase === "result" ? (
        <div
          data-testid="lucky-result"
          className="lucky-result"
          style={{ borderColor: def.color, color: def.color }}
        >
          <span aria-hidden>{def.emoji}</span> {def.headline}
          <div className="lucky-result-detail">{spin.detail || def.detail}</div>
        </div>
      ) : null}
    </div>
  );
}
