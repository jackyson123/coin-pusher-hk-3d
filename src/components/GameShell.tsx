"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { PointerEvent as ReactPointerEvent } from "react";
import type { EngineSnapshot, GameEvent } from "@/lib/game/types";
import type { PrizeId } from "@/lib/game/catalog";
import type { LuckyOutcome } from "@/lib/game/lucky";
import type { CoinMode } from "@/lib/game/specialCoins";
import { CoinPusherEngine } from "@/lib/scene/engine";
import { GalleryModal } from "./GalleryModal";
import { Hud } from "./Hud";
import { LuckyWheel, type LuckySpinData } from "./LuckyWheel";

interface Popup {
  id: number;
  main: string;
  sub?: string;
  color: string;
  x: number;
  y: number;
  size: number;
}

export interface CoinPusherHook {
  ready: boolean;
  snapshot: () => EngineSnapshot;
  dropAt: (x: number) => boolean;
  setAim: (x: number) => void;
  aimFromClient: (x: number, y: number) => number;
  shake: () => { allowed: boolean; tilted: boolean };
  toggleAuto: () => boolean;
  refill: () => number;
  resetSave: () => void;
  unlockAudio: () => void;
  advance: (seconds: number) => void;
  debugCoins: () => Array<{ x: number; y: number; z: number }>;
  debugBonus: () => Array<{ kind: "capsule" | "bullion"; x: number; y: number; z: number; state: string }>;
  setCoinMode: (mode: CoinMode) => CoinMode;
  triggerLucky: (outcome?: LuckyOutcome | null) => LuckyOutcome | null;
  spawnCapsule: (x: number, z: number, y?: number) => boolean;
  spawnPrize: (kind: PrizeId, x?: number, z?: number, y?: number) => boolean;
  spawnBullion: (x?: number, z?: number, y?: number) => boolean;
}

declare global {
  interface Window {
    __coinPusher?: CoinPusherHook;
  }
}

