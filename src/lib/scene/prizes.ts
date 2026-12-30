import * as THREE from "three";
import type { PrizeId } from "@/lib/game/catalog";
import {
  createBagTexture,
  createBunTexture,
  createEggTartTexture,
  createMilkteaLabelTexture,
  createMinibusSignTexture,
  createTramSideTexture,
} from "./textures";
import type { ModelBank } from "./models";

/**
 * Builds procedural 3D HK prize charms from shared geometries/materials.
 * v2.1.0: 紅綠燈 / 小巴牌 / 招財底座 are upgraded with Sculta-authored `.glb` hard-surface
 * models when the ModelBank has them; the procedural builders remain as graceful fallback.
 */
export interface PrizeKit {
  build(kind: PrizeId): THREE.Group;
  dispose(): void;
}

export function buildPrizeKit(models?: ModelBank): PrizeKit {
  const textures = [
    createBunTexture(),
    createBagTexture(),
    createMinibusSignTexture(),
    createMilkteaLabelTexture(),
    createEggTartTexture(),
    createTramSideTexture(),
  ];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  const mat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const GLB_SHADOW = { castShadow: true, receiveShadow: false } as const;

  const bunTex = textures[0];
  const bagTex = textures[1];
  const signTex = textures[2];
  const teaLabelTex = textures[3];
  const tartTex = textures[4];
  const tramTex = textures[5];

  const bunMat = mat(new THREE.MeshStandardMaterial({ map: bunTex, roughness: 0.52, metalness: 0.05, emissive: 0x3a1f00, emissiveIntensity: 0.25 }));
  const butterMat = mat(new THREE.MeshStandardMaterial({ color: 0xffe066, roughness: 0.3, metalness: 0.05, emissive: 0x554000, emissiveIntensity: 0.35 }));
  const woodMat = mat(new THREE.MeshStandardMaterial({ color: 0xd2a56a, roughness: 0.8 }));
  const fishballMat = mat(new THREE.MeshStandardMaterial({ color: 0xe2a63c, roughness: 0.42, emissive: 0x3b2400, emissiveIntensity: 0.3 }));
  const bagMat = mat(new THREE.MeshStandardMaterial({ map: bagTex, roughness: 0.72 }));
  const redPlastic = mat(new THREE.MeshStandardMaterial({ color: 0xe63946, roughness: 0.55 }));
  const cupMat = mat(new THREE.MeshPhysicalMaterial({ color: 0xd7ecff, roughness: 0.08, metalness: 0, transparent: true, opacity: 0.42, clearcoat: 1 }));
  const teaMat = mat(new THREE.MeshStandardMaterial({ color: 0xca8d55, roughness: 0.35, emissive: 0x3b2208, emissiveIntensity: 0.4 }));
  const lidMat = mat(new THREE.MeshStandardMaterial({ color: 0xeef6ff, roughness: 0.2, transparent: true, opacity: 0.72 }));
  const strawMat = mat(new THREE.MeshStandardMaterial({ color: 0xff4d6d, roughness: 0.4, emissive: 0x5a0a18, emissiveIntensity: 0.4 }));
  const teaLabelMat = mat(new THREE.MeshStandardMaterial({ map: teaLabelTex, roughness: 0.5, emissive: 0x3a2208, emissiveIntensity: 0.3 }));
  const whiteMat = mat(new THREE.MeshStandardMaterial({ color: 0xfff6ea, roughness: 0.28, metalness: 0.02, emissive: 0x2b1a0a, emissiveIntensity: 0.22 }));
  const pinkMat = mat(new THREE.MeshStandardMaterial({ color: 0xff8fa3, roughness: 0.4 }));
  const blackMat = mat(new THREE.MeshStandardMaterial({ color: 0x141018, roughness: 0.3 }));
  const goldMat = mat(new THREE.MeshStandardMaterial({ color: 0xf0b52c, metalness: 0.95, roughness: 0.22, envMapIntensity: 1.4 }));
  const signFaceMat = mat(
    new THREE.MeshStandardMaterial({
      map: signTex,
      emissive: 0xffffff,
      emissiveMap: signTex,
      emissiveIntensity: 1.15,
      roughness: 0.35,
      metalness: 0.1,
    }),
  );
  const signEdgeMat = mat(new THREE.MeshStandardMaterial({ color: 0x1c2140, metalness: 0.6, roughness: 0.4 }));
  const signFootMat = mat(new THREE.MeshStandardMaterial({ color: 0x11131f, metalness: 0.7, roughness: 0.5 }));

  // ── v2.0.0 prize materials (tart / rice / traffic light / tram) ──
  const pastryMat = mat(new THREE.MeshStandardMaterial({ color: 0xc98a2e, roughness: 0.72, metalness: 0.04, emissive: 0x2a1700, emissiveIntensity: 0.25 }));
  const pastryLightMat = mat(new THREE.MeshStandardMaterial({ color: 0xe0a94a, roughness: 0.6, metalness: 0.04, emissive: 0x33200a, emissiveIntensity: 0.25 }));
  const custardMat = mat(new THREE.MeshStandardMaterial({ map: tartTex, roughness: 0.34, metalness: 0.02, emissive: 0x6b4a00, emissiveIntensity: 0.5, envMapIntensity: 1.1 }));
  const porcelainMat = mat(new THREE.MeshStandardMaterial({ color: 0xf4f8ff, roughness: 0.22, metalness: 0.05, emissive: 0x1a2230, emissiveIntensity: 0.3 }));
  const riceMat = mat(new THREE.MeshStandardMaterial({ color: 0xfffdf4, roughness: 0.55, emissive: 0x2a2620, emissiveIntensity: 0.25 }));
  const charSiuMat = mat(new THREE.MeshStandardMaterial({ color: 0xc9422c, roughness: 0.42, emissive: 0x521208, emissiveIntensity: 0.45 }));
  const yolkMat = mat(new THREE.MeshStandardMaterial({ color: 0xffb81c, roughness: 0.3, emissive: 0x6b3a00, emissiveIntensity: 0.6 }));
  const scallionMat = mat(new THREE.MeshStandardMaterial({ color: 0x3fbf5a, roughness: 0.5, emissive: 0x0b2a10, emissiveIntensity: 0.3 }));
  const bowlRimMat = mat(new THREE.MeshStandardMaterial({ color: 0x2f6fed, roughness: 0.4, emissive: 0x0a1c44, emissiveIntensity: 0.3 }));
  const lightBodyMat = mat(new THREE.MeshStandardMaterial({ color: 0x17171f, metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 }));
  const lightTrimMat = mat(new THREE.MeshStandardMaterial({ color: 0xf2c230, metalness: 0.3, roughness: 0.45, emissive: 0x4a3a00, emissiveIntensity: 0.3 }));
  const lightRedMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.35, 0.3), toneMapped: false }));
  const lightAmberMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.55, 0.28, 0.08), toneMapped: false }));
  const lightGreenMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.6, 0.9), toneMapped: false }));
  const tramSideMat = mat(
    new THREE.MeshStandardMaterial({
      map: tramTex,
      roughness: 0.42,
      metalness: 0.15,
      emissive: 0xffffff,
      emissiveMap: tramTex,
      emissiveIntensity: 0.55,
      envMapIntensity: 1.1,
    }),
  );
  const tramEndMat = mat(new THREE.MeshStandardMaterial({ color: 0x1f9a5c, roughness: 0.42, metalness: 0.2, emissive: 0x0b3a22, emissiveIntensity: 0.4 }));
  const tramRoofMat = mat(new THREE.MeshStandardMaterial({ color: 0x145c38, roughness: 0.5, metalness: 0.3 }));
  const tramLampMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.8, 2.4, 1.2), toneMapped: false }));

  const shadow = (obj: THREE.Object3D) => {
    obj.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = false;
      }
    });
  };

  function buildBun(): THREE.Group {
    const g = new THREE.Group();
    const dome = new THREE.Mesh(geo(new THREE.SphereGeometry(0.3, 28, 18)), bunMat);
    dome.scale.set(1, 0.62, 1);
    g.add(dome);
    const butter = new THREE.Mesh(geo(new THREE.BoxGeometry(0.15, 0.055, 0.23)), butterMat);
    butter.position.set(0.22, 0.0, 0.05);
    butter.rotation.z = -0.12;
    butter.rotation.y = 0.25;
    g.add(butter);
    shadow(g);
    return g;
  }

  function buildFishball(): THREE.Group {
    const g = new THREE.Group();
    const skewer = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.017, 0.017, 0.73, 8)), woodMat);
    skewer.rotation.z = Math.PI / 2;
    g.add(skewer);
    const ballGeo = geo(new THREE.SphereGeometry(0.088, 18, 14));
    [-0.24, -0.08, 0.08, 0.24].forEach((x, i) => {
      const ball = new THREE.Mesh(ballGeo, fishballMat);
      ball.position.set(x, i % 2 === 0 ? 0.012 : -0.008, 0);
      ball.scale.set(1, 1, 1);
      g.add(ball);
    });
    // a dab of curry sauce
    const sauce = new THREE.Mesh(geo(new THREE.SphereGeometry(0.05, 12, 10)), butterMat);
    sauce.position.set(0.02, 0.06, 0.03);
    sauce.scale.set(1.5, 0.35, 1.1);
    g.add(sauce);
    shadow(g);
    return g;
  }

  function buildBag(): THREE.Group {
    const g = new THREE.Group();
    const body = new THREE.Mesh(geo(new THREE.BoxGeometry(0.58, 0.43, 0.38)), bagMat);
    body.position.y = -0.015;
    g.add(body);
    const handleGeo = geo(new THREE.TorusGeometry(0.07, 0.018, 8, 16, Math.PI));
    for (const x of [-0.14, 0.14]) {
      const h = new THREE.Mesh(handleGeo, redPlastic);
      h.position.set(x, 0.2, 0.02);
      g.add(h);
    }
    const seam = new THREE.Mesh(geo(new THREE.BoxGeometry(0.6, 0.035, 0.04)), redPlastic);
    seam.position.set(0, 0.19, 0.185);
    g.add(seam);
    shadow(g);
    return g;
  }

  function buildMilktea(): THREE.Group {
    const g = new THREE.Group();
    const cup = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.155, 0.118, 0.48, 22, 1, true)), cupMat);
    cup.position.y = -0.02;
    g.add(cup);
    const tea = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.138, 0.104, 0.4, 20)), teaMat);
    tea.position.y = -0.045;
    g.add(tea);
    const lid = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.164, 0.164, 0.028, 22)), lidMat);
    lid.position.y = 0.225;
    g.add(lid);
    const straw = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.019, 0.019, 0.36, 8)), strawMat);
    straw.position.set(0.045, 0.31, 0.01);
    straw.rotation.z = -0.28;
    g.add(straw);
    const band = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.159, 0.147, 0.15, 22, 1, true)), teaLabelMat);
    band.position.y = 0.02;
    g.add(band);
    shadow(g);
    return g;
  }

  function buildCat(): THREE.Group {
    const g = new THREE.Group();
    // v2.1.0 Sculta 招財底座 (octagonal red-lacquer pedestal with gold band + inlay ring)
    const pedestal = models?.spawn("lucky-cat-pedestal", GLB_SHADOW) ?? null;
    if (pedestal) {
      pedestal.position.set(0, -0.308, 0);
      g.add(pedestal);
    }
    const body = new THREE.Mesh(geo(new THREE.SphereGeometry(0.2, 22, 16)), whiteMat);
    body.scale.set(1, 1.12, 0.86);
    body.position.y = -0.11;
    g.add(body);
    const head = new THREE.Mesh(geo(new THREE.SphereGeometry(0.155, 22, 16)), whiteMat);
    head.scale.set(1, 0.95, 0.9);
    head.position.y = 0.135;
    g.add(head);
    const earGeo = geo(new THREE.ConeGeometry(0.058, 0.1, 12));
    for (const s of [-1, 1]) {
      const ear = new THREE.Mesh(earGeo, whiteMat);
      ear.position.set(0.093 * s, 0.29, 0);
      ear.rotation.z = -0.24 * s;
      g.add(ear);
      const inner = new THREE.Mesh(earGeo, pinkMat);
      inner.scale.setScalar(0.55);
      inner.position.set(0.093 * s, 0.283, 0.03);
      inner.rotation.z = -0.24 * s;
      g.add(inner);
    }
    // collar + bell
    const collar = new THREE.Mesh(geo(new THREE.TorusGeometry(0.115, 0.022, 8, 20)), redPlastic);
    collar.rotation.x = Math.PI / 2;
    collar.position.y = 0.035;
    g.add(collar);
    const bell = new THREE.Mesh(geo(new THREE.SphereGeometry(0.036, 12, 10)), goldMat);
    bell.position.set(0, 0.008, 0.125);
    g.add(bell);
    // raised paw (maneki-neko wave)
    const arm = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.045, 0.05, 0.2, 12)), whiteMat);
    arm.position.set(0.19, 0.13, 0.06);
    arm.rotation.z = -0.5;
    g.add(arm);
    const paw = new THREE.Mesh(geo(new THREE.SphereGeometry(0.062, 14, 12)), whiteMat);
    paw.position.set(0.235, 0.235, 0.08);
    g.add(paw);
    // resting paw
    const paw2 = new THREE.Mesh(geo(new THREE.SphereGeometry(0.052, 12, 10)), whiteMat);
    paw2.position.set(-0.125, -0.09, 0.13);
    g.add(paw2);
    // koban gold coin
    const koban = new THREE.Mesh(geo(new THREE.BoxGeometry(0.1, 0.14, 0.03)), goldMat);
    koban.position.set(-0.11, -0.15, 0.16);
    koban.rotation.z = 0.2;
    g.add(koban);
    // eyes + nose + mouth
    const eyeGeo = geo(new THREE.SphereGeometry(0.016, 10, 8));
    for (const s of [-1, 1]) {
      const eye = new THREE.Mesh(eyeGeo, blackMat);
      eye.position.set(0.056 * s, 0.155, 0.132);
      g.add(eye);
    }
    const nose = new THREE.Mesh(geo(new THREE.SphereGeometry(0.014, 8, 8)), pinkMat);
    nose.position.set(0, 0.115, 0.148);
    g.add(nose);
    // stripes on forehead
    const stripe = new THREE.Mesh(geo(new THREE.BoxGeometry(0.02, 0.045, 0.01)), goldMat);
    stripe.position.set(0, 0.215, 0.13);
    g.add(stripe);
    for (const s of [-1, 1]) {
      const st = new THREE.Mesh(geo(new THREE.BoxGeometry(0.02, 0.04, 0.01)), goldMat);
      st.position.set(0.04 * s, 0.208, 0.128);
      st.rotation.z = 0.25 * s;
      g.add(st);
    }
    shadow(g);
    return g;
  }

  function buildSign(): THREE.Group {
    const g = new THREE.Group();
    const tpl = models?.spawn("minibus-sign", GLB_SHADOW) ?? null;
    if (tpl) {
      g.add(tpl);
      // 小巴牌 face texture planes seated on the recessed backing (0.49 × 0.288 window)
      const faceGeo = geo(new THREE.PlaneGeometry(0.49, 0.288));
      const front = new THREE.Mesh(faceGeo, signFaceMat);
      front.position.z = 0.0465;
      g.add(front);
      const back = new THREE.Mesh(faceGeo, signFaceMat);
      back.position.z = -0.0465;
      back.rotation.y = Math.PI;
      g.add(back);
      // pink neon tube seated in the bezel's milled ring channel (front + back)
      const rimMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 0.35, 1.3), toneMapped: false }));
      const rimH = geo(new THREE.BoxGeometry(0.582, 0.022, 0.028));
      const rimV = geo(new THREE.BoxGeometry(0.022, 0.022, 0.298));
      for (const z of [0.062, -0.062]) {
        for (const y of [-0.160, 0.160]) {
          const bar = new THREE.Mesh(rimH, rimMat);
          bar.position.set(0, y, z);
          g.add(bar);
        }
        for (const x of [-0.305, 0.305]) {
          const bar = new THREE.Mesh(rimV, rimMat);
          bar.position.set(x, 0, z);
          g.add(bar);
        }
      }
      shadow(g);
      return g;
    }
    const boardGeo = geo(new THREE.BoxGeometry(0.64, 0.37, 0.1));
    const board = new THREE.Mesh(boardGeo, [signEdgeMat, signEdgeMat, signEdgeMat, signEdgeMat, signFaceMat, signFaceMat]);
    g.add(board);
    // neon tube rim
    const rimMat = mat(new THREE.MeshBasicMaterial({ color: new THREE.Color(2.3, 0.35, 1.3), toneMapped: false }));
    const rimH = geo(new THREE.BoxGeometry(0.67, 0.024, 0.024));
    for (const y of [-0.192, 0.192]) {
      const bar = new THREE.Mesh(rimH, rimMat);
      bar.position.set(0, y, 0.055);
      g.add(bar);
    }
    const rimV = geo(new THREE.BoxGeometry(0.024, 0.4, 0.024));
    for (const x of [-0.332, 0.332]) {
      const bar = new THREE.Mesh(rimV, rimMat);
      bar.position.set(x, 0, 0.055);
      g.add(bar);
    }
    const foot = new THREE.Mesh(geo(new THREE.BoxGeometry(0.3, 0.03, 0.14)), signFootMat);
    foot.position.y = -0.2;
    g.add(foot);
    shadow(g);
    return g;
  }

  /* ---------------- 酥皮蛋撻 Egg Tart ---------------- */
  function buildTart(): THREE.Group {
    const g = new THREE.Group();
    // fluted pastry shell (slightly wider at the rim)
    const shell = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.23, 0.185, 0.115, 24)), pastryMat);
    shell.position.y = -0.01;
    g.add(shell);
    // crimped edge: ring of little pastry bumps
    const bumpGeo = geo(new THREE.SphereGeometry(0.046, 10, 8));
    const rimN = 16;
    for (let i = 0; i < rimN; i += 1) {
      const a = (i / rimN) * Math.PI * 2;
      const b = new THREE.Mesh(bumpGeo, i % 2 === 0 ? pastryLightMat : pastryMat);
      b.position.set(Math.cos(a) * 0.215, 0.055, Math.sin(a) * 0.215);
      b.scale.set(1, 0.72, 1);
      g.add(b);
    }
    // baked egg custard centre
    const custard = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.182, 0.182, 0.032, 24)), custardMat);
    custard.position.y = 0.05;
    g.add(custard);
    shadow(g);
    return g;
  }

  /* ---------------- 叉燒煎蛋飯 Char Siu Rice Bowl ---------------- */
  function buildRice(): THREE.Group {
    const g = new THREE.Group();
    const bowl = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.24, 0.155, 0.2, 24)), porcelainMat);
    bowl.position.y = -0.08;
    g.add(bowl);
    const foot = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.12, 0.13, 0.035, 20)), porcelainMat);
    foot.position.y = -0.185;
    g.add(foot);
    // blue rice-bowl rim stripe (茶餐廳雞公碗 vibe)
    const rim = new THREE.Mesh(geo(new THREE.TorusGeometry(0.238, 0.016, 8, 30)), bowlRimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.02;
    g.add(rim);
    // fluffy rice mound
    const rice = new THREE.Mesh(geo(new THREE.SphereGeometry(0.205, 20, 14)), riceMat);
    rice.scale.set(1, 0.52, 1);
    rice.position.y = 0.03;
    g.add(rice);
    // char siu slices fanned on one side
    const sliceGeo = geo(new THREE.BoxGeometry(0.12, 0.022, 0.062));
    for (let i = 0; i < 5; i += 1) {
      const s = new THREE.Mesh(sliceGeo, charSiuMat);
      s.position.set(-0.085 + (i % 2) * 0.014, 0.14 + i * 0.006, -0.07 + i * 0.036);
      s.rotation.y = -0.3 + i * 0.12;
      s.rotation.z = 0.12 + (i % 2) * 0.08;
      g.add(s);
    }
    // sunny-side-up fried egg on the other side
    const white = new THREE.Mesh(geo(new THREE.SphereGeometry(0.105, 16, 12)), whiteMat);
    white.scale.set(1.15, 0.22, 1.1);
    white.position.set(0.07, 0.135, 0.045);
    g.add(white);
    const yolk = new THREE.Mesh(geo(new THREE.SphereGeometry(0.052, 14, 12)), yolkMat);
    yolk.scale.set(1, 0.55, 1);
    yolk.position.set(0.075, 0.158, 0.045);
    g.add(yolk);
    // scallion sprinkles
    const scGeo = geo(new THREE.BoxGeometry(0.026, 0.012, 0.014));
    for (let i = 0; i < 4; i += 1) {
      const sc = new THREE.Mesh(scGeo, scallionMat);
      sc.position.set(0.02 + i * 0.03, 0.165 - i * 0.004, -0.03 + (i % 2) * 0.05);
      sc.rotation.y = i * 0.7;
      g.add(sc);
    }
    shadow(g);
    return g;
  }

  /* ---------------- 港式紅綠燈 HK Traffic Light ---------------- */
  function buildLight(): THREE.Group {
    const g = new THREE.Group();
    const tpl = models?.spawn("traffic-light", GLB_SHADOW) ?? null;
    if (tpl) {
      g.add(tpl);
      // HDR emissive lenses seated inside the Sculta bezel rings (front ring face at z = 0.126)
      const lensGeo2 = geo(new THREE.CylinderGeometry(0.056, 0.056, 0.014, 22));
      const glbLenses: Array<[number, THREE.Material]> = [
        [0.17, lightRedMat],
        [0.0, lightAmberMat],
        [-0.17, lightGreenMat],
      ];
      for (const [y, m] of glbLenses) {
        const lens = new THREE.Mesh(lensGeo2, m);
        lens.rotation.x = Math.PI / 2;
        lens.position.set(0, y, 0.113);
        g.add(lens);
      }
      shadow(g);
      return g;
    }
    // yellow-bordered black housing
    const frame = new THREE.Mesh(geo(new THREE.BoxGeometry(0.21, 0.56, 0.145)), lightTrimMat);
    g.add(frame);
    const body = new THREE.Mesh(geo(new THREE.BoxGeometry(0.175, 0.53, 0.16)), lightBodyMat);
    g.add(body);
    const lensGeo = geo(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 20));
    const hoodGeo = geo(new THREE.BoxGeometry(0.14, 0.022, 0.075));
    const lenses: Array<[number, THREE.Material]> = [
      [0.17, lightRedMat],
      [0.0, lightAmberMat],
      [-0.17, lightGreenMat],
    ];
    for (const [y, m] of lenses) {
      const lens = new THREE.Mesh(lensGeo, m);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(0, y, 0.085);
      g.add(lens);
      const hood = new THREE.Mesh(hoodGeo, lightBodyMat);
      hood.position.set(0, y + 0.066, 0.105);
      g.add(hood);
    }
    // small pole stub + mounting bracket
    const stub = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.026, 0.03, 0.08, 10)), lightBodyMat);
    stub.position.y = -0.32;
    g.add(stub);
    const bracket = new THREE.Mesh(geo(new THREE.BoxGeometry(0.05, 0.05, 0.05)), lightTrimMat);
    bracket.position.set(0, 0.3, 0);
    g.add(bracket);
    shadow(g);
    return g;
  }

  /* ---------------- 叮叮電車模型 HK Double-Decker Tram ---------------- */
  function buildTram(): THREE.Group {
    const g = new THREE.Group();
    // main two-deck body with painted windows on the long sides
    const body = new THREE.Mesh(
      geo(new THREE.BoxGeometry(0.62, 0.4, 0.25)),
      [tramEndMat, tramEndMat, tramRoofMat, tramRoofMat, tramSideMat, tramSideMat],
    );
    g.add(body);
    // rounded roof cap
    const roof = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.125, 0.125, 0.6, 14, 1, false, 0, Math.PI)), tramRoofMat);
    roof.rotation.z = Math.PI / 2;
    roof.rotation.y = Math.PI / 2;
    roof.scale.set(1, 1, 0.34);
    roof.position.y = 0.2;
    g.add(roof);
    // cream waist stripes
    const stripeGeo = geo(new THREE.BoxGeometry(0.625, 0.018, 0.255));
    const stripe = new THREE.Mesh(stripeGeo, butterMat);
    stripe.position.y = 0.012;
    g.add(stripe);
    // headlamp at the front
    const lamp = new THREE.Mesh(geo(new THREE.SphereGeometry(0.03, 10, 8)), tramLampMat);
    lamp.position.set(0.315, -0.08, 0);
    g.add(lamp);
    // wheels
    const wheelGeo = geo(new THREE.CylinderGeometry(0.058, 0.058, 0.03, 14));
    for (const x of [-0.19, 0.19]) {
      for (const z of [-0.115, 0.115]) {
        const w = new THREE.Mesh(wheelGeo, blackMat);
        w.rotation.x = Math.PI / 2;
        w.position.set(x, -0.222, z);
        g.add(w);
      }
    }
    // pantograph on the roof
    const arm = new THREE.Mesh(geo(new THREE.CylinderGeometry(0.008, 0.008, 0.11, 6)), goldMat);
    arm.position.set(0, 0.275, 0);
    arm.rotation.z = 0.5;
    g.add(arm);
    const bar = new THREE.Mesh(geo(new THREE.BoxGeometry(0.2, 0.012, 0.014)), goldMat);
    bar.position.set(0.03, 0.33, 0);
    g.add(bar);
    shadow(g);
    return g;
  }

  const builders: Record<PrizeId, () => THREE.Group> = {
    bun: buildBun,
    fishball: buildFishball,
    bag: buildBag,
    milktea: buildMilktea,
    cat: buildCat,
    sign: buildSign,
    tart: buildTart,
    rice: buildRice,
    light: buildLight,
    tram: buildTram,
  };

  return {
    build(kind) {
      const g = builders[kind]();
      g.userData.prize = kind;
      return g;
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
