import * as THREE from "three";
import type { PrizeId } from "@/lib/game/catalog";
import {
  createBagTexture,
  createBunTexture,
  createMilkteaLabelTexture,
  createMinibusSignTexture,
} from "./textures";

/** Builds procedural 3D HK prize charms from shared geometries/materials. */
export interface PrizeKit {
  build(kind: PrizeId): THREE.Group;
  dispose(): void;
}

export function buildPrizeKit(): PrizeKit {
  const textures = [
    createBunTexture(),
    createBagTexture(),
    createMinibusSignTexture(),
    createMilkteaLabelTexture(),
  ];
  const materials: THREE.Material[] = [];
  const geometries: THREE.BufferGeometry[] = [];

  const mat = (m: THREE.Material) => {
    materials.push(m);
    return m;
  };
  const geo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };

  const bunTex = textures[0];
  const bagTex = textures[1];
  const signTex = textures[2];
  const teaLabelTex = textures[3];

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

  const builders: Record<PrizeId, () => THREE.Group> = {
    bun: buildBun,
    fishball: buildFishball,
    bag: buildBag,
    milktea: buildMilktea,
    cat: buildCat,
    sign: buildSign,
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
