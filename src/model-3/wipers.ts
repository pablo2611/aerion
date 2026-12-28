// Limpiaparabrisas: la goma se adapta a la curva del cristal en cada posición. El mismo reloj borra las gotas en el sombreador.
import * as THREE from "three";
import M from "./medidas.json";

export const T = 2.1, A = 1.2, SW = 1.44, K = 1.14;
/** eje x, eje y, ángulo de reposo, largo */
export const PIV = [[0.405, -0.6, -0.06, 0.645], [0.382, 0.0, 0.09, 0.62]] as const;

/** altura del cristal, en ejes de Blender; fuera de él sigue en línea recta */
function high(x: number, y: number) {
  y = Math.min(0.66, Math.abs(y)); const x0 = Math.max(0.385, Math.min(1.36, x)), f = (a: number) => { let s = 0, px = 1, n = 0; for (let i = 0; i < 5; i++) { let py = 1; for (let j = 0; j < 4; j++) { s += M.c[n++] * px * py; py *= y * y; } px *= a; } return s; };
  const z = f(x0); return x === x0 ? z : z + (x - x0) * 0.42;
}

export class Wipers {
  tau = A; private parts: { w: number; g: THREE.BufferGeometry; src: Float32Array }[] = []; private last = -1; passes = 0;
  constructor(groups: THREE.Object3D[], body: THREE.Object3D, mat: (n: string) => THREE.Material) {
    groups.forEach((o, w) => { for (const c of [...o.children]) { const m = c as THREE.Mesh, g = m.geometry.clone(); const p = new THREE.BufferAttribute(new Float32Array(g.attributes.position.count * 3), 3), src = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { src[i * 3] = g.attributes.position.getX(i); src[i * 3 + 1] = g.attributes.position.getY(i) * (src[i * 3] < 0.03 ? 0.5 : 1); src[i * 3 + 2] = g.attributes.position.getZ(i); } g.setAttribute("position", p); const q = new THREE.Mesh(g, mat((m.material as THREE.Material).name)); q.frustumCulled = false; body.add(q); this.parts.push({ w, g, src }); } });
    this.bend(0);
  }
  update(dt: number, on: boolean) {
    const p = this.tau; if (on) { this.tau += dt; if (this.tau >= T) { this.tau %= T; this.passes++; } } else if (this.tau < A) this.tau = Math.min(A, this.tau + dt); // siempre termina la pasada antes de parar
    if (this.tau !== p) this.bend(this.tau < A ? 0.5 - 0.5 * Math.cos((this.tau / A) * Math.PI * 2) : 0);
  }
  private bend(a: number) {
    if (Math.abs(a - this.last) < 1e-5) return; this.last = a;
    for (const { w, g, src } of this.parts) {
      const [px, py, t0] = PIV[w], th = t0 + a * SW, s = Math.sin(th), c = Math.cos(th), P = g.attributes.position as THREE.BufferAttribute, e = 0.004;
      for (let i = 0; i < P.count; i++) { const l = src[i * 3], h = src[i * 3 + 1], b = -src[i * 3 + 2], x = px + (l * s - b * c) / K, y = py + l * c + b * s, z = high(x, y), nx = -(high(x + e, y) - z) / e, ny = -(high(x, y + e) - z) / e, q = h / Math.hypot(nx, ny, 1); P.setXYZ(i, x + nx * q, z + q, -(y + ny * q)); }
      P.needsUpdate = true; g.computeVertexNormals();
    }
  }
}
