import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { draco } from "./draco";
import type { Tier } from "./tier";
import { Screen } from "./screen";
import { HOLE } from "./viz";
import { Wipers } from "./wipers";
import { Charge } from "./charge";
import { Pack } from "./pack";
import { Plate } from "./plate";
import { Beams } from "./beams";
import { Signals } from "./signals";

export const PAINTS = [
  { id: "blanco", name: "Blanco perla", hex: "#dcddd9", metal: 0, rough: 0.28, acc: "#c40f1c", bg: "#c9c9c6" },
  { id: "negro", name: "Negro sólido", hex: "#08090a", metal: 0, rough: 0.2, acc: "#c40f1c", bg: "#cfd0cf" },
  { id: "plata", name: "Plata medianoche", hex: "#3d4144", metal: 0.75, rough: 0.34, acc: "#c40f1c", bg: "#c3c7ca" },
  { id: "azul", name: "Azul metalizado", hex: "#0b2a6b", metal: 0.6, rough: 0.32, acc: "#1a4bb0", bg: "#c6ccd4" },
  { id: "rojo", name: "Rojo multicapa", hex: "#9c0711", metal: 0.45, rough: 0.28, acc: "#a30a14", bg: "#d2cac6" },
];
const base = import.meta.env.BASE_URL + "model-3/";

async function grab(url: string, on: (p: number) => void) {
  const r = await fetch(url); if (!r.ok || !r.body) throw new Error(url + " " + r.status);
  const size = Number(r.headers.get("content-length")) || 0, rd = r.body.getReader(), parts: Uint8Array<ArrayBuffer>[] = []; let got = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; if (size) on(Math.min(1, got / size)); }
  on(1); return new Blob(parts).arrayBuffer();
}

export class Car {
  root = new THREE.Group(); body = new THREE.Group(); g: Record<string, THREE.Object3D> = {}; paint!: THREE.MeshPhysicalMaterial; interior: THREE.Object3D[] = []; panes: THREE.Mesh[] = [];
  private lamps: THREE.MeshStandardMaterial[] = []; private tail: THREE.MeshStandardMaterial[] = []; private to = new THREE.Color(PAINTS[0].hex); private p = PAINTS[0]; private glass: THREE.MeshPhysicalMaterial[] = [];
  mats: Record<string, THREE.Material> = {}; screen!: Screen; wipers!: Wipers; charge!: Charge; pack!: Pack; plate = new Plate(); beams = new Beams(); signals!: Signals; card!: THREE.Object3D; private pane: { m: THREE.Mesh; y: number }[] = []; private inU = { value: 0 }; viz: { value: THREE.Texture | null } = { value: null }; mirrors: { mesh: THREE.Mesh; kind: "in" | "I" | "D"; std: THREE.Material }[] = []; private gloss: THREE.MeshStandardMaterial[] = [];