export function GameShell() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<CoinPusherEngine | null>(null);
  const dragRef = useRef(false);
  const idRef = useRef(1);
  const toastTimerRef = useRef<number | null>(null);

  const [popups, setPopups] = useState<Popup[]>([]);
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [galleryOpen, setGalleryOpen] = useState(false);
  const [luckySpin, setLuckySpin] = useState<LuckySpinData | null>(null);
  const luckyDetailRef = useRef<string>("");
  const galleryOpenRef = useRef(false);
  useEffect(() => {
    galleryOpenRef.current = galleryOpen;
  }, [galleryOpen]);

  const showToast = useCallback((text: string) => {
    const id = idRef.current++;
    setToast({ id, text });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 1900);
  }, []);

  const pushPopup = useCallback((main: string, sub: string | undefined, color: string, x: number, y: number, size: number) => {
    const id = idRef.current++;
    setPopups((prev) => [...prev.slice(-9), { id, main, sub, color, x, y, size }]);
    window.setTimeout(() => {
      setPopups((prev) => prev.filter((p) => p.id !== id));
    }, 1200);
  }, []);

  const handleEvent = useCallback(
    (e: GameEvent) => {
      switch (e.type) {
        case "coinWon":
          pushPopup(`+$${e.value}`, e.mult >= 2 ? `+${e.score.toLocaleString("en-US")} · ×${e.mult}` : `+${e.score.toLocaleString("en-US")}`, "#ffe66d", e.sx, e.sy, e.value >= 10 ? 40 : e.value >= 5 ? 34 : 28);
          break;
        case "prizeWon":
          pushPopup(`${e.emoji} ${e.name}！`, `+${e.score.toLocaleString("en-US")} 分 · +${e.coins} 金幣`, "#ff8af5", e.sx, e.sy, 34);
          showToast(`🎉 贏到「${e.name}」！已收藏喺獎品館`);
          break;
        case "slotHit":
          pushPopup(e.fever ? "⚡ FEVER +1000" : "⚡ FEVER +25%", `+${e.score} 分 · +2 金幣`, "#35f2ff", e.sx, e.sy, 30);
          break;
        case "gutter":
          pushPopup("💨 跌咗落坑", undefined, "#ff6b8b", e.sx, e.sy, 20);
          break;
        case "feverStart":
          showToast("🔥 FEVER MODE！金幣雨・側牆升起・雙倍分數");
          break;
        case "feverEnd":
          showToast("FEVER 完結！繼續推銀");
          break;
        case "tilt":
          showToast("⚠️ 機身傾斜 TILT！冷靜 4 秒");
          break;
        case "restock":
          showToast(`新獎品上架：${e.emoji} ${e.name}`);
          break;
        case "prizeLost":
          showToast(`${e.emoji} ${e.name} 跌咗落坑…新獎品補上`);
          break;
        case "full":
          showToast("機身已滿！推走啲金幣先");
          break;
        case "refill":
          showToast(`🪙 已補充 ${e.amount} 個金幣`);
          break;
        case "shake":
          break;
        case "notice":
          showToast(e.text);
          break;
        case "luckySpin": {
          luckyDetailRef.current = "";
          const id = idRef.current++;
          setLuckySpin({ id, outcome: e.outcome, detail: "" });
          if (e.source === "capsule") showToast("🎰 扭蛋推咗落出口！轉轉幸運輪…");
          break;
        }
        case "luckyAward":
          // patch the detail into the currently spinning wheel card
          luckyDetailRef.current = e.detail;
          setLuckySpin((prev) => (prev ? { ...prev, detail: e.detail } : prev));
          if (e.coins > 0) showToast(`🎰 幸運輪：${e.detail}（+${e.coins} 金幣）`);
          break;
        case "bullionWon":
          pushPopup(`🪙 +$${e.value} 金磚!`, `+${e.score.toLocaleString("en-US")}`, "#ffd23f", e.sx, e.sy, 42);
          showToast(`🪙 巨型金磚推咗落嚟！+${e.value} 金幣`);
          break;
        case "bullionLost":
          showToast("金磚跌咗落坑…下次再抽過");
          break;
        case "cascade":
          pushPopup(`×${e.mult} CASCADE!`, `${e.count} 連擊`, "#b6ff5c", e.sx, e.sy, 38);
          break;
        case "missionProgress":
          break;
        case "missionComplete":
          showToast(`🎯 任務完成：${e.name}！+${e.reward} 金幣 → 下一個：${e.nextEmoji} ${e.nextName}`);
          break;
        case "rankUp":
          showToast(`👑 機舖稱號升呢做「${e.name}」${e.emoji}！`);
          break;
        case "superPush":
          showToast(`🚀 超級推力 ${e.seconds} 秒！推銀活塞加速 2 倍`);
          break;
        case "megaImpact":
          pushPopup("💥 巨幣衝擊波！", undefined, "#ff6bd6", 0.5 * window.innerWidth, 0.5 * window.innerHeight, 30);
          break;
        case "coinMode":
          break;
      }
    },
    [pushPopup, showToast],
  );

  const handlerRef = useRef(handleEvent);
  useEffect(() => {
    handlerRef.current = handleEvent;
  }, [handleEvent]);

  // engine lifecycle
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const params = new URLSearchParams(window.location.search);
    const quality = params.get("quality") === "low" ? "low" : "high";
    let engine: CoinPusherEngine;
    try {
      engine = new CoinPusherEngine({
        canvas,
        quality,
        onEvent: (e) => handlerRef.current(e),
      });
    } catch (err) {
      console.error("[coin-pusher] failed to start engine", err);
      return;
    }
    engineRef.current = engine;
    window.__coinPusher = {
      ready: true,
      snapshot: () => engine.getSnapshot(),
      dropAt: (x: number) => engine.dropAt(x),
      setAim: (x: number) => engine.setAim(x),
      aimFromClient: (x: number, y: number) => engine.aimFromClient(x, y),
      shake: () => engine.shakeCabinet(),
      toggleAuto: () => engine.toggleAutoDrop(),
      refill: () => engine.refill(),
      resetSave: () => engine.resetSave(),
      unlockAudio: () => engine.unlockAudio(),
      advance: (seconds: number) => engine.advance(seconds),
      debugCoins: () => engine.debugCoins(),
      debugBonus: () => engine.debugBonus(),
      setCoinMode: (mode: CoinMode) => engine.setCoinMode(mode),
      triggerLucky: (outcome?: LuckyOutcome | null) => engine.triggerLuckySpin("manual", outcome ?? null),
      spawnCapsule: (x: number, z: number, y?: number) => engine.debugSpawnCapsule(x, z, y),
      spawnPrize: (kind: PrizeId, x?: number, z?: number, y?: number) => engine.debugSpawnPrize(kind, x, z, y),
      spawnBullion: (x?: number, z?: number, y?: number) => engine.debugSpawnBullion(x, z, y),
    };
    return () => {
      window.__coinPusher = undefined;
      engineRef.current = null;
      engine.dispose();
    };
  }, []);

  const onPointerDown = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    const engine = engineRef.current;
    if (!engine) return;
    engine.unlockAudio();
    dragRef.current = true;
    const x = engine.aimFromClient(e.clientX, e.clientY);
    engine.dropAt(x);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // pointer capture not critical
    }
  };

  const onPointerMove = (e: ReactPointerEvent<HTMLCanvasElement>) => {
    const engine = engineRef.current;
    if (!engine) return;
    if (e.pointerType === "mouse" || dragRef.current) engine.aimFromClient(e.clientX, e.clientY);
  };

  const onPointerUp = () => {
    dragRef.current = false;
  };

  // keyboard shortcuts
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (galleryOpenRef.current) {
        if (e.key === "Escape") setGalleryOpen(false);
        return;
      }
      const engine = engineRef.current;
      if (!engine) return;
      if (e.repeat && (e.key === " " || e.key === "ArrowDown")) return;
      const snap = engine.getSnapshot();
      switch (e.key) {
        case "ArrowLeft":
          engine.unlockAudio();
          engine.setAim(snap.aimX - 0.25);
          e.preventDefault();
          break;
        case "ArrowRight":
          engine.unlockAudio();
          engine.setAim(snap.aimX + 0.25);
          e.preventDefault();
          break;
        case " ":
        case "ArrowDown":
          engine.unlockAudio();
          engine.dropAt(snap.aimX);
          e.preventDefault();
          break;
        case "f":
        case "F":
          engine.toggleAutoDrop();
          break;
        case "s":
        case "S":
          engine.unlockAudio();
          engine.shakeCabinet();
          break;
        case "m":
        case "M":
          engine.unlockAudio();
          engine.setMuted(!snap.muted);
          break;
        case "g":
        case "G":
          setGalleryOpen(true);
          break;
        case "1":
          engine.unlockAudio();
          engine.setCoinMode("normal");
          break;
        case "2":
          engine.unlockAudio();
          engine.setCoinMode("heavy");
          break;
        case "3":
          engine.unlockAudio();
          engine.setCoinMode("spread");
          break;
        case "4":
          engine.unlockAudio();
          engine.setCoinMode("mega");
          break;
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  return (
    <main className="relative h-[100dvh] w-screen overflow-hidden bg-[#07030f]">
      <canvas
        ref={canvasRef}
        data-testid="game-canvas"
        className="absolute inset-0 h-full w-full"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onContextMenu={(e) => e.preventDefault()}
      />

      <Hud engineRef={engineRef} onOpenGallery={() => setGalleryOpen(true)} />

      {/* 轉轉幸運輪 overlay (non-blocking) */}
      <LuckyWheel spin={luckySpin} />

      {/* floating score popups */}
      <div className="pointer-events-none absolute inset-0 z-20 overflow-hidden">
        {popups.map((p) => (
          <div key={p.id} className="popup" style={{ left: p.x, top: p.y, color: p.color }}>
            <div style={{ fontSize: p.size, fontWeight: 900 }}>{p.main}</div>
            {p.sub ? (
              <div className="font-num" style={{ fontSize: Math.max(13, Math.round(p.size * 0.46)), color: "#fff6ff", opacity: 0.95 }}>
                {p.sub}
              </div>
            ) : null}
          </div>
        ))}
      </div>

      {/* toast */}
      {toast ? (
        <div key={toast.id} className="toast z-30 text-xs sm:text-sm" style={{ top: "clamp(6.5rem, 16vh, 9.5rem)" }} data-testid="toast">
          {toast.text}
        </div>
      ) : null}

      <GalleryModal open={galleryOpen} engineRef={engineRef} onClose={() => setGalleryOpen(false)} />
    </main>
  );
}
