// El nombre del coche hecho materia: miles de columnas con muelle propio.
import * as THREE from "three";
import type { Tier } from "./tier";

export type Mode = "word" | "days" | "land";
const fr = (x: number) => x - Math.floor(x);
const hash = (a: number, b: number) => fr(Math.sin(a * 127.1 + b * 311.7) * 43758.5453);
const sm = (t: number) => t * t * (3 - 2 * t);
const noise = (x: number, y: number) => { const i = Math.floor(x), j = Math.floor(y), u = sm(x - i), v = sm(y - j); const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; };
const cl = (x: number, a = 0, b = 1) => (x < a ? a : x > b ? b : x);

export class Field {
  mesh: THREE.Mesh; n: number; nx: number; nz: number;
  word = new Float32Array(0);
  mode: Mode = "word"; amp = 1; jitter = 1; wipe = 1e3; energy = 0;
  scale = 1; swap = false; ox = 0; oz = 0; days = 45; px = 1e3; pz = 0; press = 0; /** frente que levanta las letras, anillo que las recorre y altura extra */ front = 1e3; ring = -1; tall = 0; /** 0..1: las letras se hunden y queda el suelo */ sink = 0; /** fuerza del anillo */ gain = 1; /** paisaje: metros recorridos y mezcla ciudad, montes, mar */ trip = 0; kind = [1, 0, 0];
  carX = 1e3; carZ = 0;
  private h: Float32Array; private v: Float32Array; private c: Float32Array; private pos: Float32Array;
  private aH: THREE.InstancedBufferAttribute; private aC: THREE.InstancedBufferAttribute; private aP: THREE.InstancedBufferAttribute;
  u = { uS: { value: 1 }, uA: { value: new THREE.Color("#c40f1c") }, uB: { value: new THREE.Color("#b3b3b0") }, uN: { value: new THREE.Vector2(1, 1) } };
  readonly cell = 0.16;

