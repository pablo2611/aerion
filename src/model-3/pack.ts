// Radiografía: la carrocería se retira de delante atrás y deja ver batería, electrónica y motor.
import * as THREE from "three";

const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ss = (x: number, a: number, b: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
/** 4 módulos: 23, 25, 25 y 23 grupos de 31 celdas = 2.976 */
const MOD = [[-0.468, 1.72, 713], [-0.156, 1.87, 775], [0.156, 1.87, 775], [0.468, 1.72, 713]] as const, W = 0.302, Z0 = 0.15;

export class Pack {
  root = new THREE.Group(); private ghost = new THREE.Group(); private u = { t: { value: 0 }, x: { value: 0 }, k: { value: 0 }, live: { value: 0 }, move: { value: 0 } }; private plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 9);
  private lid: THREE.Object3D; private lidMat: THREE.MeshStandardMaterial; private rotor: THREE.Object3D; private solid: THREE.Material[]; private clipped = false; full = false;
  constructor(src: THREE.Object3D, body: THREE.Group, private g: Record<string, THREE.Object3D>, mats: Record<string, THREE.Material>, seg: number) {
    const S = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }), U = this.u; this.solid = Object.values(mats);
    const flow = S({ color: "#f0600a", roughness: 0.42 }); flow.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT: U.t, uL: U.live }); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvQ=position;"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ; uniform float uT,uL;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat w=fract((vQ.x*.8+vQ.y)*2.6-uT*1.5); totalEmissiveRadiance+=vec3(1.,.72,.42)*uL*pow(w,5.)*2.6;"); };
    this.lidMat = S({ color: "#1a1b1d", roughness: 0.48, metalness: 0.35, transparent: true });
    const m: Record<string, THREE.Material> = { alu: S({ color: "#9da0a4", roughness: 0.36, metalness: 0.85 }), negro: S({ color: "#17181a", roughness: 0.42 }), gris: S({ color: "#4a4d51", roughness: 0.46, metalness: 0.3 }), blanco: S({ color: "#c9cac8", roughness: 0.45 }), cobre: S({ color: "#c4622c", roughness: 0.3, metalness: 1 }), iman: S({ color: "#2a2c30", roughness: 0.24, metalness: 0.9 }), goma: S({ color: "#1b1c1e", roughness: 0.75 }), naranja: flow };
    this.root.add(...src.children.slice()); this.root.traverse((o) => { const q = o as THREE.Mesh; if (q.isMesh) { const lid = q.name.startsWith("Tapa"); q.material = lid ? this.lidMat : (m[(q.material as THREE.Material).name] ?? m.gris); q.castShadow = !lid; q.receiveShadow = true; } });
    const f = (n: string) => this.root.getObjectByName("G_" + n)!; this.lid = f("Tapa"); this.rotor = f("Rotor");
    // celdas 21700, una a una: por ellas corre la energía
    const cell = new THREE.CylinderGeometry(0.0105, 0.0105, 0.07, seg), cm = S({ color: "#7d8187", roughness: 0.36, metalness: 0.8, side: THREE.FrontSide }); cm.onBeforeCompile = (s) => { Object.assign(s.uniforms, { uT: U.t, uL: U.live }); s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ; varying float vTop; varying float vR;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvR=length(position.xz)/.0105; vQ=(instanceMatrix*vec4(0.,0.,0.,1.)).xyz; vTop=step(.03,position.y);"); s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vQ; varying float vTop; varying float vR; uniform float uT,uL;").replace("#include <color_fragment>", "#include <color_fragment>\nif(vTop>.99){ float ring=smoothstep(.06,.0,abs(vR-.66)); diffuseColor.rgb=mix(diffuseColor.rgb*1.25,vec3(.02),ring*.9); } else diffuseColor.rgb*=.42;").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\nfloat h=fract(sin(dot(vQ.xz,vec2(91.7,47.3)))*4375.5); float w=fract(vQ.x*.55-uT*.32+h*.05); totalEmissiveRadiance+=vec3(1.,.93,.84)*uL*(pow(w,9.)*.62+.015)*(.3+.7*vTop);"); };
    const im = new THREE.InstancedMesh(cell, cm, 2976), M = new THREE.Matrix4(); let n = 0;
    for (const [yc, L, c] of MOD) { const cols = Math.ceil(c / 12), p = (L - 0.035) / cols; for (let i = 0; i < c; i++) { const col = Math.floor(i / 12), row = i % 12; im.setMatrixAt(n++, M.makeTranslation(1.61 - L / 2 + 0.018 + (col + 0.25 + (row % 2) * 0.5) * p, Z0 + 0.053, -(yc - W / 2 + ((row + 0.5) * W) / 12))); } }
    im.receiveShadow = true; im.frustumCulled = false; this.root.add(im); this.root.visible = false; body.add(this.root);
    // la silueta: solo bordes, como en una radiografía
    const gm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { x: U.x, k: U.k }, vertexShader: "varying vec3 n,v; varying float wx; void main(){ vec4 w=modelMatrix*vec4(position,1.); wx=w.x; vec4 p=viewMatrix*w; v=-p.xyz; n=normalMatrix*normal; gl_Position=projectionMatrix*p; }", fragmentShader: "varying vec3 n,v; varying float wx; uniform float x,k; void main(){ if(wx>x) discard; float f=pow(1.-abs(dot(normalize(n),normalize(v))),2.6); float e=exp(-(x-wx)*16.)*step(wx,2.35); gl_FragColor=vec4(vec3(.50,.57,.66)*f*.62+.006+vec3(1.,.93,.86)*e*.55,k);\n#include <colorspace_fragment>\n}" });
    for (const k in g) { const h = new THREE.Group(); h.position.copy(g[k].position); g[k].traverse((o) => { const q = o as THREE.Mesh, name = (q.material as THREE.Material | undefined)?.name ?? ""; if (q.isMesh && !q.name.includes("__in") && /^(paint|glass|glassdark|tire|aero|led|redlamp)$/.test(name)) { const w = new THREE.Mesh(q.geometry, gm); w.position.copy(q.position); w.quaternion.copy(q.quaternion); w.scale.copy(q.scale); h.add(w); } }); this.ghost.add(h); }
    this.ghost.visible = false; body.add(this.ghost);
  }
  /** b: avance de la escena */
  update(b: number, t: number, dt: number) {
    const on = b > 0.001 && b < 0.999, cut = on ? ss(b, 0.02, 0.19) * (1 - ss(b, 0.9, 0.985)) : 0, x = -2.6 + 5.3 * cut; this.root.visible = this.ghost.visible = on; this.full = on && cut > 0.995;
    if (on !== this.clipped) { this.clipped = on; this.solid.forEach((m) => { m.clippingPlanes = on ? [this.plane] : null; m.clipShadows = true; }); }
    for (const k in this.g) if (!/^(Rueda|Tapa)/.test(k) || on) this.g[k].visible = !this.full; if (!on) return;
    this.plane.constant = -x; this.u.x.value = x; this.u.k.value = 1 - 0.74 * ss(b, 0.42, 0.49) * (1 - ss(b, 0.88, 0.93)); this.u.t.value = t; const up = ss(b, 0.19, 0.31) * (1 - ss(b, 0.84, 0.9)); this.lid.position.y = up * 0.42; this.lidMat.opacity = 1 - ss(up, 0.45, 0.98); this.lid.visible = up < 0.98; this.u.live.value = ss(b, 0.27, 0.36) * (1 - ss(b, 0.86, 0.9)); this.rotor.rotation.z -= dt * 7 * ss(b, 0.6, 0.72) * (1 - ss(b, 0.88, 0.92));
  }
}
