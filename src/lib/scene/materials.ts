import * as THREE from "three";
import { COIN_TYPES } from "@/lib/game/constants";
import {
  createBrushedMetalTexture,
  createCoinTexture,
  createGlowTexture,
  remapCoinUvs,
} from "./textures";

export interface MaterialKit {
  chrome: THREE.MeshStandardMaterial;
  darkMetal: THREE.MeshStandardMaterial;
  cabinet: THREE.MeshStandardMaterial;
  bed: THREE.MeshStandardMaterial;
  shelf: THREE.MeshStandardMaterial;
  glass: THREE.MeshPhysicalMaterial;
  neonPink: THREE.MeshBasicMaterial;
  neonCyan: THREE.MeshBasicMaterial;
  neonGold: THREE.MeshBasicMaterial;
  neonWhite: THREE.MeshBasicMaterial;
  neonPinkMats: THREE.MeshBasicMaterial[];
  neonCyanMats: THREE.MeshBasicMaterial[];
  slotRing: THREE.MeshBasicMaterial;
  slotHalo: THREE.MeshBasicMaterial;
  aimMarker: THREE.MeshBasicMaterial;
  bumper: THREE.MeshStandardMaterial;
  bumperGlow: THREE.MeshBasicMaterial;
  coin: Array<{ geometry: THREE.CylinderGeometry; material: THREE.MeshStandardMaterial }>;
  glowTexture: THREE.CanvasTexture;
  textures: THREE.Texture[];
  dispose(): void;
}

/** Neon colours are pushed above 1.0 so bloom picks them up (they are HDR emissives). */
function hdr(r: number, g: number, b: number): THREE.Color {
  return new THREE.Color(r, g, b);
}

export function buildMaterialKit(): MaterialKit {
  const textures: THREE.Texture[] = [];
  const track = <T extends THREE.Texture>(t: T): T => {
    textures.push(t);
    return t;
  };

  const bedTex = track(createBrushedMetalTexture({ base: "#5c3a9c", streak: "#d4c2ff", accent: "#8b5cff", seed: 11 }));
  const shelfTex = track(createBrushedMetalTexture({ base: "#5f7194", streak: "#e8f4ff", accent: "#35f2ff", seed: 23 }));

  const chrome = new THREE.MeshStandardMaterial({
    color: 0xd8deec,
    metalness: 1.0,
    roughness: 0.14,
    envMapIntensity: 1.45,
  });
  const darkMetal = new THREE.MeshStandardMaterial({
    color: 0x171a2b,
    metalness: 0.85,
    roughness: 0.34,
    envMapIntensity: 1.0,
  });
  const cabinet = new THREE.MeshStandardMaterial({
    color: 0x140b28,
    metalness: 0.55,
    roughness: 0.46,
    envMapIntensity: 0.9,
  });
  const bed = new THREE.MeshStandardMaterial({
    map: bedTex,
    color: 0xd8ccff,
    metalness: 0.74,
    roughness: 0.36,
    envMapIntensity: 1.2,
  });
  const shelf = new THREE.MeshStandardMaterial({
    map: shelfTex,
    color: 0xffffff,
    metalness: 0.86,
    roughness: 0.24,
    envMapIntensity: 1.35,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: 0xaee8ff,
    metalness: 0,
    roughness: 0.06,
    transmission: 0,
    transparent: true,
    opacity: 0.09,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    side: THREE.DoubleSide,
    depthWrite: false,
    envMapIntensity: 1.8,
  });

  // Neon base colours (kept as clones per strip so fever can recolour groups)
  const neonPink = new THREE.MeshBasicMaterial({ color: hdr(2.4, 0.32, 2.1), toneMapped: false });
  const neonCyan = new THREE.MeshBasicMaterial({ color: hdr(0.3, 2.1, 2.4), toneMapped: false });
  const neonGold = new THREE.MeshBasicMaterial({ color: hdr(2.6, 1.9, 0.35), toneMapped: false });
  const neonWhite = new THREE.MeshBasicMaterial({ color: hdr(2.4, 2.3, 2.6), toneMapped: false });

  const slotRing = new THREE.MeshBasicMaterial({ color: hdr(2.8, 0.4, 2.0), toneMapped: false });
  const slotHalo = new THREE.MeshBasicMaterial({
    color: hdr(1.6, 0.3, 1.2),
    toneMapped: false,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const aimMarker = new THREE.MeshBasicMaterial({ color: hdr(0.4, 2.4, 2.6), toneMapped: false });
  const bumper = new THREE.MeshStandardMaterial({
    color: 0x2a1650,
    metalness: 0.8,
    roughness: 0.3,
    emissive: 0xff2fd6,
    emissiveIntensity: 0.35,
    envMapIntensity: 1.1,
  });
  const bumperGlow = new THREE.MeshBasicMaterial({ color: hdr(2.4, 0.4, 2.2), toneMapped: false });

  // Coins: one shared geometry + atlas texture per denomination.
  const coin = COIN_TYPES.map((def) => {
    const geo = new THREE.CylinderGeometry(def.radius, def.radius, def.thickness, 30, 1, false);
    remapCoinUvs(geo);
    const tex = track(createCoinTexture(def));
    const mat = new THREE.MeshStandardMaterial({
      map: tex,
      metalness: 0.84,
      roughness: def.metal === "gold" ? 0.28 : 0.3,
      envMapIntensity: 1.55,
      color: 0xffffff,
    });
    return { geometry: geo, material: mat };
  });

  const glowTexture = track(createGlowTexture());

  return {
    chrome,
    darkMetal,
    cabinet,
    bed,
    shelf,
    glass,
    neonPink,
    neonCyan,
    neonGold,
    neonWhite,
    neonPinkMats: [],
    neonCyanMats: [],
    slotRing,
    slotHalo,
    aimMarker,
    bumper,
    bumperGlow,
    coin,
    glowTexture,
    textures,
    dispose() {
      for (const m of [chrome, darkMetal, cabinet, bed, shelf, glass, neonPink, neonCyan, neonGold, neonWhite, slotRing, slotHalo, aimMarker, bumper, bumperGlow]) {
        m.dispose();
      }
      for (const c of coin) {
        c.geometry.dispose();
        c.material.dispose();
      }
      for (const t of textures) t.dispose();
    },
  };
}
