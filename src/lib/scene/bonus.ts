import * as THREE from "three";
import { JACKPOT } from "@/lib/game/constants";
import type { ModelBank } from "./models";
import { createLabelTexture } from "./textures";

/**
 * v2.0.0 bonus props: 霓虹扭蛋波 (Neon Gachapon Capsule), $50 巨型金磚 (Giant Gold
 * Bullion) and the moving JACKPOT 感應閘 (JACKPOT gate) that spins the Lucky Wheel.
 * v2.1.0: the bullion is the Sculta-authored `gold-bullion.glb` (trapezoid gold bar with a
 * milled top pocket) with the original box bullion kept as a graceful fallback.
 * All geoms/materials/textures are shared and disposed through BonusKit.dispose().
 */
export interface BonusKit {
  buildCapsule(): THREE.Group;
  buildBullion(): THREE.Group;
  /** Persistent moving gate added to the scene by the engine. */
  gate: THREE.Group;
  gateRingMat: THREE.MeshBasicMaterial;
  gateDiscMat: THREE.MeshBasicMaterial;
  dispose(): void;
}

export function buildBonusKit(models?: ModelBank): BonusKit {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const mat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  /* ---------------- Capsule ---------------- */
  const capTopMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xff5ad9,
      emissive: 0xff2fd6,
      emissiveIntensity: 0.95,
      roughness: 0.16,
      metalness: 0.35,
      envMapIntensity: 1.5,
    }),
  );
  const capBottomMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0x36e8ff,
      emissive: 0x18b6e0,
      emissiveIntensity: 0.9,
      roughness: 0.16,
      metalness: 0.35,
      envMapIntensity: 1.5,
      transparent: true,
      opacity: 0.94,
    }),
  );
  const capBandMat = mat(new THREE.MeshStandardMaterial({ color: 0xffe066, emissive: 0x8a6200, emissiveIntensity: 0.6, metalness: 1, roughness: 0.22, envMapIntensity: 1.6 }));
  const capCoreMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.9, 2.6, 0.9), toneMapped: false }));
  const capTopGeo = geo(new THREE.SphereGeometry(0.2, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2));
  const capBottomGeo = geo(new THREE.SphereGeometry(0.2, 22, 12, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2));
  const capBandGeo = geo(new THREE.TorusGeometry(0.2, 0.028, 10, 30));
  const capCoreGeo = geo(new THREE.SphereGeometry(0.062, 12, 10));

  /* ---------------- Bullion ---------------- */
  const goldMat = mat(
    new THREE.MeshStandardMaterial({
      color: 0xffc93c,
      metalness: 1,
      roughness: 0.15,
      emissive: 0x5a3800,
      emissiveIntensity: 0.35,
      envMapIntensity: 1.7,
    }),
  );
  const goldDarkMat = mat(new THREE.MeshStandardMaterial({ color: 0xd99a16, metalness: 1, roughness: 0.24, emissive: 0x3a2300, emissiveIntensity: 0.3, envMapIntensity: 1.5 }));
  const labelTex = createLabelTexture("$50 GOLD", "#ffd23f", 78);
  textures.push(labelTex);
  // Tone-mapped (not HDR) so the stamp reads crisply without blowing out bloom on phones.
  const goldLabelMat = mat(new THREE.MeshBasicMaterial({ map: labelTex, transparent: true, depthWrite: false, color: 0xffe9b0 }));
  const bullionBaseGeo = geo(new THREE.BoxGeometry(0.68, 0.2, 0.38));
  const bullionTopGeo = geo(new THREE.BoxGeometry(0.54, 0.07, 0.27));
  const bullionLabelGeo = geo(new THREE.PlaneGeometry(0.44, 0.125));
  // stamp fits the milled top pocket of the Sculta bullion (0.44 × 0.116 m recess)
  const bullionStampGeo = geo(new THREE.PlaneGeometry(0.42, 0.116));
  /** gold-bullion.glb is authored 0..0.266 m tall — shift so it is centred on the collider origin. */
  const BULLION_GLB_OFFSET_Y = -0.133;
  const BULLION_STAMP_Y = 0.112;

  /* ---------------- JACKPOT gate ---------------- */
  const gate = new THREE.Group();
  gate.name = "jackpot-gate";
  const gateRingMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.9, 2.1, 0.35), toneMapped: false }));
  const gateInnerMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.5, 1.6), toneMapped: false }));
  const gateDiscMat = mat(
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(1.9, 1.3, 0.18),
      toneMapped: false,
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );
  const gateRingGeo = geo(new THREE.TorusGeometry(JACKPOT.RADIUS, 0.042, 12, 44));
  const gateInnerGeo = geo(new THREE.TorusGeometry(JACKPOT.RADIUS * 0.72, 0.015, 8, 36));
  const gateDiscGeo = geo(new THREE.CircleGeometry(JACKPOT.RADIUS * 0.95, 30));
  const gateOrbGeo = geo(new THREE.SphereGeometry(0.045, 10, 8));

  const ring = new THREE.Mesh(gateRingGeo, gateRingMat);
  ring.rotation.x = Math.PI / 2;
  gate.add(ring);
  const ring2 = new THREE.Mesh(gateInnerGeo, gateInnerMat);
  ring2.rotation.x = Math.PI / 2;
  gate.add(ring2);
  const disc = new THREE.Mesh(gateDiscGeo, gateDiscMat);
  disc.rotation.x = -Math.PI / 2;
  gate.add(disc);
  for (let i = 0; i < 4; i += 1) {
    const a = (i / 4) * Math.PI * 2;
    const orb = new THREE.Mesh(gateOrbGeo, gateInnerMat);
    orb.position.set(Math.cos(a) * JACKPOT.RADIUS, 0, Math.sin(a) * JACKPOT.RADIUS);
    gate.add(orb);
  }
  const jackpotTex = createLabelTexture("JACKPOT", "#ffd23f", 82);
  textures.push(jackpotTex);
  const labelMat = mat(new THREE.SpriteMaterial({ map: jackpotTex, transparent: true, depthWrite: false, toneMapped: false }));
  const label = new THREE.Sprite(labelMat);
  label.position.set(0, 0.56, 0);
  label.scale.set(1.35, 0.42, 1);
  gate.add(label);
  gate.position.set(0, JACKPOT.Y, JACKPOT.Z);

  return {
    buildCapsule() {
      const g = new THREE.Group();
      g.name = "capsule";
      const top = new THREE.Mesh(capTopGeo, capTopMat);
      g.add(top);
      const bottom = new THREE.Mesh(capBottomGeo, capBottomMat);
      g.add(bottom);
      const band = new THREE.Mesh(capBandGeo, capBandMat);
      band.rotation.x = Math.PI / 2;
      g.add(band);
      const core = new THREE.Mesh(capCoreGeo, capCoreMat);
      g.add(core);
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          m.receiveShadow = false;
        }
      });
      return g;
    },
    buildBullion() {
      const g = new THREE.Group();
      g.name = "bullion";
      const tpl = models ? models.spawn("gold-bullion", { castShadow: true, receiveShadow: false }) : null;
      if (tpl) {
        tpl.position.y = BULLION_GLB_OFFSET_Y;
        g.add(tpl);
        const label = new THREE.Mesh(bullionStampGeo, goldLabelMat);
        label.rotation.x = -Math.PI / 2;
        label.position.set(0, BULLION_STAMP_Y, 0);
        g.add(label);
        return g;
      }
      // graceful fallback: original two-tier box bullion while the GLB loads / if it fails
      const base = new THREE.Mesh(bullionBaseGeo, goldDarkMat);
      g.add(base);
      const top = new THREE.Mesh(bullionTopGeo, goldMat);
      top.position.y = 0.125;
      g.add(top);
      const label = new THREE.Mesh(bullionLabelGeo, goldLabelMat);
      label.rotation.x = -Math.PI / 2;
      label.position.set(0, 0.162, 0);
      g.add(label);
      g.traverse((o) => {
        const m = o as THREE.Mesh;
        if (m.isMesh) {
          m.castShadow = true;
          m.receiveShadow = false;
        }
      });
      return g;
    },
    gate,
    gateRingMat,
    gateDiscMat,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
