"use client";

import { useEffect, useRef, useState } from "react";
import type { RefObject } from "react";
import { SHAKE } from "@/lib/game/constants";
import type { CoinPusherEngine } from "@/lib/scene/engine";

interface HudProps {
  engineRef: RefObject<CoinPusherEngine | null>;
  onOpenGallery: () => void;
}

export function Hud({ engineRef, onOpenGallery }: HudProps) {
  const scoreRef = useRef<HTMLDivElement>(null);
  const coinsRef = useRef<HTMLSpanElement>(null);
  const bestRef = useRef<HTMLSpanElement>(null);
  const feverFillRef = useRef<HTMLDivElement>(null);
  const feverTrackRef = useRef<HTMLDivElement>(null);
  const feverPctRef = useRef<HTMLSpanElement>(null);
  const feverMsgRef = useRef<HTMLDivElement>(null);
  const feverBannerRef = useRef<HTMLDivElement>(null);
  const shakeRingRef = useRef<HTMLDivElement>(null);
  const tiltFillRef = useRef<HTMLDivElement>(null);
  const shakeBtnRef = useRef<HTMLButtonElement>(null);
  const shakeSubRef = useRef<HTMLSpanElement>(null);
  const autoBtnRef = useRef<HTMLButtonElement>(null);
  const prizeBadgeRef = useRef<HTMLSpanElement>(null);

  const [muted, setMuted] = useState(false);
  const [autoOn, setAutoOn] = useState(false);
  const [canRefill, setCanRefill] = useState(false);

  const prev = useRef({ muted: false, auto: false, refill: false, ready: false });

  useEffect(() => {
    let raf = 0;
    const loop = () => {
      raf = requestAnimationFrame(loop);
      const engine = engineRef.current;
      if (!engine) return;
      const s = engine.getSnapshot();
      if (!s.ready) return;

      if (scoreRef.current) scoreRef.current.textContent = s.score.toLocaleString("en-US");
      if (coinsRef.current) coinsRef.current.textContent = String(s.coins);
      if (bestRef.current) bestRef.current.textContent = s.bestScore.toLocaleString("en-US");
      if (prizeBadgeRef.current) prizeBadgeRef.current.textContent = String(s.prizesWon);

      // fever bar
      const pct = Math.max(0, Math.min(100, Math.round(s.feverMeter)));
      if (feverFillRef.current) feverFillRef.current.style.width = `${s.feverActive ? Math.max(0, Math.min(100, (s.feverTimeLeft / 9) * 100)) : pct}%`;
      if (feverPctRef.current) feverPctRef.current.textContent = s.feverActive ? `${Math.max(0, s.feverTimeLeft).toFixed(1)}s` : `${pct}%`;
      if (feverTrackRef.current) {
        feverTrackRef.current.classList.toggle("ready", s.feverReady);
        feverTrackRef.current.classList.toggle("active", s.feverActive);
      }
      if (feverMsgRef.current) {
        feverMsgRef.current.classList.toggle("show", s.feverReady || s.feverActive);
        feverMsgRef.current.textContent = s.feverActive
          ? `FEVER MODE!! ${Math.max(0, s.feverTimeLeft).toFixed(1)}s`
          : s.feverReady
            ? "FEVER MODE READY!"
            : pct >= 50
              ? `差 ${Math.ceil((100 - pct) / 25)} 次入圈就開 Fever！`
              : "對準移動光圈入金幣";
      }
      if (feverBannerRef.current) {
        feverBannerRef.current.classList.toggle("show", s.feverActive);
        feverBannerRef.current.textContent = s.feverActive
          ? `🔥 FEVER MODE！金幣雨・側牆升起・雙倍分數 ${Math.max(0, s.feverTimeLeft).toFixed(1)}s 🔥`
          : "🔥 FEVER MODE！金幣雨・側牆升起・雙倍分數 🔥";
      }

      // shake button
      const locked = s.shakeLock > 0;
      const cd = Math.max(0, s.shakeCooldown);
      const progress = cd <= 0 ? 1 : 1 - cd / SHAKE.COOLDOWN;
      if (shakeRingRef.current) {
        shakeRingRef.current.style.background = locked
          ? "conic-gradient(#ff4d6d 360deg, rgba(255,255,255,0.14) 0deg)"
          : `conic-gradient(#35f2ff ${Math.round(progress * 360)}deg, rgba(255,255,255,0.14) 0deg)`;
      }
      if (tiltFillRef.current) tiltFillRef.current.style.width = `${Math.min(100, Math.round(locked ? 100 : s.tilt))}%`;
      if (shakeSubRef.current) shakeSubRef.current.textContent = locked ? `TILT ${s.shakeLock.toFixed(1)}s` : cd > 0.05 ? `${cd.toFixed(1)}s` : "SHAKE";
      if (shakeBtnRef.current) {
        shakeBtnRef.current.disabled = locked || cd > 0.05;
        shakeBtnRef.current.classList.toggle("is-locked", locked);
      }
      if (autoBtnRef.current) {
        autoBtnRef.current.classList.toggle("is-on", s.autoDrop);
        autoBtnRef.current.setAttribute("aria-pressed", String(s.autoDrop));
      }

      if (s.muted !== prev.current.muted) {
        prev.current.muted = s.muted;
        setMuted(s.muted);
      }
      if (s.autoDrop !== prev.current.auto) {
        prev.current.auto = s.autoDrop;
        setAutoOn(s.autoDrop);
      }
      const refillNow = s.coins <= 10;
      if (refillNow !== prev.current.refill) {
        prev.current.refill = refillNow;
        setCanRefill(refillNow);
      }
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [engineRef]);

  const toggleMute = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAudio();
    engine.setMuted(!engine.getSnapshot().muted);
  };

  const toggleAuto = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAudio();
    engine.toggleAutoDrop();
  };

  const refill = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAudio();
    engine.refill();
  };

  const doShake = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAudio();
    engine.shakeCabinet();
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      {/* ---------- Top-left neon panel ---------- */}
      <div
        data-testid="hud-panel"
        className="neon-panel pointer-events-auto absolute left-2.5 top-2.5 w-[min(74vw,318px)] px-3 py-2 sm:left-5 sm:top-4 sm:w-[350px] sm:px-4 sm:py-3"
      >
        <h1 data-testid="brand-cn" className="neon-title text-[19px] leading-none sm:text-[27px]">
          旺角推銀機王 3D
        </h1>
        <div className="mt-1.5 flex items-end justify-between gap-2 sm:mt-2">
          <div className="min-w-0">
            <div className="text-[9px] font-bold tracking-[0.22em] text-cyan-200/70 sm:text-[11px]">SCORE</div>
            <div
              data-testid="score"
              ref={scoreRef}
              className="font-num text-[20px] font-bold leading-none text-white [text-shadow:0_0_12px_rgba(53,242,255,0.8)] sm:text-[26px]"
            >
              0
            </div>
          </div>
          <div className="text-right">
            <div className="text-[9px] font-bold tracking-[0.22em] text-amber-200/70 sm:text-[11px]">COINS</div>
            <div className="flex items-center justify-end gap-1">
              <span className="inline-block h-3.5 w-3.5 rounded-full bg-gradient-to-br from-yellow-200 via-amber-400 to-yellow-700 shadow-[0_0_8px_rgba(255,200,60,0.85)] sm:h-4 sm:w-4" />
              <span
                data-testid="coins"
                ref={coinsRef}
                className="font-num text-[20px] font-bold leading-none text-amber-200 [text-shadow:0_0_12px_rgba(255,200,60,0.75)] sm:text-[26px]"
              >
                0
              </span>
            </div>
          </div>
        </div>

        <div className="mt-1.5 flex items-center gap-2 sm:mt-2">
          <span className="text-[10px] font-black tracking-[0.16em] text-fuchsia-300 sm:text-xs">FEVER</span>
          <div ref={feverTrackRef} data-testid="fever-track" className="fever-track">
            <div ref={feverFillRef} data-testid="fever-fill" className="fever-fill" />
          </div>
          <span data-testid="fever-pct" ref={feverPctRef} className="font-num w-9 text-right text-[11px] font-bold text-fuchsia-100 sm:w-11 sm:text-sm">
            0%
          </span>
        </div>
        <div data-testid="fever-msg" ref={feverMsgRef} className="fever-msg mt-0.5 text-[10px] sm:text-[11px]">
          對準移動光圈入金幣
        </div>
        <div className="mt-0.5 text-[9px] text-white/45 sm:text-[10px]">
          最高分 <span data-testid="best-score" ref={bestRef} className="font-num">0</span> · 目標：推獎品落「獎品出口」
        </div>
      </div>

      {/* ---------- Top-right buttons ---------- */}
      <div className="pointer-events-auto absolute right-2.5 top-2.5 flex gap-1.5 sm:right-5 sm:top-4 sm:gap-2">
        <button
          data-testid="gallery-button"
          aria-label="獎品館"
          onClick={onOpenGallery}
          className="neon-chip relative flex h-10 w-10 items-center justify-center text-lg sm:h-12 sm:w-12 sm:text-2xl"
        >
          <span aria-hidden>🏆</span>
          <span
            data-testid="prize-badge"
            ref={prizeBadgeRef}
            className="font-num absolute -bottom-1 -right-1 min-w-[18px] rounded-full bg-fuchsia-500 px-1 text-center text-[10px] font-bold leading-[16px] text-white shadow-[0_0_8px_rgba(255,61,242,0.85)]"
          >
            0
          </span>
        </button>
        <button
          data-testid="mute-button"
          aria-label={muted ? "開啟音效" : "靜音"}
          aria-pressed={muted}
          onClick={toggleMute}
          className="neon-chip flex h-10 w-10 items-center justify-center text-lg sm:h-12 sm:w-12 sm:text-2xl"
        >
          <span aria-hidden>{muted ? "🔇" : "🔊"}</span>
        </button>
      </div>

      {/* ---------- Fever banner ---------- */}
      <div
        data-testid="fever-banner"
        ref={feverBannerRef}
        className="fever-banner absolute left-1/2 top-[7.6rem] max-w-[94vw] px-3 py-1.5 text-center text-[11px] sm:top-[8.6rem] sm:px-6 sm:py-2 sm:text-base"
      >
        🔥 FEVER MODE！金幣雨・側牆升起・雙倍分數 🔥
      </div>

      {/* ---------- Bottom-left controls ---------- */}
      <div className="pointer-events-auto absolute bottom-3 left-2.5 flex flex-col items-start gap-1.5 sm:bottom-5 sm:left-5">
        <button
          data-testid="auto-button"
          ref={autoBtnRef}
          aria-pressed={false}
          onClick={toggleAuto}
          className="neon-chip min-h-[40px] px-3 py-2 text-xs font-extrabold sm:text-sm"
        >
          自動投幣：{autoOn ? "ON" : "OFF"}
        </button>
        {canRefill ? (
          <button
            data-testid="refill-button"
            onClick={refill}
            className="neon-chip min-h-[40px] border-amber-300/80 px-3 py-2 text-xs font-extrabold text-amber-100 sm:text-sm"
          >
            🪙 補幣 +30
          </button>
        ) : null}
        <div className="hidden rounded-lg bg-black/35 px-2 py-1 text-[11px] text-cyan-100/70 backdrop-blur-sm sm:block">
          撳畫面投幣・左右拖動瞄準・<span className="text-white/55">← → 瞄準 · 空白鍵投幣 · S 震機 · F 自動</span>
        </div>
      </div>

      {/* ---------- Bottom-right shake control ---------- */}
      <div className="pointer-events-auto absolute bottom-3 right-2.5 flex flex-col items-center gap-1 sm:bottom-5 sm:right-5 sm:gap-1.5">
        <div className="flex items-center gap-1.5">
          <span className="text-[9px] font-bold tracking-wider text-orange-200/85 sm:text-[10px]">傾斜</span>
          <div className="tilt-track">
            <div data-testid="tilt-fill" ref={tiltFillRef} className="tilt-fill" />
          </div>
        </div>
        <div className="shake-wrap">
          <div ref={shakeRingRef} className="shake-ring" />
          <button data-testid="shake-button" ref={shakeBtnRef} aria-label="震機" onClick={doShake} className="shake-btn">
            <span className="text-[15px] leading-none sm:text-lg">震機</span>
            <span data-testid="shake-sub" ref={shakeSubRef} className="font-num mt-0.5 text-[8px] font-bold text-cyan-200 sm:text-[9px]">
              SHAKE
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