  async load(t: Tier, on: (p: number) => void) {
    const q = [0, 0], tick = () => on(q[0] * 0.55 + q[1] * 0.45), dr = draco(), ld = new GLTFLoader().setDRACOLoader(dr);
    const [a, b, ui, ex, bt, wl, it] = await Promise.all([
      grab(`${base}3d/ext-${t.model}.glb`, (p) => { q[0] = p; tick(); }), grab(`${base}3d/int-${t.model}.glb`, (p) => { q[1] = p; tick(); }),
      new THREE.ImageLoader().loadAsync(base + "3d/pantalla.webp"), ld.loadAsync(base + "3d/extras.glb"), ld.loadAsync(base + "3d/bateria.glb"), ld.loadAsync(base + "3d/pared.glb"), ld.loadAsync(base + "3d/inter.glb"),
    ]);
    this.screen = new Screen(ui, t.name === "alta" ? 1.6 : t.name === "media" ? 1.35 : 1);
    const files = await Promise.all([a, b].map((x) => ld.parseAsync(x, "")));
    this.root.add(this.body); this.body.position.x = -1.45;
    files.forEach((f) => { for (const n of [...f.scene.children]) { const k = n.name.replace(/^G_/, ""); let h = this.g[k]; if (!h) { h = this.g[k] = new THREE.Group(); h.position.copy(n.position); this.body.add(h); } for (const m of [...n.children]) h.add(m); } });
    this.root.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const src = m.material as THREE.MeshStandardMaterial, k = src.name.replace("M3_", ""), ins = m.name.includes("__in");
      if (k.startsWith("img_")) { m.visible = false; return; }
      m.material = this.mat(k, src, ins); if (k === "mirror") this.mirrors.push({ mesh: m, kind: ins ? "in" : m.name.includes("Delantera_I") ? "I" : "D", std: m.material }); if (k === "glass") this.panes.push(m); const clear = k === "glass" || k === "lens" || k === "lenstail"; m.castShadow = !clear && !ins; m.receiveShadow = !clear; if (clear || k === "glassdark") m.renderOrder = 2; if (ins) this.interior.push(m);
    }); this.root.add(this.beams.root); this.body.updateMatrixWorld(true);
    // tirador y horquilla viajan con su puerta
    for (const [k, p] of [["Eje_Manija_I", "Puerta_Delantera_I"], ["Eje_Manija_D", "Puerta_Delantera_D"], ["Garra_Delantera_I", "Puerta_Delantera_I"], ["Garra_Delantera_D", "Puerta_Delantera_D"], ["Garra_Trasera_I", "Puerta_Trasera_I"], ["Garra_Trasera_D", "Puerta_Trasera_D"]]) if (this.g[k] && this.g[p]) this.g[p].attach(this.g[k]);
    this.g.Puerta_Delantera_I?.traverse((o) => { const m = o as THREE.Mesh; if (this.panes.includes(m)) this.pane.push({ m, y: m.position.y }); });
    const E = (n: string) => ex.scene.getObjectByName("G_" + n)!, black = new THREE.MeshStandardMaterial({ color: "#0b0b0c", roughness: 0.5, side: THREE.DoubleSide }), rub = new THREE.MeshStandardMaterial({ color: "#050505", roughness: 0.8, side: THREE.DoubleSide });
    this.signals = new Signals(it.scene, this.body, this.g.Maletero); this.root.add(this.signals.root);
    this.wipers = new Wipers([E("Limpia_0"), E("Limpia_1")], this.g.cuerpo, (n) => (n === "goma" ? rub : black));
    this.charge = new Charge(E("Poste"), E("Conector"), this.g.Tapa_Carga, this.mats.ledcarga as THREE.MeshStandardMaterial, ["Pared", "Wallbox", "Enchufe"].map((n) => wl.scene.getObjectByName("G_" + n)!)); this.card = wl.scene.getObjectByName("G_Tarjeta")!; const cm: Record<string, THREE.Material> = { tarjeta: new THREE.MeshPhysicalMaterial({ color: "#08090a", roughness: 0.42, clearcoat: 0.6, clearcoatRoughness: 0.25, side: THREE.DoubleSide }), plata: new THREE.MeshStandardMaterial({ color: "#e4e6e8", roughness: 0.3, metalness: 0.4, side: THREE.DoubleSide }) }; this.card.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.material = cm[(m.material as THREE.Material).name] ?? cm.tarjeta; m.castShadow = true; } }); this.card.visible = false; this.root.add(this.card); this.pack = new Pack(bt.scene, this.body, this.g, this.mats, t.name === "baja" ? 6 : 10); this.root.add(this.charge.root);
  }

  private mat(k: string, s: THREE.MeshStandardMaterial, ins = false): THREE.Material {
    // dentro, lo brillante refleja la cabina y no el paisaje entero: material aparte y más tenue
    const own = ins && /^(gloss|chrome|chromedark|satin|satinlight|gun|steel|aluminium|alu)/.test(k), id = own ? k + "_in" : k; if (this.mats[id]) return this.mats[id];
    const S = (o: THREE.MeshStandardMaterialParameters) => new THREE.MeshStandardMaterial(o), P = (o: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(o); let m: THREE.Material;
    switch (k) {
      case "paint": m = this.paint = P({ color: PAINTS[0].hex, roughness: 0.28, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.025, side: THREE.DoubleSide });
        // desde el asiento, la cara interior de la chapa va tapizada
        m.onBeforeCompile = (h) => { h.uniforms.uIn = this.inU; h.vertexShader = h.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWp;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWp=(modelMatrix*vec4(position,1.)).xyz;"); h.fragmentShader = h.fragmentShader.replace("#include <common>", "#include <common>\nuniform float uIn; varying vec3 vWp;").replace("#include <color_fragment>", "#include <color_fragment>\nbool lin=uIn>.5&&(!gl_FrontFacing||(vWp.y>.88&&vWp.x>-1.02&&abs(vWp.z)<.84)); if(lin) diffuseColor.rgb=vec3(.035,.035,.037);").replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\nif(dot(normal,normalize(vViewPosition))<-.25){ normal=-normal; nonPerturbedNormal=-nonPerturbedNormal; }").replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nif(lin) roughnessFactor=.95;").replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nif(lin){ material.clearcoat=0.; material.specularColor*=.2; }"); }; break;
      case "chapa": m = P({ map: this.plate.tex, bumpMap: this.plate.bump, bumpScale: 1.5, roughness: 0.38, clearcoat: 0.5, clearcoatRoughness: 0.2 }); break;
      case "glass": { const g = P({ color: "#0a0d0b", roughness: 0.02, transparent: true, opacity: 0.2, depthWrite: false, envMapIntensity: 1.3 }); this.glass.push(g); m = g; break; }
      case "lens": case "lenstail": m = P({ color: k === "lens" ? "#ffffff" : "#6a0508", roughness: 0.03, transparent: true, opacity: k === "lens" ? 0.12 : 0.45, depthWrite: false }); break;
      case "glassdark": m = P({ color: "#050706", roughness: 0.03, transparent: true, opacity: 0.86, clearcoat: 1, side: THREE.DoubleSide }); break;
      case "led": case "lensled": case "ledsoft": { const l = S({ color: "#dfe3e6", emissive: "#f4f8ff", emissiveIntensity: k === "led" ? 1 : 0.15, roughness: 0.25, metalness: k === "led" ? 0 : 0.4 }); l.userData.k = k === "led" ? 9 : k === "lensled" ? 9 : 3; this.lamps.push(l); m = l; break; }
      case "redlamp": { const l = S({ color: "#3a0206", emissive: "#ff1020", emissiveIntensity: 0.08, roughness: 0.22 }); this.tail.push(l); m = l; break; }
      case "screenui": m = new THREE.MeshBasicMaterial({ map: this.screen.tex, toneMapped: false });
        // donde el dibujo deja hueco asoma la calle en 3D
        m.onBeforeCompile = (h) => { h.uniforms.uViz = this.viz; h.fragmentShader = h.fragmentShader.replace("#include <common>", "#include <common>\nuniform sampler2D uViz;").replace("#include <map_fragment>", `vec4 ui=texture2D(map,vMapUv); vec2 hq=(vMapUv*vec2(1200.,728.)-vec2(${HOLE.x}.,${HOLE.y}.))/vec2(${HOLE.w}.,${HOLE.h}.); diffuseColor.rgb*=ui.rgb+mix(texture2D(uViz,clamp(vec2(hq.x,1.-hq.y),0.,1.)).rgb,vec3(.9216,.9387,.9560),smoothstep(.15,.03,hq.y))*(1.-ui.a);`); }; break;
      case "mirror": m = S({ color: "#c9cdcc", metalness: 1, roughness: 0.02, side: THREE.DoubleSide }); break;
      case "ledcarga": m = S({ color: "#222", emissive: "#e8f0ff", emissiveIntensity: 0, roughness: 0.4, side: THREE.DoubleSide }); break;
      case "wood": m = S({ color: "#a2774a", roughness: 0.55 }); m.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWd;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvWd=position;"); h.fragmentShader = h.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWd; float hn(float n){return fract(sin(n)*43758.5);} float n1(float x){float i=floor(x);return mix(hn(i),hn(i+1.),smoothstep(0.,1.,fract(x)));}").replace("#include <color_fragment>", "#include <color_fragment>\nfloat yy=vWd.y*520.+n1(vWd.z*7.)*3.+n1(vWd.z*31.)*.7; diffuseColor.rgb*=.72+.42*n1(yy)+.16*n1(yy*3.7);"); }; break;
      case "carpet": case "carpet2": case "suede": m = S({ color: k === "suede" ? "#17181a" : k === "carpet" ? "#1f2022" : "#2a2b2e", roughness: 0.97, side: THREE.DoubleSide });
        // moqueta: pelo corto con vetas, para que de cerca no parezca plástico
        if (k !== "suede") m.onBeforeCompile = (h) => { h.vertexShader = h.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vMq;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvMq=position;"); h.fragmentShader = h.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vMq; float hq(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);} float nq(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(hq(i),hq(i+vec3(1,0,0)),f.x),mix(hq(i+vec3(0,1,0)),hq(i+vec3(1,1,0)),f.x),f.y),mix(mix(hq(i+vec3(0,0,1)),hq(i+vec3(1,0,1)),f.x),mix(hq(i+vec3(0,1,1)),hq(i+1.),f.x),f.y),f.z);}").replace("#include <color_fragment>", "#include <color_fragment>\nfloat far_=smoothstep(2.6,.5,length(vViewPosition)); float pl=nq(vMq*520.)*.6+nq(vMq*vec3(230.,900.,260.))*.4; diffuseColor.rgb*=mix(1.,.45+1.1*pl,far_)*(.86+.28*nq(vMq*14.));"); }; break;
      case "headliner": m = S({ color: "#9a978f", roughness: 0.95, side: THREE.DoubleSide }); break;
      case "leather": case "trim": case "marcovol": m = S({ color: k === "leather" ? "#1d1d20" : "#26272a", roughness: k === "leather" ? 0.46 : 0.62, side: THREE.DoubleSide }); break;
      default: m = S({ color: s.color, roughness: s.roughness, metalness: s.metalness, side: THREE.DoubleSide });
    }
    if (own) { const q = m as THREE.MeshStandardMaterial; q.roughness = Math.max(q.roughness, 0.34); this.gloss.push(q); } m.name = k; return (this.mats[id] = m);
  }

  setPaint(i: number) { this.p = PAINTS[i]; this.to.set(this.p.hex); }
  /** puertas (di dd ti td), capo, maletero en 0..1 */
  open(o: { di: number; dd: number; ti: number; td: number; capo: number; mal: number }) {
    const r = THREE.MathUtils.degToRad, s = (n: string, a: "y" | "z", v: number) => { const e = this.g[n]; if (e) e.rotation[a] = v; };
    s("Puerta_Delantera_I", "y", r(-62 * o.di)); s("Puerta_Delantera_D", "y", r(62 * o.dd)); s("Puerta_Trasera_I", "y", r(-62 * o.ti)); s("Puerta_Trasera_D", "y", r(62 * o.td)); s("Capo", "z", r(-52 * o.capo)); s("Maletero", "z", r(55 * o.mal));
  }
  /** tirador, horquilla de la cerradura y cristal que cede al abrir, 0..1 */
  latch(handle: number, free: number, drop: number) { const h = this.g.Eje_Manija_I, c = this.g.Garra_Delantera_I; if (h) h.rotation.y = 0.27 * handle; if (c) c.rotation.x = 1.05 * free; this.pane.forEach((p) => (p.m.position.y = p.y - 0.012 * drop)); }
  /** freno y palanca, 0..1 */
  pedals(brake: number, lever: number, gas = 0) { const b = this.g.Eje_Freno, l = this.g.Eje_Palanca, a = this.g.Eje_Acelerador; if (a) a.rotation.z = -0.13 * gas; if (b) b.rotation.z = -0.13 * brake; if (l) l.rotation.x = 0.26 * lever; }
  update(dt: number, lamps: number, brake: number, roll: number) {
    const k = 1 - Math.exp(-dt * 5); this.paint.color.lerp(this.to, k); this.paint.metalness += (this.p.metal - this.paint.metalness) * k; this.paint.roughness += (this.p.rough - this.paint.roughness) * k;
    this.lamps.forEach((l) => (l.emissiveIntensity = 0.12 + lamps * (l.userData.k as number))); this.tail.forEach((l) => (l.emissiveIntensity = 0.06 + lamps * 2.2 + brake * 5));
    for (const n of ["Rueda_DI", "Rueda_DD", "Rueda_TI", "Rueda_TD"]) { const w = this.g[n + "_Neumatico"]; if (w) w.rotation.z = roll; }
  }
  /** entorno propio para lo brillante de la cabina */
  env(t: THREE.Texture, k: number) { this.gloss.forEach((m) => { if (m.envMap !== t) { if (!m.envMap) m.needsUpdate = true; m.envMap = t; } m.envMapIntensity = k; }); }
  reflect(r?: Partial<Record<"in" | "I" | "D", THREE.Material>>) { this.mirrors.forEach((q) => (q.mesh.material = r?.[q.kind] ?? q.std)); }
  cabin(inside: boolean, wet?: THREE.Material) {
    // desde el asiento no se ven ni ruedas ni tapa de carga: no se dibujan
    for (const n in this.g) if (/^(Rueda|Tapa)/.test(n)) this.g[n].visible = !inside; this.inU.value = inside ? 1 : 0; this.panes.forEach((p) => (p.material = inside && wet ? wet : this.mats.glass)); this.glass.forEach((g) => (g.opacity = inside ? 0.04 : 0.2)); }
}
