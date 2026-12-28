// Retrovisores: cada espejo tiene su cámara y enseña lo que queda detrás, con el costado del coche incluido.
import * as THREE from "three";
import type { Tier } from "./tier";
type Kind = "in" | "I" | "D"; type Item = { mesh: THREE.Mesh; kind: Kind };
export class Mirrors {
  private rt: Record<Kind, THREE.WebGLRenderTarget>; private cam: Record<Kind, THREE.PerspectiveCamera>; mat: Record<Kind, THREE.ShaderMaterial>; private c = new THREE.Vector3(); private n = new THREE.Vector3(); private d = new THREE.Vector3(); private mid: Record<Kind, THREE.Vector3>; private turn = 0;
  constructor(tier: Tier, private list: Item[]) {
    const k = tier.name === "alta" ? 1 : tier.name === "media" ? 0.8 : 0.5, T = (w: number, h: number) => new THREE.WebGLRenderTarget(Math.round(w * k), Math.round(h * k), { type: THREE.HalfFloatType, samples: tier.name === "baja" ? 0 : 4 });
    this.rt = { in: T(1280, 304), I: T(720, 480), D: T(720, 480) }; this.cam = { in: new THREE.PerspectiveCamera(8.4, 1280 / 304, 2.1, 3000), I: new THREE.PerspectiveCamera(19, 1.5, 0.04, 3000), D: new THREE.PerspectiveCamera(19, 1.5, 0.04, 3000) }; Object.values(this.cam).forEach((c) => c.layers.enable(1));
    const box = (kind: Kind) => { const b = new THREE.Box3(); list.filter((q) => q.kind === kind).forEach((q) => { q.mesh.geometry.computeBoundingBox(); b.union(q.mesh.geometry.boundingBox!); }); return b; };
    const mk = (kind: Kind) => { const b = box(kind); return new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { m: { value: this.rt[kind].texture }, lo: { value: b.min }, hi: { value: b.max }, tint: { value: new THREE.Color(kind === "in" ? "#dfe6ea" : "#d3e0ee") } }, vertexShader: "varying vec3 p; void main(){ p=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      // el borde lleva un bisel fino que dobla la imagen y un filo claro
      fragmentShader: "varying vec3 p; uniform sampler2D m; uniform vec3 lo,hi,tint; void main(){ vec2 q=(p.zy-lo.zy)/(hi.zy-lo.zy), c=q-.5; float e=max(abs(c.x),abs(c.y))*2.; float b=smoothstep(.90,1.,e); q-=c*b*.10; vec3 col=texture2D(m,clamp(q,0.,1.)).rgb*tint; col=col*(1.-.35*b)+vec3(.05,.06,.07)*b; gl_FragColor=vec4(col,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}" }); };
    this.mat = { in: mk("in"), I: mk("I"), D: mk("D") }; const mid = (kind: Kind) => box(kind).getCenter(new THREE.Vector3()); this.mid = { in: mid("in"), I: mid("I"), D: mid("D") };
  }
  /** cada cuántos fotogramas se renueva un espejo desde el asiento */
  gap = 1;
  /** inside: desde el asiento; si no, solo los exteriores que miran hacia la cámara */
  update(r: THREE.WebGLRenderer, scene: THREE.Scene, view: THREE.PerspectiveCamera, inside: boolean, hide: THREE.Object3D[], car: THREE.Object3D) {
    const kinds: Kind[] = inside ? ["in", "I", "D"] : ["I", "D"]; this.turn++; if (this.turn % (inside ? this.gap : 2)) return; const kind = kinds[(inside ? Math.floor(this.turn / this.gap) : this.turn >> 1) % kinds.length], it = this.list.find((q) => q.kind === kind)!, cam = this.cam[kind]; it.mesh.updateWorldMatrix(true, false); this.c.copy(this.mid[kind]).applyMatrix4(it.mesh.matrixWorld);
    this.n.set(1, 0, 0).transformDirection(car.matrixWorld);
    if (kind === "in") { this.d.copy(this.c); cam.position.copy(this.c).addScaledVector(this.n, -0.62); cam.position.z += view.position.z * 0.12; cam.position.y += 0.012; this.d.addScaledVector(this.n, 2.3); this.d.y -= 0.035; cam.lookAt(this.d); }
    else {
      const s = kind === "I" ? 1 : -1; if (!inside && this.d.copy(view.position).sub(this.c).normalize().dot(this.n) < 0.12) return;
      cam.position.copy(this.c).addScaledVector(this.n, 0.05); this.d.set(1, -0.035, 0.1 * s).transformDirection(car.matrixWorld);
      // visto desde fuera, el reflejo sigue a quien mira
      if (!inside) { const v = this.n.clone().multiplyScalar(2 * this.d.copy(this.c).sub(view.position).normalize().dot(this.n)); this.d.sub(v); }
      cam.lookAt(this.d.add(cam.position)); cam.fov = inside ? 19 : 26; cam.updateProjectionMatrix();
    }
    const tm = r.toneMapping, au = r.shadowMap.autoUpdate, nu = r.shadowMap.needsUpdate, vis = hide.map((o) => o.visible); r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; hide.forEach((o) => (o.visible = false)); this.list.forEach((q) => (q.mesh.visible = false)); cam.updateMatrixWorld();
    r.setRenderTarget(this.rt[kind]); r.clear(); r.render(scene, cam); r.setRenderTarget(null); this.list.forEach((q) => (q.mesh.visible = true)); hide.forEach((o, i) => (o.visible = vis[i])); r.toneMapping = tm; r.shadowMap.autoUpdate = au; r.shadowMap.needsUpdate = nu;
  }
}
