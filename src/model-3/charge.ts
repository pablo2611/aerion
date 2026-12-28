// Escena de carga: postes, manguera, tapa junto al piloto y curva de potencia.
import * as THREE from "three";
import M from "./medidas.json";

export const STATIONS = [
  { city: "Madrid", name: "Nuevos Ministerios", at: "Paseo de la Castellana, 100", n: 18, kw: 250, url: "https://www.tesla.com/es_ES/findus/location/supercharger/madridsupercharger" },
  { city: "Barcelona", name: "L’Illa Diagonal", at: "Avinguda Diagonal, 557", n: 4, kw: 150, url: "https://www.tesla.com/es_es/findus/location/supercharger/BarcelonaUrbanessupercharger" },
  { city: "Valencia", name: "Paterna", at: "Calle Leonardo da Vinci, s/n", n: 8, kw: 250, url: "https://www.tesla.com/es_ES/findus/location/supercharger/valenciaspainsupercharger" },
  { city: "Sevilla", name: "Torre Sevilla", at: "Camino de los Descubrimientos, 1", n: 16, kw: 250, url: "https://www.tesla.com/es_ES/findus/location/supercharger/sevillaessupercharger" },
  { city: "Málaga", name: "Plaza Mayor", at: "Calle Alfonso Ponce de León, 3", n: 20, kw: 250, url: "https://www.tesla.com/es_ES/findus/location/supercharger/297297" },
  { city: "Zaragoza", name: "El Cisne", at: "Autovía A-2, km 309", n: 20, kw: 250, url: "https://www.tesla.com/es_ES/findus/location/supercharger/zaragozasupercharger" },
  { city: "Burgos", name: "Autovía A-1", at: "Km 235", n: 6, kw: 150, url: "https://www.tesla.com/es_ES/findus/location/supercharger/burgossupercharger" },
  { city: "Murcia", name: "Churra", at: "Autovía A-7, km 760", n: 10, kw: 150, url: "https://www.tesla.com/es_ES/findus/location/supercharger/muricasupercharger" },
  { city: "Bogotá", name: "Centro Andino", at: "Carrera 11 # 82-71", n: 4, kw: 325, url: "https://www.tesla.com/es_CO/findus/location/supercharger/467203" },
  { city: "Medellín", name: "Unicentro", at: "Carrera 66B # 34A-76", n: 8, kw: 325, url: "https://www.tesla.com/es_CO/findus/location/supercharger/466857" },
];
export const WLTP = 430, P0 = 14, P1 = 80, CAP = 50;
/** el coche admite 170 kW y va bajando a medida que se llena; el poste también pone su límite */
export const power = (pct: number, post: number) => Math.min(post, 170 - Math.max(0, pct - 10) * (120 / 70));
/** 0 enchufe de casa, 1 cargador de pared, 2 Supercharger. En corriente alterna se pierde cerca de un 10 % */
export const HOME = [{ kw: 2.3, name: "Enchufe de casa", at: "Enchufas al llegar y sigue mientras duermes" }, { kw: 11, name: "Cargador de pared", at: "Una noche basta para salir lleno cada mañana" }] as const;
export const span = (m: number) => (m < 90 ? `${Math.round(m)} min` : `${(m / 60).toFixed(m < 600 ? 1 : 0).replace(".", ",")} h`);
export const minutes = (pct: number, post: number) => { let t = 0; for (let p = P0; p < pct; p += 0.5) t += ((0.5 / 100) * CAP * 60) / (power(p, post) * (post < 20 ? 0.9 : 1)); return t; };

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x: number, a: number, b: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const V = (a: number[]) => new THREE.Vector3(a[0], a[2], -a[1]);

