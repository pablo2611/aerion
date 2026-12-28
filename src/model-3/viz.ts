// Lo que el coche ve, dibujado en su pantalla como en un Tesla: suelo claro, carriles grises, tu Model 3 y todo lo que hay alrededor en gris.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { draco } from "./draco";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { PlaceId } from "./world";
import type { Traffic } from "./traffic";
const base = import.meta.env.BASE_URL + "model-3/", SKY = "#f6f8fa";
/** hueco de la pantalla que ocupa, en sus 1200 x 728 puntos */
export const HOLE = { x: 0, y: 176, w: 424, h: 484 };

export class Viz {
  rt: THREE.WebGLRenderTarget; ready = false; /** ya hay imagen que enseñar */ drawn = false; private scene = new THREE.Scene(); private cam = new THREE.PerspectiveCamera(31, HOLE.w / HOLE.h, 1, 200); private me = new THREE.Group(); private paint = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.05, side: THREE.DoubleSide }); private tail = new THREE.MeshBasicMaterial({ color: "#a01018", side: THREE.DoubleSide });
  private road = new THREE.Group(); private dash!: THREE.Mesh; private solid: THREE.Mesh[] = []; private zebra = new THREE.Group(); private blinkI: THREE.Mesh; private blinkD: THREE.Mesh; private place = ""; private twins: { a: THREE.InstancedMesh; b: THREE.InstancedMesh }[] = []; private path: THREE.Mesh; private zoom = 0;

  constructor(w: number) {
    this.rt = new THREE.WebGLRenderTarget(w, Math.round((w * HOLE.h) / HOLE.w), { type: THREE.HalfFloatType, samples: 4, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.rt.texture.anisotropy = 8;
    const s = this.scene; s.background = new THREE.Color(SKY); s.fog = new THREE.Fog(SKY, 26, 74); s.add(new THREE.HemisphereLight("#ffffff", "#c4c8ce", 2.1), this.me, this.road); const d = new THREE.DirectionalLight("#ffffff", 1.9); d.position.set(5, 9, 5); s.add(d);
    this.road.add(this.zebra); const f = new THREE.MeshBasicMaterial({ color: "#2f6fed", transparent: true, opacity: 0.16, depthWrite: false }); this.path = new THREE.Mesh(this.strip(0, 1.5, -62, -2.6, 0.012), f); this.road.add(this.path);
    const bl = (z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.1).rotateX(-Math.PI / 2), this.glow("255,150,30")); m.position.set(2.5, 0.05, z); m.visible = false; this.me.add(m); return m; }; this.blinkI = bl(0.95); this.blinkD = bl(-0.95);
  }
  private glow(rgb: string, a = 0.9) { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, `rgba(${rgb},${a})`); r.addColorStop(0.55, `rgba(${rgb},${a * 0.45})`); r.addColorStop(1, `rgba(${rgb},0)`); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }); }
  private strip(z: number, w: number, a: number, b: number, y = 0.01) { return new THREE.PlaneGeometry(b - a, w).rotateX(-Math.PI / 2).translate((a + b) / 2, y, z); }

  async load(tr: Traffic) {
    const dr = draco(), g = await new GLTFLoader().setDRACOLoader(dr).loadAsync(base + "3d/mini.glb"); g.scene.updateMatrixWorld(true);
    // el coche propio se funde en unas pocas piezas, por material
    const S = (color: string, roughness: number, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide }), dark = S("#0d0f11", 0.28), gls = S("#14171a", 0.12, 0.2), grey = S("#8d9399", 0.45, 0.3), rub = S("#17181a", 0.8), M: Record<string, [string, THREE.Material]> = { paint: ["p", this.paint], paintring: ["p", this.paint], glass: ["g", gls], glassdark: ["g", gls], redlamp: ["r", this.tail], lenstail: ["r", this.tail], red: ["r", this.tail], tire: ["n", rub], rubber: ["n", rub], aero: ["w", grey], wheelrim: ["w", grey], chrome: ["w", grey], satin: ["w", grey], mirror: ["w", grey], diffwhite: ["w", grey], chapa: ["w", grey] };
    const by = new Map<THREE.Material, THREE.BufferGeometry[]>(); g.scene.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const k = (m.material as THREE.Material).name.replace("M3_", "").split(".")[0]; if (k === "lens" || k === "led") return; const q = m.geometry.clone().applyMatrix4(m.matrixWorld).translate(-1.45, 0, 0), e = new THREE.BufferGeometry(); for (const a of ["position", "normal"]) { const s = q.getAttribute(a), v = new Float32Array(s.count * 3); for (let i = 0; i < s.count; i++) { v[i * 3] = s.getX(i); v[i * 3 + 1] = s.getY(i); v[i * 3 + 2] = s.getZ(i); } e.setAttribute(a, new THREE.BufferAttribute(v, 3)); } e.setIndex(q.index); const mt = (M[k] ?? ["n", dark])[1]; by.set(mt, [...(by.get(mt) ?? []), e]); });
    by.forEach((l, m) => this.me.add(new THREE.Mesh(mergeGeometries(l), m))); /* tapa la junta entre el techo y la luneta */ const seam = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.96).rotateX(-Math.PI / 2).rotateZ(-0.2), gls); seam.position.set(1.29, 1.325, 0); this.me.add(seam); const sh = new THREE.Mesh(new THREE.PlaneGeometry(6, 3).rotateX(-Math.PI / 2), this.glow("40,46,54", 0.85)); sh.position.y = 0.02; this.me.add(sh);
    // los demás son los mismos que circulan por la calle: comparten posición y pose, y aquí van en gris
    const clay = S("#b3b9c0", 0.62), ink = S("#59616a", 0.35), dim = S("#7d858d", 0.7); tr.twins((k) => (/cristal/.test(k) ? ink : /negro|goma|aro/.test(k) ? dim : clay)).forEach((t) => { this.twins.push(t); t.b.frustumCulled = false; this.scene.add(t.b); }); this.ready = true;
  }
  private lay(place: PlaceId) {
    this.place = place; for (const m of this.solid) { this.road.remove(m); m.geometry.dispose(); } this.solid = []; const city = place === "ciudad", L = city ? -5.25 : -1.65, R = city ? 8.75 : 5.15, add = (c: string, g: THREE.BufferGeometry) => { const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: c })); this.road.add(m); this.solid.push(m); return m; };
    add("#e9ecef", this.strip((L + R) / 2, R - L, -110, 16, 0)); for (const z of [L + 0.12, R - 0.12]) add("#a9b0b8", this.strip(z, 0.16, -110, 16)); add("#b9bec5", this.strip(1.68, 0.1, -110, 16)); add("#b9bec5", this.strip(1.92, 0.1, -110, 16));
    const d: THREE.BufferGeometry[] = []; if (city) for (const z of [-1.75, 5.25]) for (let i = 0; i < 17; i++) d.push(this.strip(z, 0.14, -108 + i * 8, -105 + i * 8)); this.dash = add("#a9b0b8", d.length ? mergeGeometries(d) : new THREE.BufferGeometry());
    this.zebra.clear(); if (city) { const z: THREE.BufferGeometry[] = []; for (let q = L + 0.5; q < R - 0.3; q += 1) z.push(this.strip(q + 0.25, 0.5, -1.5, 1.5, 0.014)); z.push(this.strip((L + 1.75) / 2, 1.75 - L - 0.4, 3.3, 3.7, 0.014)); this.zebra.add(new THREE.Mesh(mergeGeometries(z), new THREE.MeshBasicMaterial({ color: "#fbfcfd" }))); }
  }
  /** stop: metros hasta el paso de peatones; brake: luces de freno; turn: intermitente encendido */
  render(r: THREE.WebGLRenderer, o: { place: PlaceId; dist: number; kmh: number; stop: number; color: THREE.Color; brake: number; turn: string; light: string }) {
    if (!this.ready) return; if (o.place !== this.place) this.lay(o.place); this.paint.color.copy(o.color); this.tail.color.setRGB(0.32 + 0.9 * o.brake, 0.012 + 0.02 * o.brake, 0.02 + 0.03 * o.brake); this.dash.position.x = o.dist % 8; this.zebra.visible = o.stop < 90 && o.stop > -20; this.zebra.position.x = -o.stop; this.blinkI.visible = o.turn.includes("I"); this.blinkD.visible = o.turn.includes("D");
    // el camino se acorta hasta la línea cuando toca parar
    const red = o.light !== "verde" && o.stop > 0 && o.stop < 60, len = red ? Math.max(0.05, (o.stop - 6.2) / 59.4) : 1; this.path.scale.x = len; this.path.position.x = -2.6 * (1 - len); (this.path.material as THREE.MeshBasicMaterial).color.set(red && o.stop < 26 ? "#e0453a" : "#2f6fed");
    // de lejos en carretera, más cerca al parar
    this.zoom += (Math.min(1, o.kmh / 90) - this.zoom) * 0.08; const k = this.zoom; this.cam.position.set(12.4 + 3 * k, 6.1 + 1.2 * k, 0); this.cam.lookAt(-5.2 - 4 * k, 0, 0); this.cam.updateMatrixWorld();
    for (const t of this.twins) { t.b.count = t.a.count; if (t.b.material === t.a.material) t.b.instanceColor = t.a.instanceColor; t.b.visible = t.a.visible; } const tm = r.toneMapping, au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; r.setRenderTarget(this.rt); r.clear(); r.render(this.scene, this.cam); r.setRenderTarget(null); this.drawn = true; r.toneMapping = tm; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu;
  }
}