  constructor(t: Tier) {
    this.nx = t.nx; this.nz = t.nz; this.u.uN.value.set(t.nx, t.nz); const n = (this.n = this.nx * this.nz);
    this.h = new Float32Array(n); this.v = new Float32Array(n); this.c = new Float32Array(n); this.pos = new Float32Array(n * 2);
    const base = new THREE.BoxGeometry(1, 1, 1); base.translate(0, 0.5, 0);
    // sin cara inferior
    const idx = Array.from(base.index!.array); idx.splice(18, 6);
    const g = new THREE.InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute("position", base.attributes.position); g.setAttribute("normal", base.attributes.normal);
    const uv = new Float32Array(n * 2);
    for (let j = 0, i = 0; j < this.nz; j++) for (let k = 0; k < this.nx; k++, i++) { uv[i * 2] = (k + 0.5) / this.nx; uv[i * 2 + 1] = (j + 0.5) / this.nz; }
    this.aP = new THREE.InstancedBufferAttribute(this.pos, 2); this.aH = new THREE.InstancedBufferAttribute(this.h, 1).setUsage(THREE.DynamicDrawUsage); this.aC = new THREE.InstancedBufferAttribute(this.c, 1).setUsage(THREE.DynamicDrawUsage);
    g.setAttribute("aP", this.aP); g.setAttribute("aH", this.aH); g.setAttribute("aC", this.aC); g.setAttribute("aUv", new THREE.InstancedBufferAttribute(uv, 2)); g.instanceCount = n;
    const u = this.u;
    const vs = (s: THREE.WebGLProgramParametersWithUniforms, col: boolean) => {
      Object.assign(s.uniforms, u);
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec2 aP; attribute float aH; uniform float uS; uniform vec2 uN;${col ? "attribute float aC; attribute vec2 aUv; varying float vC; varying vec2 vU; varying float vY; varying float vT;" : ""}`)
        .replace("#include <begin_vertex>", `float live = step(.012, aH); vec3 transformed = vec3(aP.x + position.x*uS*.9*live, position.y*aH - .004, aP.y + position.z*uS*.9*live);${col ? "vC=aC; vU=aUv+position.xz*.9/uN; vY=position.y; vT=normal.y;" : ""}`);
    };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.62, metalness: 0, envMapIntensity: 0.55 });
    m.onBeforeCompile = (s) => {
      vs(s, true);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uA,uB; varying float vC; varying vec2 vU; varying float vY; varying float vT;")
        .replace("vec4 diffuseColor = vec4( diffuse, opacity );", "vec3 cc = mix(uA,uB,vC); vec4 diffuseColor = vec4(cc*mix(.62,1.,smoothstep(0.,.9,vY)), opacity);");
    };
    const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = (s) => vs(s, false);
    this.mesh = new THREE.Mesh(g, m); this.mesh.customDepthMaterial = d; this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
    this.place(1, false, 0, 0); this.write("MODEL 3");
  }

  place(scale: number, swap: boolean, ox: number, oz: number) {
    if (this.scale === scale && this.swap === swap && this.ox === ox && this.oz === oz && this.pos[0]) return;
    this.scale = scale; this.swap = swap; this.ox = ox; this.oz = oz; const s = this.cell * scale * (150 / this.nx); this.u.uS.value = s;
    for (let j = 0, i = 0; j < this.nz; j++) for (let k = 0; k < this.nx; k++, i++) { const a = (k + 0.5 - this.nx / 2) * s, b = (j + 0.5 - this.nz / 2) * s; this.pos[i * 2] = ox + (swap ? b : a); this.pos[i * 2 + 1] = oz + (swap ? a : b); }
    this.aP.needsUpdate = true; this.h.fill(0); this.v.fill(0);
  }

  write(text: string, tall = 0.62) {
    const S = 6, cv = document.createElement("canvas"); cv.width = this.nx * S; cv.height = this.nz * S; const c = cv.getContext("2d", { willReadFrequently: true })!;
    c.font = '900 200px "Anybody", Impact, sans-serif'; (c as unknown as { fontStretch: string }).fontStretch = text.length < 7 ? "ultra-expanded" : "normal"; c.textBaseline = "alphabetic";
    const m = c.measureText(text || " "), w = m.actualBoundingBoxRight + m.actualBoundingBoxLeft, h = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
    const W = cv.width * 0.9, H = cv.height * tall, sx = Math.min(W / w, (H / h) * 1.7), sy = Math.min(H / h, sx * 2.6);
    c.setTransform(sx, 0, 0, sy, cv.width / 2 - (w * sx) / 2 + m.actualBoundingBoxLeft * sx, cv.height / 2 + (h * sy) / 2 - m.actualBoundingBoxDescent * sy); c.fillText(text, 0, 0);
    const d = c.getImageData(0, 0, cv.width, cv.height).data, o = new Float32Array(this.n);
    for (let j = 0, i = 0; j < this.nz; j++) for (let k = 0; k < this.nx; k++, i++) { let a = 0; for (let y = 1; y < S; y += 2) for (let x = 1; x < S; x += 2) a += d[((j * S + y) * cv.width + k * S + x) * 4 + 3]; o[i] = a / 9 / 255 > 0.45 ? 1 : 0; }
    this.word = o;
  }

  /** ¿hay letra debajo? */
  over(x: number, z: number) { const s = this.u.uS.value, k = Math.floor((x - this.ox) / s + this.nx / 2), j = Math.floor((z - this.oz) / s + this.nz / 2); return k >= 0 && j >= 0 && k < this.nx && j < this.nz && this.h[j * this.nx + k] > 0.3; }
  /** golpe del puntero: empuja las columnas cercanas */
  poke(x: number, z: number, f: number) { const r = 1.5 * this.scale; for (let i = 0; i < this.n; i++) { const d = Math.hypot(this.pos[i * 2] - x, this.pos[i * 2 + 1] - z); if (d < r) this.v[i] += f * (1 - d / r) * (this.h[i] > 0.02 ? 1 : 0.35); } }

  update(dt: number, t: number) {
    const { n, pos, h, v, c, mode, amp, jitter } = this; dt = Math.min(dt, 1 / 24);
    const range = 430, W = this.nx * this.u.uS.value; let e = 0; const K = mode === "word" ? 190 : 60, D = mode === "word" ? 13 : 12;
    for (let i = 0; i < n; i++) {
      const x = pos[i * 2], z = pos[i * 2 + 1]; let y = 0, k = 0;
      if (amp > 0.001) switch (mode) {
        case "word": {
          const w = this.word[i], q = noise(x * 1.3 + t * 2.2, z * 1.3 - t * 1.7), r = hash(i, Math.floor(t * 14));
          y = w ? 0.62 + (q - 0.35) * 0.95 * jitter + (r - 0.5) * 0.2 * jitter : jitter > 0.02 ? Math.max(0, (q - 0.52) * 0.5 + (r - 0.5) * 0.06) * jitter : 0;
          if (w && this.sink > 0) y += (Math.max(0.03, (q - 0.4) * 0.4 * jitter) - y) * this.sink; if (w && this.tall > 0 && this.sink < 0.5) y *= 1 + this.tall * (0.2 + 1.35 * hash(Math.floor(x / 0.5), Math.floor(z / 0.5)));
          let crest = 0; if (this.ring >= 0) { const g = Math.abs(Math.hypot(x, z * 1.35) - this.ring); if (g < 1.1) { const b = (1 - g / 1.1) ** 2 * cl(1.25 - this.ring / 15); crest = b; y += b * (w && this.sink < 0.5 ? 0.6 : 0.22) * this.gain; } }
          if (x > this.front) y = 0; else if (x > this.front - 1.7) { const b = 1 - (this.front - x) / 1.7; y = y * (1 + 1.5 * b) + (w ? 0 : 0.5 * b); }
          k = w && this.sink < 0.5 ? 0 : 1; if (this.sink > 0.5 && crest > 0.12) k = 0; if (x > this.wipe) y = 0; else if (x > this.wipe - 1.6 && w) y *= 1 + (x - this.wipe + 1.6) * 0.5; break;
        }
        case "land": {
          // solo detrás del coche: por delante queda la calzada limpia
          if (z > -2.7) break; const X = x - this.trip, [a, b, s] = this.kind, far = cl((-z - 2.7) / 9);
          if (z > -3.1) { if (fr(X / 3.4) < 0.52) { y = 0.05; k = 1; } break; }
          if (z > -3.9) break;
          if (a > 0.01) { const fx = X / 2.5, fz = z / 2.7, q = hash(Math.floor(fx), Math.floor(fz)); if (fr(fx) > 0.2 && fr(fz) > 0.2) { y += a * (0.5 + q * q * 7.5 * (0.3 + 0.7 * far)); if (hash(Math.floor(X / 0.42), i) > 0.965) k = 1; } }
          if (b > 0.01) { const q = noise(X * 0.11, z * 0.15 + 4), m = 1 - Math.abs(noise(X * 0.2 + 7, z * 0.2) - 0.5) * 2; y += b * (0.1 + far * (q * q * 5.4 + m * 1.1)); }
          if (s > 0.01) { const q = Math.sin(X * 0.55 + z * 0.3 + t * 1.3 + noise(X * 0.15, z * 0.18) * 4) * 0.5 + 0.5; y += s * (0.1 + q * q * 0.85 + noise(X * 0.5 + t * 0.6, z * 0.5) * 0.2); }
          if (b + s > 0.5) k = 0; break;
        }
        case "days": {
          const f = (x - this.ox) / W + 0.5, day = Math.floor(f * 31), in_ = fr(f * 31), left = this.days > 0 ? Math.floor(range / this.days) : 99, since = left > 0 ? day % left : 0, km = Math.max(0, range - since * this.days);
          const row = Math.abs(z - this.oz) < 1.1; if (row && in_ > 0.14 && in_ < 0.86) { y = 0.08 + (km / range) * 2.6; k = since === 0 ? 1 : 0.0; } break;
        }
      }
      if (this.carX < 100) { const dx = Math.max(0, Math.abs(x - this.carX) - 2.55), dz = Math.max(0, Math.abs(z - this.carZ) - 1.15), q = cl((dx + dz) / 0.7); y *= q; }
      y *= amp;
      const dp = Math.hypot(x - this.px, z - this.pz); if (dp < 1.7 && this.press > 0.01) y = (y + (mode === "word" ? 0.16 : 0) * this.press * (1 - dp / 1.7) ** 2) * (1 + this.press * (1 - dp / 1.7));
      v[i] += ((y - h[i]) * K - v[i] * D) * dt; h[i] += v[i] * dt; if (h[i] < 0) { h[i] = 0; if (v[i] < 0) v[i] *= -0.25; }
      if (y === 0 && h[i] < 0.012 && Math.abs(v[i]) < 0.05) h[i] = v[i] = 0;
      if (y > 0) c[i] += (k - c[i]) * Math.min(1, dt * 9);
      e += Math.abs(v[i]);
    }
    this.energy = e / n; this.mesh.visible = e > 0 || amp > 0.001; this.aH.needsUpdate = true; this.aC.needsUpdate = true;
  }
}
