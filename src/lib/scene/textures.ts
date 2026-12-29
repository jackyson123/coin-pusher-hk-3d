import * as THREE from "three";
import type { CoinTypeDef } from "@/lib/game/constants";

type Ctx = CanvasRenderingContext2D;

function makeCanvas(w: number, h: number): { canvas: HTMLCanvasElement; ctx: Ctx } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  return { canvas, ctx };
}

function roundRect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function toTexture(canvas: HTMLCanvasElement, opts: { srgb?: boolean; repeat?: [number, number]; anisotropy?: number } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = opts.srgb === false ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  if (opts.repeat) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(opts.repeat[0], opts.repeat[1]);
  }
  tex.anisotropy = opts.anisotropy ?? 4;
  tex.needsUpdate = true;
  return tex;
}

/* ------------------------------------------------------------------ */
/* Coins                                                               */
/* ------------------------------------------------------------------ */

const COIN_FACE_FRAC = 0.72; // face artwork occupies the top-left 72% of the texture

/**
 * Coin texture atlas: top-left square = coin face, right strip = reeded edge.
 * Geometry UVs are remapped to these regions by remapCoinUvs().
 */
export function createCoinTexture(def: CoinTypeDef): THREE.CanvasTexture {
  const S = 512;
  const { canvas, ctx } = makeCanvas(S, S);
  ctx.fillStyle = "#000";
  ctx.fillRect(0, 0, S, S);

  const F = S * COIN_FACE_FRAC; // 368.6
  const c = F / 2;
  const R = F * 0.47;

  const palette = {
    silver: { hi: "#ffffff", mid: "#d6dbe6", low: "#8d96a8", deep: "#586173", ink: "#f4f8ff", text: "#4e5665" },
    gold: { hi: "#fff6bd", mid: "#f6c236", low: "#b8811a", deep: "#6e4808", ink: "#fff3b8", text: "#6b4506" },
    bimetal: { hi: "#fff6bd", mid: "#f8c83e", low: "#bb851c", deep: "#6e4808", ink: "#fff4c8", text: "#5a3a05" },
  }[def.metal];

  // outer disc gradient
  const g = ctx.createRadialGradient(c - R * 0.35, c - R * 0.4, R * 0.1, c, c, R);
  g.addColorStop(0, palette.hi);
  g.addColorStop(0.45, palette.mid);
  g.addColorStop(0.85, palette.low);
  g.addColorStop(1, palette.deep);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.fill();

  // rim ring
  ctx.lineWidth = R * 0.055;
  ctx.strokeStyle = palette.hi;
  ctx.globalAlpha = 0.75;
  ctx.beginPath();
  ctx.arc(c, c, R * 0.94, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;
  ctx.lineWidth = R * 0.02;
  ctx.strokeStyle = palette.deep;
  ctx.beginPath();
  ctx.arc(c, c, R * 0.885, 0, Math.PI * 2);
  ctx.stroke();

  // inner plate (bimetal: silver centre on gold)
  const innerR = R * 0.76;
  const ig = ctx.createRadialGradient(c - innerR * 0.3, c - innerR * 0.35, innerR * 0.1, c, c, innerR);
  if (def.metal === "bimetal") {
    ig.addColorStop(0, "#f8fbff");
    ig.addColorStop(0.6, "#c3cad6");
    ig.addColorStop(1, "#7f8896");
  } else {
    ig.addColorStop(0, palette.hi);
    ig.addColorStop(0.55, palette.mid);
    ig.addColorStop(1, palette.low);
  }
  ctx.fillStyle = ig;
  ctx.beginPath();
  ctx.arc(c, c, innerR, 0, Math.PI * 2);
  ctx.fill();
  ctx.lineWidth = R * 0.022;
  ctx.strokeStyle = palette.deep;
  ctx.globalAlpha = 0.55;
  ctx.beginPath();
  ctx.arc(c, c, innerR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // notches around the rim (stylised scallop)
  const notchCount = def.value === 2 ? 12 : def.value === 1 ? 16 : 20;
  ctx.fillStyle = palette.deep;
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < notchCount; i += 1) {
    const a = (i / notchCount) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * R * 0.825, c + Math.sin(a) * R * 0.825, R * 0.02, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // small dot ring around the inner plate
  ctx.fillStyle = palette.hi;
  ctx.globalAlpha = 0.7;
  for (let i = 0; i < 24; i += 1) {
    const a = (i / 24) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(c + Math.cos(a) * R * 0.63, c + Math.sin(a) * R * 0.63, R * 0.014, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // embossed value
  const valueLabel = String(def.value);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const fontSize = valueLabel.length > 1 ? R * 0.78 : R * 0.95;
  ctx.font = `900 ${fontSize}px "Noto Sans HK", "Arial Black", system-ui, sans-serif`;
  ctx.fillStyle = palette.deep;
  ctx.globalAlpha = 0.7;
  ctx.fillText(valueLabel, c + R * 0.035, c + R * 0.05);
  ctx.fillStyle = palette.ink;
  ctx.globalAlpha = 0.95;
  ctx.fillText(valueLabel, c, c + R * 0.02);
  ctx.globalAlpha = 1;

  // top arc: 香港
  ctx.font = `700 ${R * 0.24}px "Noto Sans HK", system-ui, sans-serif`;
  ctx.fillStyle = palette.text;
  ctx.fillText("香 港", c, c - R * 0.56);
  // bottom arc: year
  ctx.font = `700 ${R * 0.17}px "Noto Sans HK", system-ui, sans-serif`;
  ctx.fillText("2026", c, c + R * 0.58);

  // side text left/right
  ctx.font = `700 ${R * 0.17}px "Noto Sans HK", system-ui, sans-serif`;
  ctx.save();
  ctx.translate(c - R * 0.55, c + R * 0.02);
  ctx.rotate(-Math.PI / 2);
  ctx.fillText("香港硬幣", 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(c + R * 0.55, c + R * 0.02);
  ctx.rotate(Math.PI / 2);
  ctx.fillText("HONG KONG", 0, 0);
  ctx.restore();

  // highlight sheen
  const sheen = ctx.createLinearGradient(0, 0, F, F);
  sheen.addColorStop(0, "rgba(255,255,255,0.22)");
  sheen.addColorStop(0.35, "rgba(255,255,255,0)");
  sheen.addColorStop(1, "rgba(0,0,0,0.18)");
  ctx.fillStyle = sheen;
  ctx.beginPath();
  ctx.arc(c, c, R, 0, Math.PI * 2);
  ctx.fill();

  // edge strip [0.76..0.98] u, full v
  const ex = S * 0.76;
  const ew = S * 0.22;
  const eg = ctx.createLinearGradient(ex, 0, ex + ew, 0);
  eg.addColorStop(0, palette.low);
  eg.addColorStop(0.5, palette.hi);
  eg.addColorStop(1, palette.low);
  ctx.fillStyle = eg;
  ctx.fillRect(ex, 0, ew, S);
  ctx.fillStyle = palette.deep;
  ctx.globalAlpha = 0.45;
  for (let y = 0; y < S; y += 10) {
    ctx.fillRect(ex, y, ew, 4);
  }
  ctx.globalAlpha = 1;

  const tex = toTexture(canvas, { srgb: true });
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  return tex;
}

/** Remap CylinderGeometry UVs so caps sample the face square and torso the edge strip. */
export function remapCoinUvs(geo: THREE.BufferGeometry, faceFrac = COIN_FACE_FRAC) {
  const uv = geo.getAttribute("uv") as THREE.BufferAttribute;
  const f = faceFrac;
  // Use geometry groups: group 0 = torso, 1 = top cap, 2 = bottom cap
  const index = geo.getIndex();
  if (!index) return;
  const groups = geo.groups;
  for (const grp of groups) {
    const isTorso = grp.materialIndex === 0;
    const start = grp.start;
    const end = start + grp.count;
    for (let i = start; i < end; i += 1) {
      const vi = index.getX(i);
      const u = uv.getX(vi);
      const v = uv.getY(vi);
      if (isTorso) {
        uv.setXY(vi, 0.77 + u * 0.2, v);
      } else {
        // CanvasTexture flips Y: the face was painted in the canvas top-left square,
        // which maps to u in [0, f] and v in [1 - f, 1].
        uv.setXY(vi, u * f, (1 - f) + v * f);
      }
    }
  }
  uv.needsUpdate = true;
}

/* ------------------------------------------------------------------ */
/* Surfaces                                                            */
/* ------------------------------------------------------------------ */

export function createBrushedMetalTexture(opts: {
  base: string;
  streak: string;
  accent?: string;
  size?: number;
  seed?: number;
}): THREE.CanvasTexture {
  const S = opts.size ?? 512;
  const { canvas, ctx } = makeCanvas(S, S);
  let s = opts.seed ?? 7;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, opts.base);
  g.addColorStop(1, "#05030c");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // long horizontal brushing streaks
  for (let i = 0; i < 520; i += 1) {
    const y = rnd() * S;
    const x = rnd() * S;
    const w = 60 + rnd() * 260;
    ctx.globalAlpha = 0.03 + rnd() * 0.08;
    ctx.fillStyle = rnd() > 0.45 ? opts.streak : "#000";
    ctx.fillRect(x, y, w, 1 + rnd() * 1.5);
  }
  // subtle panel seams
  ctx.globalAlpha = 0.22;
  ctx.fillStyle = "#000";
  ctx.fillRect(0, S * 0.5 - 1, S, 2);
  ctx.fillRect(S * 0.5 - 1, 0, 2, S);
  if (opts.accent) {
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = opts.accent;
    ctx.lineWidth = 3;
    ctx.strokeRect(10, 10, S - 20, S - 20);
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { srgb: true, repeat: [2, 2] });
}

export function createNeonSignTexture(opts: {
  text: string;
  sub?: string;
  color: string;
  subColor?: string;
  bg?: string;
  width?: number;
  height?: number;
  fontSize?: number;
  border?: string;
  font?: string;
}): THREE.CanvasTexture {
  const W = opts.width ?? 1024;
  const H = opts.height ?? 256;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = opts.bg ?? "#08040f";
  ctx.fillRect(0, 0, W, H);

  if (opts.border) {
    ctx.strokeStyle = opts.border;
    ctx.lineWidth = 10;
    ctx.shadowColor = opts.border;
    ctx.shadowBlur = 26;
    roundRect(ctx, 14, 14, W - 28, H - 28, 34);
    ctx.stroke();
    ctx.shadowBlur = 0;
  }

  const font = opts.font ?? `"Noto Sans HK", "Arial Black", system-ui, sans-serif`;
  const mainSize = opts.fontSize ?? Math.round(H * 0.56);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = `900 ${mainSize}px ${font}`;
  // neon glow layers
  ctx.shadowColor = opts.color;
  ctx.shadowBlur = mainSize * 0.45;
  ctx.fillStyle = opts.color;
  ctx.fillText(opts.text, W / 2, opts.sub ? H * 0.42 : H * 0.52);
  ctx.shadowBlur = mainSize * 0.16;
  ctx.fillText(opts.text, W / 2, opts.sub ? H * 0.42 : H * 0.52);
  // hot core
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = 0.82;
  ctx.fillText(opts.text, W / 2, opts.sub ? H * 0.42 : H * 0.52);
  ctx.globalAlpha = 1;

  if (opts.sub) {
    ctx.font = `800 ${Math.round(H * 0.2)}px ${font}`;
    ctx.shadowColor = opts.subColor ?? "#3df5ff";
    ctx.shadowBlur = H * 0.08;
    ctx.fillStyle = opts.subColor ?? "#3df5ff";
    ctx.fillText(opts.sub, W / 2, H * 0.8);
    ctx.shadowBlur = 0;
  }
  return toTexture(canvas, { srgb: true });
}

export function createArrowPanelTexture(): THREE.CanvasTexture {
  const W = 1024;
  const H = 306;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#07030d";
  ctx.fillRect(0, 0, W, H);

  const drawArrow = (x: number, y: number, s: number, color: string) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = color;
    ctx.shadowBlur = 24;
    ctx.strokeStyle = color;
    ctx.lineWidth = s * 0.16;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    for (let k = 0; k < 2; k += 1) {
      const oy = k * s * 0.72;
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, oy - s * 0.1);
      ctx.lineTo(0, oy + s * 0.32);
      ctx.lineTo(s * 0.42, oy - s * 0.1);
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "#ffffff";
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = s * 0.05;
    for (let k = 0; k < 2; k += 1) {
      const oy = k * s * 0.72;
      ctx.beginPath();
      ctx.moveTo(-s * 0.42, oy - s * 0.1);
      ctx.lineTo(0, oy + s * 0.32);
      ctx.lineTo(s * 0.42, oy - s * 0.1);
      ctx.stroke();
    }
    ctx.restore();
  };

  drawArrow(96, 62, 96, "#ff3df2");
  drawArrow(W - 96, 62, 96, "#35f2ff");
  drawArrow(96, 196, 84, "#35f2ff");
  drawArrow(W - 96, 196, 84, "#ff3df2");

  ctx.font = `900 58px "Noto Sans HK", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#ffe66d";
  ctx.shadowColor = "#ffb300";
  ctx.shadowBlur = 18;
  ctx.fillText("對準 FEVER 光圈・投入金幣", W / 2, 118);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#c3b3ff";
  ctx.font = `700 34px "Noto Sans HK", system-ui, sans-serif`;
  ctx.fillText("DROP · AIM · PUSH · WIN", W / 2, 206);

  return toTexture(canvas, { srgb: true });
}

export function createSidePanelTexture(chars: string, color: string): THREE.CanvasTexture {
  const W = 256;
  const H = 512;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#0a0514";
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = color;
  ctx.shadowColor = color;
  ctx.shadowBlur = 22;
  ctx.lineWidth = 8;
  roundRect(ctx, 18, 18, W - 36, H - 36, 26);
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.font = `900 150px "Noto Sans HK", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  const arr = Array.from(chars);
  const gap = H / (arr.length + 1);
  arr.forEach((ch, i) => {
    const y = gap * (i + 1);
    ctx.shadowColor = color;
    ctx.shadowBlur = 34;
    ctx.fillStyle = color;
    ctx.fillText(ch, W / 2, y);
    ctx.shadowBlur = 0;
    ctx.fillStyle = "#ffffff";
    ctx.globalAlpha = 0.78;
    ctx.fillText(ch, W / 2, y);
    ctx.globalAlpha = 1;
  });
  return toTexture(canvas, { srgb: true });
}

export function createPosterTexture(seed: number): THREE.CanvasTexture {
  const W = 256;
  const H = 384;
  const { canvas, ctx } = makeCanvas(W, H);
  const palettes = [
    ["#2a0a4a", "#ff3df2", "#35f2ff", "機舖"],
    ["#06283d", "#ffe66d", "#ff7a3d", "金運"],
    ["#1c0b33", "#7bff6d", "#ff3df2", "旺角"],
    ["#290a1a", "#35f2ff", "#ffd166", "夜遊"],
  ];
  const p = palettes[seed % palettes.length];
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, p[0]);
  g.addColorStop(1, "#04020a");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = p[1];
  ctx.lineWidth = 6;
  ctx.shadowColor = p[1];
  ctx.shadowBlur = 16;
  ctx.strokeRect(12, 12, W - 24, H - 24);
  ctx.shadowBlur = 0;
  ctx.fillStyle = p[1];
  ctx.beginPath();
  ctx.arc(W / 2, 120 + (seed % 3) * 14, 46, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = p[2];
  ctx.beginPath();
  ctx.arc(W / 2 + 26, 150 + (seed % 2) * 10, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.font = `900 74px "Noto Sans HK", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = p[2];
  ctx.shadowColor = p[2];
  ctx.shadowBlur = 18;
  ctx.fillText(p[3], W / 2, 286);
  ctx.shadowBlur = 0;
  ctx.font = `700 22px "Noto Sans HK", system-ui, sans-serif`;
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = 0.7;
  ctx.fillText(seed % 2 ? "NEON ARCADE" : "24H OPEN", W / 2, 340);
  ctx.globalAlpha = 1;
  return toTexture(canvas, { srgb: true });
}

export function createGlowTexture(): THREE.CanvasTexture {
  const S = 128;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,0.75)");
  g.addColorStop(0.6, "rgba(255,255,255,0.18)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  return toTexture(canvas, { srgb: true });
}

export function createLabelTexture(text: string, color: string, fontSize = 64): THREE.CanvasTexture {
  const W = 512;
  const H = 160;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.clearRect(0, 0, W, H);
  ctx.font = `900 ${fontSize}px "Noto Sans HK", "Arial Black", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.shadowColor = color;
  ctx.shadowBlur = 26;
  ctx.fillStyle = color;
  ctx.fillText(text, W / 2, H / 2);
  ctx.shadowBlur = 0;
  ctx.fillStyle = "#ffffff";
  ctx.globalAlpha = 0.85;
  ctx.fillText(text, W / 2, H / 2);
  return toTexture(canvas, { srgb: true });
}

/* ------------------------------------------------------------------ */
/* Prize charm textures                                                */
/* ------------------------------------------------------------------ */

export function createBunTexture(): THREE.CanvasTexture {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createLinearGradient(0, 0, S, S);
  g.addColorStop(0, "#f4c14f");
  g.addColorStop(0.5, "#e59a2c");
  g.addColorStop(1, "#b96a14");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // pineapple-bun crackle grid
  ctx.strokeStyle = "#ffe8a8";
  ctx.lineWidth = 7;
  ctx.shadowColor = "#8a4a08";
  ctx.shadowBlur = 4;
  const step = 42;
  for (let i = -S; i < S * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + S, S);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i + S, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  return toTexture(canvas, { srgb: true, repeat: [2, 1] });
}

export function createBagTexture(): THREE.CanvasTexture {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  const colors = ["#e63946", "#ffffff", "#2f6fed", "#ffffff", "#e63946", "#ffffff", "#2f6fed", "#ffffff"];
  const w = S / colors.length;
  colors.forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(i * w, 0, w + 1, S);
  });
  // woven crosshatch
  ctx.globalAlpha = 0.14;
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 1;
  for (let i = 0; i < S; i += 6) {
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(S, i);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, S);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return toTexture(canvas, { srgb: true });
}

export function createMinibusSignTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 300;
  const { canvas, ctx } = makeCanvas(W, H);
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, "#f8fbff");
  g.addColorStop(1, "#dfe8ff");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = "#1b45c9";
  ctx.lineWidth = 16;
  ctx.strokeRect(10, 10, W - 20, H - 20);

  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#1638b8";
  ctx.font = `900 118px "Noto Sans HK", "Arial Black", system-ui, sans-serif`;
  ctx.fillText("旺角", W * 0.34, H * 0.42);
  ctx.fillStyle = "#d61f2c";
  ctx.font = `900 96px "Noto Sans HK", "Arial Black", system-ui, sans-serif`;
  ctx.fillText("荃灣", W * 0.73, H * 0.42);
  ctx.fillStyle = "#1638b8";
  ctx.font = `800 34px "Arial Black", system-ui, sans-serif`;
  ctx.fillText("WANG KOK · TSUEN WAN", W / 2, H * 0.76);
  ctx.fillStyle = "#d61f2c";
  ctx.font = `900 42px "Noto Sans HK", system-ui, sans-serif`;
  ctx.fillText("公共小巴", W / 2, H * 0.93);
  // neon tube rim around the board
  ctx.strokeStyle = "#ff4d6d";
  ctx.shadowColor = "#ff4d6d";
  ctx.shadowBlur = 16;
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, W - 8, H - 8);
  ctx.shadowBlur = 0;
  return toTexture(canvas, { srgb: true });
}

