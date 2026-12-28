// El momento de cine: se apagan las luces, aparece la T de metal y una voz la presenta.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { draco } from "./draco";
import C from "./cine.json";

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x: number, a: number, b: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** segundos en los que la voz dice «Tesla» y «Model Three» */
export const [SAY1, SAY2] = C.presenta.marks;
const base = import.meta.env.BASE_URL + "model-3/";

export class Film {
  root = new THREE.Group(); /** destello de cada golpe, 0..1 */ hit = 0; /** radio de la onda que sale por el suelo, o -1 */ ring = -1;
  private logo = new THREE.Group(); private mat = new THREE.MeshStandardMaterial({ color: "#d9dde2", metalness: 1, roughness: 0.2 }); private halo: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>; private flare: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;

  constructor(pm: THREE.PMREMGenerator) {
    const glow = (st: [number, number][]) => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!, r = g.createRadialGradient(128, 128, 0, 128, 128, 128); st.forEach(([p, a]) => r.addColorStop(p, `rgba(255,255,255,${a})`)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); };
    const add = (map: THREE.Texture, w: number, h: number, z: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, opacity: 0 })); m.position.set(0, 1.62, z); this.root.add(m); return m; };
    this.halo = add(glow([[0, 0.55], [0.25, 0.26], [0.6, 0.06], [1, 0]]), 13, 9, -1.4); this.flare = add(glow([[0, 1], [0.12, 0.35], [0.5, 0.06], [1, 0]]), 15, 0.16, 0.4); this.flare.material.depthTest = false;
    // focos estrechos sobre fondo oscuro: al girarlos, la luz recorre el metal
    const s = new THREE.Scene(), strip = (x: number, y: number, z: number, w: number, h: number, k: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(k, k, k * 1.04), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.add(new THREE.Mesh(new THREE.SphereGeometry(20, 24, 12), new THREE.MeshBasicMaterial({ color: "#1a1d22", side: THREE.BackSide }))); strip(-7, 3, 8, 2.2, 12, 9); strip(6, 1, 9, 0.8, 12, 7); strip(0, 11, 2, 12, 3, 7); strip(10, 0, -3, 2, 12, 10); strip(-10, -1, -4, 2, 12, 10); strip(0, -8, 5, 12, 1.5, 1.6);
    this.mat.envMap = pm.fromScene(s, 0.02).texture; this.logo.position.y = 1.62; this.logo.scale.setScalar(2.35); this.root.add(this.logo); this.root.visible = false;
  }
  async load() {
    const dr = draco(), g = await new GLTFLoader().setDRACOLoader(dr).loadAsync(base + "3d/logo.glb");
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.material = this.mat; }); this.logo.add(g.scene);
  }
  /** k: cuánto se ha hecho de noche; t: segundos de película, -1 si aún no empieza */
  update(k: number, t: number, calm: boolean) {
    this.root.visible = k > 0.1; if (!this.root.visible) { this.hit = 0; this.ring = -1; return; }
    const a = t - SAY1, b = t - SAY2, p = (x: number, d: number) => (x < 0 ? 0 : Math.min(1, x / 0.05) * Math.exp(-x / d)), lit = ss(t, 0.2, SAY1) * 0.16 + ss(a, 0, 0.12) * 0.55 + ss(b, 0, 0.15) * 0.4;
    this.hit = Math.max(p(a, 0.5) * 0.7, p(b, 0.75)); const since = b >= 0 ? b : a; this.ring = !calm && since >= 0 && since < 2.4 ? since * 6.5 : -1;
    // el barrido de luz cruza con cada palabra y después sigue muy despacio
    const go = calm ? 0 : -0.95 + 0.75 * ss(a, -0.5, 1.2) + 0.9 * ss(b, -0.3, 1.9) + Math.max(0, b) * 0.035; this.mat.envMapRotation.set(0.12 * Math.sin(t * 0.3), go, 0); this.mat.envMapIntensity = Math.max(0.12, lit + this.hit * 1.1);
    const e = 1 - (1 - cl((t - 0.1) / 6)) ** 3; this.logo.rotation.y = calm ? 0 : 0.34 * (1 - ss(t, 0.4, 3.6)) - 0.05 * Math.sin(Math.max(0, b) * 0.35); this.logo.scale.setScalar((2.2 + 0.2 * e + 0.05 * this.hit) * (0.94 + 0.06 * k)); this.logo.position.y = 1.62 - 3.3 * (1 - ss(k, 0.12, 0.92));
    this.halo.material.opacity = (0.05 * lit + 0.05 * ss(b, 0, 1) + 0.3 * this.hit) * k; this.flare.material.opacity = 0.85 * this.hit * k; this.flare.scale.x = 0.5 + 0.7 * (1 - this.hit);
  }
}
