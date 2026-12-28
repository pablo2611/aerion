// Luz de los faros y pilotos: haz en el aire, mancha en el suelo y destello en la óptica.
import * as THREE from "three";

const LX = -1.98, LY = 0.69, LZ = 0.69, TX = 2.2, TY = 0.93, TZ = 0.66;
const flare = (core: string, mid: string) => {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d")!, r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  ([[0, core], [0.08, mid], [0.3, mid.replace(/[\d.]+\)$/, "0.13)")], [1, mid.replace(/[\d.]+\)$/, "0)")]] as [number, string][]).forEach((s) => r.addColorStop(...s)); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
  const l = g.createLinearGradient(0, 0, 128, 0); l.addColorStop(0, "rgba(255,255,255,0)"); l.addColorStop(0.5, mid.replace(/[\d.]+\)$/, "0.4)")); l.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = l; g.fillRect(0, 62.5, 128, 3); return new THREE.CanvasTexture(c);
};

export class Beams {
  root = new THREE.Group(); private white: THREE.Sprite[] = []; private red: THREE.Sprite[] = []; private air: THREE.ShaderMaterial; private floor: THREE.ShaderMaterial; private back: THREE.ShaderMaterial; private p = new THREE.Vector3(); private f = new THREE.Vector3(); private q = new THREE.Vector3(); private solid: THREE.Object3D[] = [];
  constructor() {
    const add = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } as const;
    this.air = new THREE.ShaderMaterial({ ...add, uniforms: { k: { value: 0 } }, vertexShader: "varying float s; varying vec3 n,v; void main(){ s=uv.y; vec4 m=modelViewMatrix*vec4(position,1.); n=normalize(normalMatrix*normal); v=normalize(-m.xyz); gl_Position=projectionMatrix*m; }", fragmentShader: "uniform float k; varying float s; varying vec3 n,v; void main(){ float e=pow(abs(dot(normalize(n),normalize(v))),1.7), d=1.-s; gl_FragColor=vec4(vec3(.86,.93,1.)*k*e*d*d*d*.17,1.); }" });
    const L = 7.5, N = 40, pos: number[] = [], uv: number[] = [], ix: number[] = []; for (let i = 0; i <= 14; i++) for (let j = 0; j <= N; j++) { const s = i / 14, a = (j / N) * 6.28319; pos.push(-L * s, Math.sin(a) * (0.045 + 0.62 * s) - 0.42 * s, Math.cos(a) * (0.09 + 1.75 * s)); uv.push(j / N, s); if (i && j) { const o = N + 1, b = i * o + j; ix.push(b, b - 1, b - o, b - 1, b - o - 1, b - o); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals();
    for (const z of [-LZ, LZ]) { const m = new THREE.Mesh(g, this.air); m.position.set(LX - 0.03, LY, z); m.rotation.y = z > 0 ? 0.03 : -0.03; m.renderOrder = 6; this.root.add(m); this.solid.push(m); }
    const vs = "varying vec2 p; void main(){ p=(vec4(position,1.)).xz; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }";
    // luz de cruce: corte alto, dos manchas que se cruzan y se apagan con la distancia
    this.floor = new THREE.ShaderMaterial({ ...add, uniforms: { k: { value: 0 } }, vertexShader: vs, fragmentShader: `uniform float k; varying vec2 p; float b(float z0){ float d=-2.0-p.x, w=.42+d*.23, z=(p.y-z0*(1.-d*.02))/w; return exp(-z*z)*smoothstep(.1,2.1,d)*exp(-d*.19)*smoothstep(15.5,8.,d); } void main(){ float d=-2.0-p.x, far=exp(-pow(p.y/(1.2+d*.36),2.))*smoothstep(.0,3.,d)*smoothstep(15.5,5.,d)*.32; gl_FragColor=vec4(vec3(.93,.96,1.)*k*((b(.69)+b(-.69))*.85+far),1.); }` });
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(16, 13).rotateX(-Math.PI / 2).translate(-9.8, 0.008, 0), this.floor);
    this.back = new THREE.ShaderMaterial({ ...add, uniforms: { k: { value: 0 } }, vertexShader: vs, fragmentShader: "uniform float k; varying vec2 p; void main(){ vec2 a=(p-vec2(2.75,.62))/vec2(.85,.75), b=(p-vec2(2.75,-.62))/vec2(.85,.75); gl_FragColor=vec4(vec3(1.,.035,.03)*k*(exp(-dot(a,a))+exp(-dot(b,b))),1.); }" });
    const bk = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 5).rotateX(-Math.PI / 2).translate(4.1, 0.008, 0), this.back); for (const m of [fl, bk]) { m.renderOrder = 1; this.root.add(m); }
    const S = (t: THREE.Texture, x: number, y: number, z: number, to: THREE.Sprite[]) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.userData.at = new THREE.Vector3(x, y, z); s.renderOrder = 7; to.push(s); this.root.add(s); }, w = flare("rgba(255,255,255,1)", "rgba(214,230,255,0.8)"), r = flare("rgba(255,150,130,1)", "rgba(255,24,28,0.75)");
    for (const z of [-1, 1]) { S(w, LX, LY, z * LZ, this.white); S(r, TX, TY, z * TZ, this.red); }
  }
  /** head y tail en 0..1; air: cuánta niebla o lluvia deja ver el haz */
  update(cam: THREE.Camera, head: number, tail: number, air: number, inside: boolean) {
    this.root.visible = head > 0.01 || tail > 0.01; if (!this.root.visible) return;
    this.air.uniforms.k.value = head * air; this.floor.uniforms.k.value = head * 0.5; this.back.uniforms.k.value = tail * 0.4; this.solid.forEach((m) => (m.visible = !inside && head * air > 0.01)); this.root.updateWorldMatrix(true, false);
    const put = (l: THREE.Sprite[], dir: number, k: number, size: number) => { this.f.set(dir, 0, 0).transformDirection(this.root.matrixWorld); for (const s of l) { this.p.copy(s.userData.at as THREE.Vector3).applyMatrix4(this.root.matrixWorld); this.q.copy(cam.position).sub(this.p); const far = this.q.length(), a = Math.max(0, this.q.normalize().dot(this.f)), e = k * Math.min(1, a * 1.5); s.visible = !inside && e > 0.01; if (!s.visible) continue; s.position.copy(s.userData.at as THREE.Vector3).addScaledVector(this.q.applyQuaternion(this.root.getWorldQuaternion(QT).invert()), 0.34); s.scale.setScalar(size * (0.5 + 0.5 * e) * (0.7 + far * 0.045)); s.material.opacity = Math.min(1, e); } };
    put(this.white, -1, head, 1.7); put(this.red, 1, tail * 0.75, 0.85);
  }
}
const QT = new THREE.Quaternion();
