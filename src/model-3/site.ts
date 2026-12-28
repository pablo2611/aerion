// Dónde se carga: estación Supercharger al anochecer o garaje de casa. Modelados en Blender, con la luz horneada.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { draco } from "./draco";

const base = import.meta.env.BASE_URL + "model-3/";
export type SiteId = "estacion" | "garaje";
/** luz sobre el coche en cada sitio */
export const SITE: Record<SiteId, { sun: [number, number, number]; sunC: string; sunI: number; hemi: number; env: number; shade: number }> = {
  estacion: { sun: [0.05, 1, 0.42], sunC: "#ffe6c8", sunI: 1.5, hemi: 0.75, env: 1.5, shade: 0.5 },
  garaje: { sun: [-0.12, 1, 0.3], sunC: "#fff1dc", sunI: 1.5, hemi: 0.85, env: 1.35, shade: 0.4 },
};
/** dónde acaba cada sitio y empieza la calle, con el coche aparcado */
export const EDGE: Record<SiteId, number> = { estacion: -9.72, garaje: -5.24 };
export class Site {
  /** la calle empieza donde acaba el aparcamiento: cada mitad se recorta por este plano */
  cut = new THREE.Plane(new THREE.Vector3(1, 0, 0), 1e5);
  root = new THREE.Group(); at: Partial<Record<SiteId, THREE.Group>> = {}; private mats: THREE.MeshBasicMaterial[] = []; private sign = document.createElement("canvas"); private st = new THREE.CanvasTexture(this.sign); private name = "";
  constructor() { this.root.visible = false; this.root.position.y = -0.012; }
  async load() {
    const dr = draco(), ld = new GLTFLoader().setDRACOLoader(dr), tl = new THREE.TextureLoader();
    await Promise.all((["estacion", "garaje"] as const).map(async (k) => {
      const [g, a, b] = await Promise.all([ld.loadAsync(`${base}3d/e-${k}.glb`), tl.loadAsync(`${base}3d/e-${k}-suelo.webp`), tl.loadAsync(`${base}3d/e-${k}-resto.webp`)]), o = new THREE.Group();
      for (const t of [a, b]) { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; }
      g.scene.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) m.material = this.mat(m.name.startsWith("suelo") ? a : b); }); o.add(g.scene);
      if (k === "estacion") { o.add(this.sky(), this.board()); } o.visible = false; o.traverse((q) => q.layers.enable(1)); this.root.add(o); this.at[k] = o;
    }));
  }
  private mat(map: THREE.Texture, g = 2) { const m = new THREE.MeshBasicMaterial({ map, side: THREE.DoubleSide, fog: false, clippingPlanes: [this.cut] }); m.userData.g = g; this.mats.push(m); return m; }
  private sky() {
    // los mismos colores del cielo que alumbró el horneado
    const c = document.createElement("canvas"); c.width = 4; c.height = 512; const g = c.getContext("2d")!, l = g.createLinearGradient(0, 0, 0, 512), S = (v: number) => Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055));
    for (const [z, r, a, b] of [[1, 0.012, 0.028, 0.085], [0.45, 0.03, 0.06, 0.155], [0.18, 0.12, 0.13, 0.24], [0.06, 0.36, 0.2, 0.2], [0, 0.5, 0.22, 0.12]]) l.addColorStop(((1 - z) * 0.5), `rgb(${S(r)},${S(a)},${S(b)})`); g.fillStyle = l; g.fillRect(0, 0, 4, 512); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    const s = new THREE.SphereGeometry(600, 24, 48), p = s.attributes.position, uv = s.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, 0.5, 0.5 + p.getY(i) / 1200); const m = new THREE.Mesh(s, this.mat(t, 1)); m.renderOrder = -9; return m;
  }
  private board() { this.sign.width = 1536; this.sign.height = 64; this.st.colorSpace = THREE.SRGBColorSpace; const x = this.mat(this.st, 1.6); x.transparent = true; const m = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.192).rotateY(-Math.PI / 2), x); m.position.set(-2.925, 4.055, -0.4); return m; }
  label(n: string) { if (n === this.name) return; this.name = n; const g = this.sign.getContext("2d")!; g.clearRect(0, 0, 1536, 64); g.fillStyle = "#c40f1c"; g.font = '800 46px "Anybody"'; (g as unknown as { fontStretch: string }).fontStretch = "expanded"; g.textBaseline = "middle"; g.fillText("SUPERCHARGER", 0, 34); const w = g.measureText("SUPERCHARGER").width; g.fillStyle = "#16181b"; g.font = '600 44px "Instrument Sans"'; g.fillText(n, w + 40, 33); this.st.needsUpdate = true; }
  /** gone: metros que el coche ya se ha alejado */
  show(k: SiteId | "", dim: number, gone = 0) { this.root.position.x = Math.max(0, gone); this.cut.constant = k && gone >= 0 ? -(EDGE[k] + gone) : 1e5; this.root.visible = !!k && dim > 0.001 && !!this.at[k]; if (!this.root.visible) return; for (const n in this.at) this.at[n as SiteId]!.visible = n === k; this.mats.forEach((m) => m.color.setScalar(m.userData.g * dim)); }
}
