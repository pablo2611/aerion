// Intermitentes: tira del faro, repetidor de la aleta y piloto trasero, por lado.
import * as THREE from "three";
const AMB = new THREE.Color("#ff8a12"), HZ = 0.72;
export type Side = "" | "I" | "D" | "ID";
export class Signals {
  root = new THREE.Group(); on: Side = ""; lit = 0; private t = 0; private k = { I: 0, D: 0 }; private mats: Record<"I" | "D", THREE.MeshBasicMaterial>; private meshes: { o: THREE.Object3D; s: "I" | "D" }[] = []; private halo: { s: THREE.Sprite; side: "I" | "D"; at: THREE.Vector3; dir: THREE.Vector3; size: number }[] = []; private p = new THREE.Vector3(); private q = new THREE.Vector3(); private f = new THREE.Vector3();
  constructor(src: THREE.Object3D, body: THREE.Object3D, tail?: THREE.Object3D) {
    const mk = () => new THREE.MeshBasicMaterial({ color: AMB, toneMapped: false, side: THREE.DoubleSide, transparent: true, opacity: 0 }); this.mats = { I: mk(), D: mk() };
    src.updateMatrixWorld(true); body.updateMatrixWorld(true);
    for (const o of [...src.children]) { const s = o.name.endsWith("_I") ? "I" : "D"; o.traverse((m) => { if ((m as THREE.Mesh).isMesh) { (m as THREE.Mesh).material = this.mats[s]; m.renderOrder = 3; } }); this.meshes.push({ o, s }); body.add(o); if (o.name.startsWith("Luz_Tapa") && tail) { o.updateMatrixWorld(true); tail.attach(o); } }
    const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64); ([[0, "rgba(255,214,150,1)"], [0.1, "rgba(255,150,40,.75)"], [0.35, "rgba(255,120,10,.16)"], [1, "rgba(255,110,0,0)"]] as [number, string][]).forEach((s) => r.addColorStop(...s)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); const tx = new THREE.CanvasTexture(c);
    for (const side of ["I", "D"] as const) { const z = side === "I" ? 1 : -1; for (const [x, y, dz, dx, dy, size] of [[-1.98, 0.665, 0.7, -1, 0.35, 1.15], [-1.08, 0.745, 0.925, -0.15, 1, 0.42], [2.17, 0.87, 0.62, 1, 0.25, 1.05]] as const) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 7; this.root.add(s); this.halo.push({ s, side, at: new THREE.Vector3(x, y, dz * z), dir: new THREE.Vector3(dx, 0, dy * z).normalize(), size }); } }
  }
  /** devuelve true en el instante en que encienden, para el chasquido */
  update(dt: number, cam: THREE.Camera, inside: boolean, dim: number): boolean {
    const was = this.lit; this.t = this.on ? this.t + dt : 0; this.lit = this.on && this.t % HZ < HZ * 0.52 ? 1 : 0;
    for (const s of ["I", "D"] as const) { const to = this.lit && this.on.includes(s) ? 1 : 0; this.k[s] += (to - this.k[s]) * (1 - Math.exp(-dt * (to ? 30 : 16))); this.mats[s].opacity = this.k[s]; }
    this.meshes.forEach((m) => (m.o.visible = this.k[m.s] > 0.01)); this.root.updateWorldMatrix(true, false);
    for (const h of this.halo) { const k = this.k[h.side]; this.p.copy(h.at).applyMatrix4(this.root.matrixWorld); this.q.copy(cam.position).sub(this.p); const far = this.q.length(); this.f.copy(h.dir).transformDirection(this.root.matrixWorld); const e = k * Math.min(1, Math.max(0, this.q.normalize().dot(this.f) + 0.15) * 1.4) * dim; h.s.visible = !inside && e > 0.01; if (!h.s.visible) continue; h.s.position.copy(this.root.worldToLocal(this.p.addScaledVector(this.q, 0.2))); h.s.scale.setScalar(h.size * (0.65 + far * 0.05)); h.s.material.opacity = Math.min(1, e); }
    return this.lit !== was && this.on !== "";
  }
}