export class Charge {
  root = new THREE.Group(); plugged = false; private post!: THREE.Object3D; row: THREE.InstancedMesh[] = []; private plug: THREE.Object3D; private cable: THREE.Mesh; private k = -1;
  private p0: THREE.Vector3; private p1: THREE.Vector3; private a0: THREE.Vector3; private b0: THREE.Vector3; private n = V(M.n); private q0 = new THREE.Quaternion(); private q1 = new THREE.Quaternion(); private path: THREE.CubicBezierCurve3; private end: THREE.Vector3; private axis = V(M.eje).normalize(); private red: THREE.MeshBasicMaterial;
  constructor(post: THREE.Object3D, plug: THREE.Object3D, private flap?: THREE.Object3D, private led?: THREE.MeshStandardMaterial, private home: THREE.Object3D[] = []) {
    const S = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o), red = (this.red = new THREE.MeshBasicMaterial({ color: "#ff1f2c", toneMapped: false, side: THREE.DoubleSide }));
    const mats: Record<string, THREE.Material> = { blanco: S({ color: "#dcdcda", roughness: 0.34, side: 2 }), negro: S({ color: "#17181a", roughness: 0.42, side: 2 }), brillo: S({ color: "#0a0a0b", roughness: 0.12, side: 2 }), goma: S({ color: "#1b1c1e", roughness: 0.7, side: 2 }), acero: S({ color: "#8a8c90", roughness: 0.3, metalness: 1 }), logo: S({ color: "#e8e8e6", roughness: 0.35, side: 2 }), luzroja: red };
    for (const o of [post, plug]) o.traverse((c) => { const m = c as THREE.Mesh; if (m.isMesh) { m.material = mats[(m.material as THREE.Material).name] ?? mats.negro; m.castShadow = m.receiveShadow = true; } });
    const wm: Record<string, THREE.Material> = { pared: S({ color: "#77787a", roughness: 0.9, side: 2 }), led: new THREE.MeshBasicMaterial({ color: "#3be07c", toneMapped: false, side: 2 }), gris: S({ color: "#4b4d50", roughness: 0.6, side: 2 }) }; home.forEach((o) => { o.position.set(3.232, 0, 0.75); o.visible = false; o.traverse((q) => { const m = q as THREE.Mesh; if (m.isMesh) { const n = (m.material as THREE.Material).name; m.material = wm[n] ?? mats[n] ?? mats.negro; m.castShadow = m.receiveShadow = true; } }); this.root.add(o); });
    const X = 3.62, Z = 1.32;
    // el poste del coche, y detrás tantos como puestos tiene la estación elegida
    post.position.set(X, 0, Z); this.post = post; this.root.add(post); post.updateMatrixWorld(true); const M4 = new THREE.Matrix4(); post.traverse((o) => { const m = o as THREE.Mesh; if (!m.isMesh) return; const q = new THREE.InstancedMesh(m.geometry, m.material, 8); for (let i = 0; i < 8; i++) q.setMatrixAt(i, M4.makeTranslation(0, 0, -2.9 * (i + 1)).multiply(m.matrixWorld)); q.castShadow = false; q.frustumCulled = false; this.row.push(q); }); this.row.forEach((q) => this.root.add(q));
    this.plug = plug; this.root.add(plug); this.p1 = V(M.toma).add(new THREE.Vector3(-1.45, 0, 0)).addScaledVector(this.n, 0.0175); this.p0 = new THREE.Vector3(X - 0.186, 0.6, Z); this.end = new THREE.Vector3(X - 0.16, 0.29, Z); this.a0 = this.end.clone(); this.b0 = this.p0.clone();
    const up = V(M.u), basis = (x: THREE.Vector3, y: THREE.Vector3) => new THREE.Matrix4().makeBasis(x, y, x.clone().cross(y)); this.q1.setFromRotationMatrix(basis(this.n.clone().normalize(), up.normalize())); this.q0.setFromRotationMatrix(basis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0)));
    this.path = new THREE.CubicBezierCurve3(this.p0, this.p0.clone().add(new THREE.Vector3(-0.42, 0.3, 0.3)), this.p1.clone().addScaledVector(this.n, 0.42), this.p1);
    this.cable = new THREE.Mesh(new THREE.BufferGeometry(), mats.goma); this.cable.castShadow = true; this.cable.frustumCulled = false; this.root.add(this.cable); this.root.visible = false; this.move(0);
  }
  private wall = 0; private sock = 0; private dirty = false; private e0 = new THREE.Vector3(); private h0 = new THREE.Vector3();
  private move(k: number) {
    if (Math.abs(k - this.k) < 1e-4 && !this.dirty) return; this.k = k; this.dirty = false; const p = this.plug; this.path.getPoint(k, p.position); p.quaternion.slerpQuaternions(this.q0, this.q1, ss(k, 0.05, 0.75)); p.updateMatrixWorld();
    const L = (x: number, y: number) => new THREE.Vector3(x, y, 0).applyQuaternion(p.quaternion).add(p.position), a = L(0.217, -0.13), b = L(0.221, -0.26), e = this.end, far = a.distanceTo(e), low = Math.max(0.03, 0.2 - 0.12 * far), out = e.clone().add(new THREE.Vector3(-0.16, -0.05, 0)), mid = b.clone().lerp(out, 0.55).setY(low), m2 = b.clone().lerp(out, 0.2).setY(Math.max(low + 0.08, b.y * 0.42 + low * 0.4));
    this.cable.geometry.dispose(); this.cable.geometry = new THREE.TubeGeometry(new THREE.CatmullRomCurve3([a, b, m2, mid, out, e], false, "centripetal"), 64, 0.0135, 9);
  }
  /** c: avance de la escena; n: puestos; dim: luz del sitio */
  update(c: number, t: number, still: boolean, src: number, dt: number, n: number, dim: number, wall: boolean) {
    const on = c > 0.002; this.root.visible = on; const lid = ss(c, 0.2, 0.29) * (1 - ss(c, 0.955, 0.985)); this.flap?.quaternion.setFromAxisAngle(this.axis, -1.83 * lid); if (!on) { this.plugged = false; return; }
    const w = src < 2 ? 1 : 0, k = src === 0 ? 1 : 0, s0 = this.sock, w0 = this.wall; this.wall = w; this.sock += (k - this.sock) * (w0 !== w ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(this.sock - k) < 1e-3) this.sock = k;
    if (w0 !== w || s0 !== this.sock) { this.dirty = true; this.end.copy(this.a0).lerp(this.h0.set(3.177, 0.95, 0.75).lerp(this.e0.set(3.196, 0.86, 0.75), this.sock), w); this.path.v0.copy(this.b0).lerp(this.h0.set(2.95, 0.72, 1.05), w); this.path.v1.copy(this.path.v0).add(this.h0.set(-0.42, 0.3, 0.3)); }
    this.home.forEach((o, i) => { const q = w * (i === 1 ? 1 - this.sock : i === 2 ? this.sock : wall ? 0 : 1); o.visible = q > 0.004; if (i) { o.scale.setScalar(Math.max(0.001, q)); o.position.y = (1 - Math.max(0.001, q)) * 1.05; } });
    this.post.visible = !w; this.row.forEach((q) => { q.visible = !w; q.count = Math.min(8, n - 1); });
    this.plug.visible = this.cable.visible = true; this.move(ss(c, 0.3, 0.42) * (1 - ss(c, 0.915, 0.955))); this.plugged = this.k > 0.985; this.red.color.setRGB(1.0 * dim, 0.06 * dim, 0.1 * dim);
    // blanca: lista; azul: el coche y el poste se entienden; verde: entra energía, y late más despacio según se llena
    if (this.led) { const live = c > 0.47 && c < 0.905, f = level(c); this.ph += dt * (5.2 - 3.6 * ((f - P0) / (P1 - P0))); const b = still ? 0.8 : 0.5 + 0.5 * Math.sin(this.ph); this.led.emissive.set(live ? "#22d45f" : this.plugged ? "#2467ff" : "#eef3ff"); this.led.emissiveIntensity = lid * (live ? 0.6 + 2.6 * b : this.plugged ? 1.2 + 1.6 * (Math.sin(t * 9) > 0 || still ? 1 : 0) : 1.9); const h = (this.glow ??= this.halo()), i = this.led.emissiveIntensity / 3.2; h.material.color.copy(this.led.emissive); h.material.opacity = Math.min(0.95, i); h.visible = i > 0.02; }
  }
  private ph = 0; private glow?: THREE.Sprite;
  private halo() { const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d")!, r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, "rgba(255,255,255,.95)"); r.addColorStop(0.18, "rgba(255,255,255,.5)"); r.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = r; g.fillRect(0, 0, 64, 64); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); s.position.copy(this.p1).addScaledVector(this.n, 0.09).add(new THREE.Vector3(-0.035, 0.05, 0)); s.scale.setScalar(0.3); s.renderOrder = 8; this.root.add(s); return s; }
}
export const level = (c: number) => P0 + (P1 - P0) * cl((c - 0.57) / 0.32);
