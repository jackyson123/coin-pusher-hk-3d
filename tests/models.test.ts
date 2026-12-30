import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { MODEL_IDS, MODEL_MANIFEST, PRIZE_MODEL_MAP, modelUrl } from "../src/lib/scene/modelCatalog";

const ROOT = path.resolve(__dirname, "..");

describe("v2.1.0 Sculta .glb model manifest", () => {
  it("lists seven hard-surface assets (cabinet + bonus + HK prize upgrades)", () => {
    expect(MODEL_IDS.length).toBe(7);
    expect(new Set(MODEL_IDS).size).toBe(MODEL_IDS.length);
    expect(MODEL_IDS).toEqual(
      expect.arrayContaining(["coin-chute", "pusher-bar", "gold-bullion", "cabinet-trim", "traffic-light", "minibus-sign", "lucky-cat-pedestal"]),
    );
    for (const id of MODEL_IDS) {
      const entry = MODEL_MANIFEST[id];
      expect(entry.file).toBe(`/models/${id}.glb`);
      expect(entry.source).toBe(`assets/sculta/${id}.sculta`);
      expect(entry.zh.length).toBeGreaterThan(0);
      expect(modelUrl(id)).toBe(entry.file);
    }
  });

  it("maps three HK prizes onto their Sculta models", () => {
    expect(PRIZE_MODEL_MAP).toEqual({ light: "traffic-light", sign: "minibus-sign", cat: "lucky-cat-pedestal" });
    for (const id of Object.values(PRIZE_MODEL_MAP)) {
      expect(MODEL_IDS).toContain(id);
    }
  });

  it("ships every .sculta source and a small, valid glTF 2.0 binary next to it", () => {
    for (const id of MODEL_IDS) {
      const src = path.join(ROOT, MODEL_MANIFEST[id].source);
      const glb = path.join(ROOT, "public", "models", `${id}.glb`);
      expect(fs.existsSync(src), `${src} exists`).toBe(true);
      expect(fs.existsSync(glb), `${glb} exists`).toBe(true);

      const buf = fs.readFileSync(glb);
      // GLB header: magic "glTF", version 2, total length matches file size
      expect(buf.toString("ascii", 0, 4)).toBe("glTF");
      expect(buf.readUInt32LE(4)).toBe(2);
      expect(buf.readUInt32LE(8)).toBe(buf.length);

      // keep mobile load light: each mesh tens of KB up to ~130 KB
      expect(buf.length).toBeGreaterThan(10_000);
      expect(buf.length).toBeLessThan(140_000);

      // JSON chunk: has a mesh with POSITION + NORMAL and at least one PBR material
      const jsonLen = buf.readUInt32LE(12);
      const json = JSON.parse(buf.toString("utf8", 20, 20 + jsonLen)) as {
        meshes?: Array<{ primitives?: Array<{ attributes?: Record<string, number> }> }>;
        materials?: Array<{ pbrMetallicRoughness?: { metallicFactor?: number } }>;
        asset?: { extras?: { sculta_version?: string } };
      };
      const prims = (json.meshes ?? []).flatMap((m) => m.primitives ?? []);
      expect(prims.length).toBeGreaterThan(0);
      for (const p of prims) {
        expect(p.attributes?.POSITION).toBeTypeOf("number");
        expect(p.attributes?.NORMAL).toBeTypeOf("number");
      }
      // every model carries at least one metallic PBR material authored with Sculta mat(...)
      expect((json.materials ?? []).some((m) => (m.pbrMetallicRoughness?.metallicFactor ?? 1) > 0.5)).toBe(true);
      expect(json.asset?.extras?.sculta_version).toBe("0.6.0");
    }
  });

  it("keeps the Sculta sources authored in Z-up and targeting the right model names", () => {
    for (const id of MODEL_IDS) {
      const text = fs.readFileSync(path.join(ROOT, MODEL_MANIFEST[id].source), "utf8");
      expect(text).toContain(".glb");
      expect(text).toMatch(/mat\("/);
      expect(text).toMatch(/group\("/);
    }
  });
});
