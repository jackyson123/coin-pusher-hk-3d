"use client";

import { useEffect, useState } from "react";
import type { RefObject } from "react";
import { PRIZE_CATALOG } from "@/lib/game/catalog";
import type { EngineSnapshot } from "@/lib/game/types";
import type { CoinPusherEngine } from "@/lib/scene/engine";

interface GalleryModalProps {
  open: boolean;
  engineRef: RefObject<CoinPusherEngine | null>;
  onClose: () => void;
}

export function GalleryModal({ open, engineRef, onClose }: GalleryModalProps) {
  const [snap, setSnap] = useState<EngineSnapshot | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  useEffect(() => {
    if (!open) {
      setConfirmReset(false);
      return;
    }
    const engine = engineRef.current;
    if (engine) setSnap(engine.getSnapshot());
  }, [open, engineRef]);

  if (!open) return null;

  const collected = snap?.collected;
  const kindsOwned = PRIZE_CATALOG.filter((p) => (collected?.[p.id] ?? 0) > 0).length;

  const doReset = () => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.resetSave();
    setSnap(engine.getSnapshot());
    setConfirmReset(false);
  };

  return (
    <div
      data-testid="gallery-modal"
      role="dialog"
      aria-modal="true"
      aria-label="獎品館"
      className="modal-backdrop pointer-events-auto fixed inset-0 z-40 flex items-center justify-center p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="modal-card neon-panel max-h-[92dvh] w-full max-w-3xl overflow-y-auto p-4 sm:p-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="neon-title text-xl sm:text-3xl">🏆 獎品館 · PRIZE GALLERY</h2>
            <p className="mt-1 text-[11px] text-cyan-100/70 sm:text-xs">
              將 3D 獎品推落前面「獎品出口」就自動收藏！已收藏 {kindsOwned} / {PRIZE_CATALOG.length} 款
            </p>
          </div>
          <button
            data-testid="gallery-close"
            aria-label="關閉獎品館"
            onClick={onClose}
            className="neon-chip flex h-9 w-9 shrink-0 items-center justify-center text-base font-bold sm:h-10 sm:w-10 sm:text-lg"
          >
            ✕
          </button>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2 sm:mt-4 sm:grid-cols-4 sm:gap-3">
          <div className="neon-chip px-3 py-2">
            <div className="text-[9px] font-bold tracking-[0.18em] text-cyan-200/70 sm:text-[10px]">最高分 BEST</div>
            <div className="font-num text-base font-bold text-white sm:text-xl">{(snap?.bestScore ?? 0).toLocaleString("en-US")}</div>
          </div>
          <div className="neon-chip px-3 py-2">
            <div className="text-[9px] font-bold tracking-[0.18em] text-amber-200/70 sm:text-[10px]">獎品 PRIZES</div>
            <div className="font-num text-base font-bold text-amber-200 sm:text-xl">{snap?.prizesWon ?? 0}</div>
          </div>
          <div className="neon-chip px-3 py-2">
            <div className="text-[9px] font-bold tracking-[0.18em] text-fuchsia-200/70 sm:text-[10px]">FEVER 次數</div>
            <div className="font-num text-base font-bold text-fuchsia-200 sm:text-xl">{snap?.feverCount ?? 0}</div>
          </div>
          <div className="neon-chip px-3 py-2">
            <div className="text-[9px] font-bold tracking-[0.18em] text-lime-200/70 sm:text-[10px]">推走金幣 WON</div>
            <div className="font-num text-base font-bold text-lime-200 sm:text-xl">{snap?.won ?? 0}</div>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:mt-4 sm:grid-cols-3 sm:gap-3">
          {PRIZE_CATALOG.map((p) => {
            const count = collected?.[p.id] ?? 0;
            const locked = count === 0;
            return (
              <div key={p.id} data-testid={`prize-card-${p.id}`} className={`prize-card ${locked ? "locked" : ""}`}>
                <div className="prize-emoji" aria-hidden>
                  {p.emoji}
                </div>
                <div className="mt-1 text-sm font-black text-white sm:text-base" style={{ color: locked ? undefined : p.accent }}>
                  {p.name}
                </div>
                <div className="text-[10px] tracking-wide text-white/55">{p.nameEn}</div>
                <div className="mt-1 text-[11px] text-cyan-100/75">{p.blurb}</div>
                <div className="font-num mt-1.5 text-[11px] font-bold text-amber-200 sm:text-xs">
                  {p.score.toLocaleString("en-US")} 分 · +{p.bonusCoins} 金幣
                </div>
                <div
                  className={`font-num mt-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold sm:text-[11px] ${
                    locked ? "bg-white/10 text-white/50" : "bg-fuchsia-500/25 text-fuchsia-100 shadow-[0_0_10px_rgba(255,61,242,0.35)]"
                  }`}
                >
                  {locked ? "未收藏" : `已收藏 ×${count}`}
                </div>
              </div>
            );
          })}
        </div>

        <div className="mt-4 flex flex-col items-stretch justify-between gap-2 border-t border-white/10 pt-3 sm:flex-row sm:items-center">
          <div className="text-[10px] leading-relaxed text-white/55 sm:text-[11px]">
            玩法：撳畫面／拖動瞄準投幣 → 金幣跌落移動中嘅 <span className="text-fuchsia-300">FEVER 光圈</span> 就 +25% 能量 → 儲滿
            100% 開 Fever：20 金幣雨、兩側擋牆升起、分數 ×2！「震機」可以把金幣推前，但連震會 TILT 鎖機 4 秒。
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2">
            {confirmReset ? (
              <button
                data-testid="reset-confirm"
                onClick={doReset}
                className="neon-chip border-red-400/80 px-3 py-2 text-xs font-extrabold text-red-200"
              >
                確定重置？再撳一次
              </button>
            ) : null}
            <button
              data-testid="reset-button"
              onClick={() => setConfirmReset((v) => !v)}
              className="neon-chip px-3 py-2 text-xs font-extrabold text-white/80"
            >
              {confirmReset ? "取消" : "重置存檔"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
