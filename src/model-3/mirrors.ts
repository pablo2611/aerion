// Retrovisores: cada espejo tiene su cámara y enseña lo que queda detrás, con el costado del coche incluido.
import * as THREE from "three";
import type { Tier } from "./tier";
type Kind = "in" | "I" | "D"; type Item = { mesh: THREE.Mesh; kind: Kind };
export class Mirrors {
  private rt: Record<Kind, THREE.WebGLRenderTarget>; /** el coche visto en cada espejo: no se mueve, así que se guarda */ private own: Record<Kind, THREE.WebGLRenderTarget>; private seen: Partial<Record<Kind, string>> = {};
  /** la calle de atrás, una sola vista para los tres espejos: así van a la vez y en cada fotograma */ private back: THREE.WebGLRenderTarget; private eye = new THREE.PerspectiveCamera(27, 2.7, 0.4, 3000);
  /** suelo invisible: tapa los bajos del coche cuando se dibuja sin calle */ private floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ colorWrite: false }));
  private cam: Record<Kind, THREE.PerspectiveCamera>; mat: Record<Kind, THREE.ShaderMaterial>; private c = new THREE.Vector3(); private n = new THREE.Vector3(); private d = new THREE.Vector3(); private mid: Record<Kind, THREE.Vector3>; private turn = 0;
  constructor(tier: Tier, private list: Item[]) {
    const k = tier.name === "alta" ? 1 : tier.name === "media" ? 0.8 : 0.5, T = (w: number, h: number) => new THREE.WebGLRenderTarget(Math.round(w * k), Math.round(h * k), { type: THREE.HalfFloatType, samples: tier.name === "baja" ? 0 : 4 });
    this.rt = { in: T(1280, 304), I: T(720, 480), D: T(720, 480) }; this.own = { in: T(1280, 304), I: T(720, 480), D: T(720, 480) }; this.cam = { in: new THREE.PerspectiveCamera(8.4, 1280 / 304, 2.1, 3000), I: new THREE.PerspectiveCamera(19, 1.5, 0.04, 3000), D: new THREE.PerspectiveCamera(19, 1.5, 0.04, 3000) }; Object.values(this.cam).forEach((c) => c.layers.enable(1));
    const w = tier.name === "alta" ? 1296 : tier.name === "media" ? 864 : 540; this.back = new THREE.WebGLRenderTarget(w, Math.round(w / 2.7), { type: THREE.HalfFloatType, samples: tier.name === "alta" ? 4 : tier.name === "media" ? 2 : 0, depthTexture: new THREE.DepthTexture(w, Math.round(w / 2.7)) }); this.eye.layers.set(1); this.eye.layers.enable(2); this.floor.renderOrder = -99; this.floor.visible = false;
    const box = (kind: Kind) => { const b = new THREE.Box3(); list.filter((q) => q.kind === kind).forEach((q) => { q.mesh.geometry.computeBoundingBox(); b.union(q.mesh.geometry.boundingBox!); }); return b; };
    const mk = (kind: Kind) => { const b = box(kind); return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: this.rt[kind].texture }, own: { value: this.own[kind].texture }, k: { value: 0 }, back: { value: this.back.texture }, deep: { value: this.back.depthTexture }, inv: { value: new THREE.Matrix4() }, at: { value: new THREE.Vector3() }, eye: { value: new THREE.Matrix4() }, nf: { value: new THREE.Vector2(this.eye.near, this.eye.far) }, lo: { value: b.min }, hi: { value: b.max }, tint: { value: new THREE.Color(kind === "in" ? "#dfe6ea" : "#d3e0ee") } }, vertexShader: "varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      // el borde lleva un bisel fino que dobla la imagen y un filo claro
      fragmentShader: "varying vec3 p; uniform sampler2D m,own,back,deep; uniform float k; uniform mat4 inv,eye; uniform vec3 at; uniform vec2 nf;\n// este punto del espejo mira a otro sitio que la vista común: se busca a qué distancia está lo que se ve y se corrige\nvec3 street(vec2 q){ vec4 a=inv*vec4(q*2.-1.,1.,1.); vec3 d=normalize(a.xyz/a.w-at); float a0=.8,t=.8; vec2 u=q; bool hit=false; for(int i=0;i<18;i++){ vec4 c=eye*vec4(at+d*t,1.); u=c.xy/c.w*.5+.5; float z=texture2D(deep,clamp(u,.002,.998)).r, v=nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); if(c.w>v){ hit=true; break; } a0=t; t*=1.42; } if(hit) for(int i=0;i<6;i++){ float b=(a0+t)*.5; vec4 c=eye*vec4(at+d*b,1.); u=c.xy/c.w*.5+.5; float z=texture2D(deep,clamp(u,.002,.998)).r, v=nf.x*nf.y/(nf.y-z*(nf.y-nf.x)); if(c.w>v) t=b; else a0=b; } return texture2D(back,clamp(u,.002,.998)).rgb; }\nuniform vec3 lo,hi,tint; void main(){ vec2 q=(p.zy-lo.zy)/(hi.zy-lo.zy), c=q-.5; float e=max(abs(c.x),abs(c.y))*2.; float b=smoothstep(.90,1.,e); q-=c*b*.10; q=clamp(q,0.,1.); vec4 mine=texture2D(own,q)*k; vec3 col=(k>.5?street(q)*(1.-mine.a)+mine.rgb:texture2D(m,q).rgb)*tint; col=col*(1.-.35*b)+vec3(.05,.06,.07)*b; gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }); };
    this.mat = { in: mk("in"), I: mk("I"), D: mk("D") }; const mid = (kind: Kind) => box(kind).getCenter(new THREE.Vector3()); this.mid = { in: mid("in"), I: mid("I"), D: mid("D") };
  }
  /** Desde el asiento: la calle se dibuja en cada fotograma, ya en su sitio; el coche, solo cuando algo suyo cambia (look) */
  ride(r: THREE.WebGLRenderer, scene: THREE.Scene, view: THREE.PerspectiveCamera, hide: THREE.Object3D[], car: THREE.Object3D, look: string, street: THREE.Object3D[]) {
    const bg = scene.background, alpha = r.getClearAlpha(), e = this.eye; let fresh = 0; scene.background = null; if (!this.floor.parent) { scene.add(this.floor); /* street: lo que cuelga del coche pero se queda en la calle, como la luz y la sombra del suelo o el poste de carga */ street.forEach((o) => o.traverse((q) => { if (!(q as THREE.Sprite).isSprite && q.renderOrder !== 6) q.layers.enable(2); })); }
    e.position.set(0.45, 1.08, 0).applyMatrix4(car.matrixWorld); this.d.set(1, -0.05, 0).transformDirection(car.matrixWorld).add(e.position); e.lookAt(this.d); e.updateMatrixWorld(); this.shoot(r, scene, e, this.back, hide); this.pv.multiplyMatrices(e.projectionMatrix, e.matrixWorldInverse);
    for (const kind of ["in", "I", "D"] as Kind[]) {
      const old = this.seen[kind], renew = old !== look && (old === undefined || !fresh++), cam = this.aim(kind, view, true, car)!, u = this.mat[kind].uniforms; u.k.value = 1; u.at.value.copy(cam.position); u.inv.value.multiplyMatrices(cam.matrixWorld, cam.projectionMatrixInverse); u.eye.value = this.pv; if (!renew) continue;
      this.seen[kind] = look; const rest = scene.children.filter((o) => o !== car && !(o as THREE.Light).isLight).concat(street).filter((o) => o.visible); rest.forEach((o) => (o.visible = false)); this.floor.visible = true; cam.layers.set(0); r.setClearAlpha(0); this.shoot(r, scene, cam, this.own[kind], hide); r.setClearAlpha(alpha); cam.layers.enable(1); this.floor.visible = false; rest.forEach((o) => (o.visible = true));
    }
    scene.background = bg;
  }
  private pv = new THREE.Matrix4();
  /** Desde fuera: solo los exteriores que miran hacia la cámara, por turnos */
  update(r: THREE.WebGLRenderer, scene: THREE.Scene, view: THREE.PerspectiveCamera, hide: THREE.Object3D[], car: THREE.Object3D) {
    this.seen = {}; this.mat.I.uniforms.k.value = this.mat.D.uniforms.k.value = 0; if (++this.turn % 2) return; const kind: Kind = this.turn % 4 ? "I" : "D", cam = this.aim(kind, view, false, car); if (cam) this.shoot(r, scene, cam, this.rt[kind], hide);
  }
  private aim(kind: Kind, view: THREE.PerspectiveCamera, inside: boolean, car: THREE.Object3D) {
    const it = this.list.find((q) => q.kind === kind)!, cam = this.cam[kind]; it.mesh.updateWorldMatrix(true, false); this.c.copy(this.mid[kind]).applyMatrix4(it.mesh.matrixWorld);
    this.n.set(1, 0, 0).transformDirection(car.matrixWorld);
    if (kind === "in") { this.d.copy(this.c); cam.position.copy(this.c).addScaledVector(this.n, -0.62); cam.position.z += view.position.z * 0.12; cam.position.y += 0.012; this.d.addScaledVector(this.n, 2.3); this.d.y -= 0.035; cam.lookAt(this.d); }
    else {
      const s = kind === "I" ? 1 : -1; if (!inside && this.d.copy(view.position).sub(this.c).normalize().dot(this.n) < 0.12) return undefined;
      cam.position.copy(this.c).addScaledVector(this.n, 0.05); this.d.set(1, -0.035, 0.1 * s).transformDirection(car.matrixWorld);
      // visto desde fuera, el reflejo sigue a quien mira
      if (!inside) { const v = this.n.clone().multiplyScalar(2 * this.d.copy(this.c).sub(view.position).normalize().dot(this.n)); this.d.sub(v); }
      cam.lookAt(this.d.add(cam.position)); cam.fov = inside ? 19 : 26; cam.updateProjectionMatrix();
    }
    cam.updateMatrixWorld(); return cam;
  }
  private shoot(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.Camera, to: THREE.WebGLRenderTarget, hide: THREE.Object3D[]) {
    const tm = r.toneMapping, au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate, vis = hide.map((o) => o.visible); r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; hide.forEach((o) => (o.visible = false)); this.list.forEach((q) => (q.mesh.visible = false));
    r.setRenderTarget(to); r.clear(); r.render(scene, cam); r.setRenderTarget(null); this.list.forEach((q) => (q.mesh.visible = true)); hide.forEach((o, i) => (o.visible = vis[i])); r.toneMapping = tm; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu;
  }
}
