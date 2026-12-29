import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";

export interface PostRig {
  composer: EffectComposer;
  renderPass: RenderPass;
  bloom: UnrealBloomPass;
  output: OutputPass;
  grade: ShaderPass;
  setSize(width: number, height: number): void;
  setBloom(strength: number, threshold: number): void;
  setGrade(fever: number, flash: number, time: number): void;
  dispose(): void;
}

const GradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uFever: { value: 0 },
    uFlash: { value: 0 },
    uTime: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uFever;
    uniform float uFlash;
    uniform float uTime;
    varying vec2 vUv;

    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
      // punchy neon saturation
      float sat = 1.22 + uFever * 0.1;
      c = mix(vec3(l), c, sat);
      // gentle S-curve contrast
      c = clamp(c, 0.0, 1.0);
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.26);
      // fever: magenta / cyan split tone that pulses
      float pulse = 0.55 + 0.45 * sin(uTime * 9.0);
      vec3 hot = vec3(1.06, 0.97, 1.1);
      c *= mix(vec3(1.03, 1.0, 1.05), hot, uFever * 0.8);
      // neon rim tint at the edges while fever
      float rim = smoothstep(0.42, 0.86, length(vUv - 0.5));
      c += rim * uFever * vec3(0.12 * pulse, 0.01, 0.15 * (1.0 - pulse * 0.5));
      // cinematic vignette
      vec2 d = vUv - 0.5;
      float vig = smoothstep(0.86, 0.3, length(d * vec2(1.0, 1.07)));
      c *= mix(0.58, 1.0, vig);
      // flash on big wins / fever start
      c += uFlash * vec3(1.0, 0.86, 1.0);
      // subtle grain
      float g = fract(sin(dot(vUv * (1.0 + uTime * 0.0001), vec2(12.9898, 78.233))) * 43758.5453);
      c += (g - 0.5) * 0.016;
      gl_FragColor = vec4(c, 1.0);
    }
  `,
};

export function buildPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  opts: { quality: "high" | "low"; width: number; height: number },
): PostRig {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(1);

  const w = Math.max(2, Math.round(opts.width));
  const h = Math.max(2, Math.round(opts.height));
  composer.setSize(w, h);

  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomScale = opts.quality === "high" ? 0.5 : 0.28;
  const bloom = new UnrealBloomPass(new THREE.Vector2(w * bloomScale, h * bloomScale), 0.12, 0.25, 1.05);
  composer.addPass(bloom);

  const output = new OutputPass();
  composer.addPass(output);

  const grade = new ShaderPass(GradeShader);
  grade.renderToScreen = true;
  composer.addPass(grade);

  return {
    composer,
    renderPass,
    bloom,
    output,
    grade,
    setSize(width: number, height: number) {
      const ww = Math.max(2, Math.round(width));
      const hh = Math.max(2, Math.round(height));
      composer.setPixelRatio(1);
      composer.setSize(ww, hh);
      bloom.setSize(Math.max(2, Math.round(ww * bloomScale)), Math.max(2, Math.round(hh * bloomScale)));
    },
    setBloom(strength: number, threshold: number) {
      bloom.strength = strength;
      bloom.threshold = threshold;
    },
    setGrade(fever: number, flash: number, time: number) {
      grade.uniforms.uFever.value = fever;
      grade.uniforms.uFlash.value = flash;
      grade.uniforms.uTime.value = time;
    },
    dispose() {
      composer.dispose();
      bloom.dispose();
      renderPass.dispose();
      output.dispose();
      grade.dispose();
    },
  };
}