export function createMilkteaLabelTexture(): THREE.CanvasTexture {
  const W = 256;
  const H = 128;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#e8c08a";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#7a4a1a";
  ctx.fillRect(0, 0, W, 18);
  ctx.fillRect(0, H - 18, W, 18);
  ctx.fillStyle = "#5a2f0a";
  ctx.font = `900 64px "Noto Sans HK", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("凍奶茶", W / 2, H / 2 + 2);
  return toTexture(canvas, { srgb: true });
}

/* ------------------------------------------------------------------ */
/* v2.0.0 prize textures: egg tart custard + double-decker tram        */
/* ------------------------------------------------------------------ */

export function createEggTartTexture(): THREE.CanvasTexture {
  const S = 256;
  const { canvas, ctx } = makeCanvas(S, S);
  const g = ctx.createRadialGradient(S / 2, S / 2, 8, S / 2, S / 2, S / 2);
  g.addColorStop(0, "#ffe27a");
  g.addColorStop(0.55, "#ffc93c");
  g.addColorStop(0.86, "#e08a1c");
  g.addColorStop(1, "#a85a10");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  // caramelised baked spots on the custard
  for (let i = 0; i < 26; i += 1) {
    const a = (i * 137.5 * Math.PI) / 180;
    const r = (((i * 37) % 100) / 100) * (S * 0.38);
    const x = S / 2 + Math.cos(a) * r;
    const y = S / 2 + Math.sin(a) * r;
    ctx.fillStyle = i % 3 === 0 ? "rgba(120,58,6,0.55)" : "rgba(160,84,12,0.35)";
    ctx.beginPath();
    ctx.ellipse(x, y, 6 + (i % 4) * 3, 4 + (i % 3) * 2, a, 0, Math.PI * 2);
    ctx.fill();
  }
  return toTexture(canvas, { srgb: true });
}

export function createTramSideTexture(): THREE.CanvasTexture {
  const W = 512;
  const H = 256;
  const { canvas, ctx } = makeCanvas(W, H);
  // classic Hong Kong tram green body
  ctx.fillStyle = "#1f9a5c";
  ctx.fillRect(0, 0, W, H);
  ctx.fillStyle = "#f4e2b0";
  ctx.fillRect(0, 0, W, 14);
  ctx.fillRect(0, H - 14, W, 14);
  // upper deck window band
  ctx.fillStyle = "#0d2a1c";
  ctx.fillRect(16, 26, W - 32, 84);
  for (let i = 0; i < 7; i += 1) {
    const wx = 24 + i * 68;
    const wg = ctx.createLinearGradient(wx, 32, wx, 104);
    wg.addColorStop(0, "#fff3b0");
    wg.addColorStop(1, "#ffb347");
    ctx.fillStyle = wg;
    roundRect(ctx, wx, 34, 58, 68, 8);
    ctx.fill();
  }
  // cream waistline
  ctx.fillStyle = "#f4e2b0";
  ctx.fillRect(0, 118, W, 12);
  // lower deck windows
  ctx.fillStyle = "#0d2a1c";
  ctx.fillRect(16, 136, W - 32, 74);
  for (let i = 0; i < 6; i += 1) {
    const wx = 26 + i * 78;
    const wg = ctx.createLinearGradient(wx, 142, wx, 204);
    wg.addColorStop(0, "#d9f6ff");
    wg.addColorStop(1, "#69c8ff");
    ctx.fillStyle = wg;
    roundRect(ctx, wx, 142, 66, 62, 6);
    ctx.fill();
  }
  // destination board + "叮叮" lettering
  ctx.fillStyle = "#0b1d14";
  roundRect(ctx, W - 130, 122, 116, 22, 4);
  ctx.fill();
  ctx.fillStyle = "#ffe066";
  ctx.font = `900 20px "Noto Sans HK", system-ui, sans-serif`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("叮叮 · 跑馬地", W - 72, 134);
  ctx.fillStyle = "#ffe066";
  ctx.font = `900 30px "Noto Sans HK", system-ui, sans-serif`;
  ctx.fillText("香港電車", 92, 134);
  return toTexture(canvas, { srgb: true });
}

export function disposeTextures(list: THREE.Texture[]) {
  for (const t of list) t.dispose();
}

/** Small pixel-art arcade screen for the background cabinets. */
export function createArcadeScreenTexture(seed: number): THREE.CanvasTexture {
  const W = 128;
  const H = 96;
  const { canvas, ctx } = makeCanvas(W, H);
  ctx.fillStyle = "#05020c";
  ctx.fillRect(0, 0, W, H);
  const palettes = [
    ["#ff3df2", "#35f2ff", "#ffe66d", "#7bff6d"],
    ["#35f2ff", "#ffe66d", "#ff7a3d", "#b07cff"],
    ["#7bff6d", "#ff3df2", "#35f2ff", "#ffe66d"],
    ["#ffe66d", "#ff7a3d", "#ff3df2", "#35f2ff"],
  ];
  const pal = palettes[seed % palettes.length];
  let s = seed * 7919 + 13;
  const rnd = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  // blocky invaders
  for (let row = 0; row < 3; row += 1) {
    for (let col = 0; col < 5; col += 1) {
      if (rnd() < 0.25) continue;
      ctx.fillStyle = pal[(row + col) % pal.length];
      const bx = 12 + col * 22;
      const by = 12 + row * 16;
      ctx.fillRect(bx, by, 12, 6);
      ctx.fillRect(bx + 3, by - 4, 6, 4);
      ctx.fillRect(bx + 1, by + 6, 2, 4);
      ctx.fillRect(bx + 9, by + 6, 2, 4);
    }
  }
  // score bars
  ctx.fillStyle = pal[2];
  ctx.fillRect(8, H - 12, 30 + rnd() * 30, 3);
  ctx.fillStyle = pal[1];
  ctx.fillRect(W - 44, H - 12, 32, 3);
  // ship
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(W / 2 - 8, H - 26, 16, 4);
  ctx.fillRect(W / 2 - 2, H - 31, 4, 5);
  return toTexture(canvas, { srgb: true });
}
