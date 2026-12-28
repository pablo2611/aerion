// La calle viva: coches, moto, bici, furgoneta, personas y semáforos. Todo se mueve sobre la misma carretera que el coche y respeta su carril, su distancia y su luz.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { draco } from "./draco";
import type { PlaceId } from "./world";
import type { Tier } from "./tier";
import type { Sound } from "./sound";
const base = import.meta.env.BASE_URL + "model-3/", L = 96;
export type Kind = "coche" | "furgoneta" | "moto" | "bici" | "persona" | "semaforo";
export const NAME: Record<Kind, string> = { coche: "Coche", furgoneta: "Furgoneta", moto: "Moto", bici: "Bici", persona: "Persona", semaforo: "Semáforo" };
/** largo, alto, ancho y altura del centro */
const DIM: Record<Kind, [number, number, number, number]> = { coche: [4.8, 1.5, 1.95, 0.74], furgoneta: [5.9, 2.5, 2.2, 1.24], moto: [2.1, 1.75, 0.85, 0.86], bici: [1.8, 1.85, 0.66, 0.92], persona: [0.62, 1.86, 0.72, 0.92], semaforo: [0.5, 1.5, 0.72, 5.42] };
export type Light = "verde" | "ambar" | "rojo";
/** algo de la calle, en coordenadas de la escena: x, z, giro y si se ve */
export type Thing = { kind: Kind; x: number; z: number; ry: number; v: number; show: boolean; seen: number; light?: Light; y: number };
type Rider = Thing & { dir: 1 | -1; at: number; p: number; near: number; pace: number; c: THREE.Color; c2: THREE.Color; brake: number; heard: boolean; body: Body; roll: number; away: boolean };
type Walker = Thing & { p: number; dir: 1 | -1; ph: number; amp: number; mesh: Who; cols: THREE.Color[]; state: "acera" | "espera" | "cruza"; side: 1 | -1; dx: number; wait: number; tall: number; zz: number };
type Body = "berlina" | "suv" | "compacto" | "furgo" | "moto" | "bici";
/** radio de rueda y ejes, para que giren con lo que avanza cada uno */
const AXLE: Partial<Record<Body, [number, number, number]>> = { berlina: [0.335, -1.42, 1.4], suv: [0.365, -1.38, 1.36], compacto: [0.32, -1.27, 1.27], furgo: [0.365, -1.93, 1.72] }, NOSE: Record<Body, [number, number, number]> = { berlina: [2.42, 0.67, 0.64], suv: [2.36, 0.86, 0.64], compacto: [2.07, 0.75, 0.64], furgo: [2.95, 0.89, 0.75], moto: [0.78, 0.98, 0], bici: [0.75, 0.95, 0] };
type Who = "leo" | "ana" | "eva" | "max";
/** rel: sitio respecto a nosotros, en metros; sin él, circula por su cuenta */
type Cast = { kind: Kind; z: number; dir: 1 | -1; rel?: number; c: string; c2?: string; at: number; pace?: number; body?: Body };
const CITY: Cast[] = [
  { kind: "coche", body: "berlina", z: 0, dir: 1, rel: 17, at: 46, c: "#a9afb5" }, { kind: "furgoneta", z: 0, dir: 1, rel: -13.5, at: -70, c: "#d3d6d8" }, { kind: "moto", z: -3.55, dir: 1, rel: -16.5, at: -58, c: "#8c141b", c2: "#17191d" }, { kind: "coche", body: "suv", z: -3.4, dir: 1, rel: 10.5, at: 74, c: "#34568c" },
  { kind: "coche", body: "compacto", z: 3.5, dir: -1, at: 28, pace: 12, c: "#a81e27" }, { kind: "bici", z: -4.72, dir: 1, at: 64, pace: 4.9, c: "#1f5a52", c2: "#b9a45a" }, { kind: "coche", body: "berlina", z: 3.5, dir: -1, at: 60, pace: 12, c: "#e2e4e6" }, { kind: "moto", z: 3.6, dir: -1, at: 84, pace: 12.4, c: "#33383f", c2: "#3a3f38" }, { kind: "furgoneta", z: 7, dir: -1, at: 98, pace: 10.4, c: "#8b98a6" }, { kind: "coche", body: "suv", z: 6.95, dir: -1, at: 40, pace: 11.6, c: "#c4c7c6" }, { kind: "coche", body: "compacto", z: 3.5, dir: -1, at: 128, pace: 11.8, c: "#4a6b86" },
];
const ROAD: Cast[] = [
  { kind: "coche", body: "suv", z: 0, dir: 1, rel: 24, at: 70, c: "#a9afb5" }, { kind: "moto", z: 0.1, dir: 1, rel: -10, at: -60, c: "#8c141b", c2: "#17191d" }, { kind: "coche", body: "berlina", z: 0, dir: 1, rel: -22, at: -90, c: "#34568c" },
  { kind: "coche", body: "compacto", z: 3.5, dir: -1, at: 80, pace: 20, c: "#e2e4e6" }, { kind: "moto", z: 3.6, dir: -1, at: 118, pace: 20.5, c: "#33383f", c2: "#3a3f38" }, { kind: "furgoneta", z: 3.5, dir: -1, at: 175, pace: 19, c: "#d3d6d8" }, { kind: "coche", body: "berlina", z: 3.5, dir: -1, at: 232, pace: 20, c: "#a81e27" },
];
const COAT = ["#1c2430", "#5b4632", "#39424a", "#6a1d22", "#2d3b33", "#8a8375", "#23272c", "#3d3a36"], TROU = ["#14171c", "#23303f", "#2f2a26", "#1d1f22"], SKIN = ["#c58c6b", "#8a5a3e", "#e0ad8c", "#5f3b28", "#b5785a"], HAIR = ["#120d0a", "#2b1a10", "#5a3b22", "#0b0b0c", "#6e6a66"], UMB = ["#17191c", "#5c1016", "#20324a", "#c8c4ba"];
const WHO: Who[] = ["leo", "ana", "eva", "max"];
const pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)], rnd = (a: number, b: number) => a + Math.random() * (b - a);
/** paso de peatones: su centro, a esta x del tramo; las líneas de detención, a cada lado */
const ZEBRA = 21.6 + L / 2, STOP = 4.2, HEADS = [[2.35, 5.42, 0.155], [5.85, 5.42, 0.155], [0, 3.0, 0.295]];

/** un molde repetido: guarda cuántos se dibujan este fotograma */
class Lot {
  n = 0; private a: Partial<Record<"iA" | "iB" | "iC" | "iD" | "iE", THREE.InstancedBufferAttribute>> = {};
  constructor(public m: THREE.InstancedMesh, private cap: number, parts: ("iA" | "iB" | "iC" | "iD" | "iE")[] = []) { m.frustumCulled = false; for (const k of parts) { const b = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); b.setUsage(THREE.DynamicDrawUsage); m.geometry.setAttribute(k, b); this.a[k] = b; } m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); }
  put(x: THREE.Matrix4, tint?: THREE.Color, cols?: (THREE.Color | THREE.Vector3)[]) { if (this.n >= this.cap) return; this.m.setMatrixAt(this.n, x); if (tint) this.m.setColorAt(this.n, tint); if (cols) Object.values(this.a).forEach((b, i) => { const c = cols[i] as THREE.Color & THREE.Vector3; if (c) c.isColor ? b!.setXYZ(this.n, c.r, c.g, c.b) : b!.setXYZ(this.n, c.x, c.y, c.z); }); this.n++; }
  end() { this.m.count = this.n; this.m.visible = this.n > 0; if (this.n) { this.m.instanceMatrix.needsUpdate = true; if (this.m.instanceColor) this.m.instanceColor.needsUpdate = true; Object.values(this.a).forEach((b) => (b!.needsUpdate = true)); } this.n = 0; }
}

export class Traffic {
  root = new THREE.Group(); /** los semáforos van con el paisaje: así también se reflejan */ posts = new THREE.Group(); ready = false; things: Thing[] = []; /** velocidad que admite lo que hay delante, km/h */ cap = 1e3;
  private riders: Rider[] = []; private walkers: Walker[] = []; private lots: Record<string, Lot> = {}; private place: PlaceId | "" = ""; private lamps!: Lot; private halo!: Lot; private men!: Lot; private lines!: THREE.LineSegments; private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(); private v = new THREE.Vector3(); private s = new THREE.Vector3(1, 1, 1); private c = new THREE.Color(); private w3 = new THREE.Vector3();
  /** el paso que nos toca: su sitio en la carretera, en qué fase está y desde cuándo */
  private stop = { p: 0, phase: "verde" as Light, t: 0, done: true }; private free = false; private parked = false; private last = -1e9; private was = 0; private signs: Thing[] = []; private near: number;
  constructor(private tier: Tier) { this.root.visible = false; this.near = tier.name === "alta" ? 38 : tier.name === "media" ? 24 : 11; }

  /** una sola superficie para todo lo modelado aparte: la textura da el detalle, la zona el color, y en las personas se mueven piernas y brazos */
  private skin(name: string, walk: boolean, gloss: number, map: THREE.Texture | null, normalMap: THREE.Texture | null, thin = false, clay = false) {
    const m = new THREE.MeshStandardMaterial({ color: "#fff", roughness: gloss, metalness: 0, side: THREE.DoubleSide, map, normalMap }), light = name === "leo" || name === "max" || name === "bici", shoe = light ? "vec3(.42,.42,.41)" : "vec3(.028,.018,.013)", axle = AXLE[name as Body], metal = name === "leo" || name === "max" ? "vec3(.55)" : "vec3(.32,.33,.35)";
    m.onBeforeCompile = (s) => {
      const spin = axle ? `\n { float w=aC.g; if(w<.2||w>.8){ vec2 o=vec2(w<.2?${axle[1].toFixed(3)}:${axle[2].toFixed(3)},${axle[0].toFixed(3)}); $P } }` : "";
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nattribute vec3 aC,iA,iB,iC${walk ? ",iD,iE" : ""}; varying vec3 vC; varying float vR;\nvec3 swing(vec3 p,vec2 o,float a){ vec2 d=p.xy-o; float c=cos(a),n=sin(a); return vec3(o+vec2(c*d.x-n*d.y,n*d.x+c*d.y),p.z); }
        ${walk ? `vec3 move(vec3 p,vec2 w,float ph,float amp){ float l=abs(w.x), r=abs(w.y); if(l>.01){ float g=ph+(w.x>0.?0.:3.14159); p=swing(p,vec2(0.,.5),(max(0.,-cos(g))*.95*amp+.04)*l*smoothstep(.58,.42,p.y)); p=swing(p,vec2(0.,.93),sin(g)*.46*amp*l); } if(r>.01){ float g=ph+(w.y>0.?0.:3.14159); p=swing(p,vec2(.02,1.14),-(.10+.25*amp)*r*smoothstep(1.20,1.06,p.y)); p=swing(p,vec2(.012,1.41),-sin(g)*.38*amp*r); } return p; }` : ""}`)
        .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>\n float zn=floor(aC.r*8.+.5); vC=zn<.5?iA:zn<1.5?iB:zn<2.5?${walk ? "iD" : "vec3(.42,.22,.14)"}:zn<3.5?${walk ? "vec3(iC.z)*vec3(1.,.72,.5)" : "vec3(.03,.02,.015)"}:zn<4.5?${shoe}:zn<5.5?${walk ? "iE" : "iC"}:zn<6.5?vec3(.022,.023,.025):${metal}; vR=zn>6.5?.38:zn>4.5&&zn<5.5?${gloss.toFixed(2)}:zn>1.5&&zn<2.5?.6:.8;${walk ? "\n vec2 lw=(aC.gb-.5)*2.; { vec3 b=position+objectNormal*.01; objectNormal=normalize(move(b,lw,iC.x,iC.y)-move(position,lw,iC.x,iC.y)); }" : spin.replace("$P", "objectNormal=swing(objectNormal,vec2(0.),iA.x);")}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>${walk ? "\n transformed=move(position,lw,iC.x,iC.y); transformed.y+=abs(cos(iC.x))*.035*iC.y;" : spin.replace("$P", "transformed=swing(transformed,o,iA.x);")}`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vC; varying float vR; float glass=0.;").replace("#include <color_fragment>", `#include <color_fragment>\n ${axle ? "glass=1.-smoothstep(.013,.022,diffuseColor.r);" : ""}\n ${clay ? (axle ? "diffuseColor.rgb=vec3(.46,.49,.53)*mix(.2,1.,smoothstep(.02,.22,diffuseColor.r))*(vR>.6?.3:1.);" : "diffuseColor.rgb=vec3(.46,.49,.53);") : `diffuseColor.rgb*=vC*2.; ${axle ? "diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.15,.165,.18),glass);" : ""}`}${thin ? " { float k=(length(vViewPosition)-4.)/3.5; vec2 f=floor(mod(gl_FragCoord.xy,4.)); float b=fract((f.x*5.+f.y*3.)*.4375+.03); if(k<b) discard; }" : ""}`).replace("#include <roughnessmap_fragment>", `float roughnessFactor=mix(vR${axle ? "*.62" : ""},.05,glass);`).replace("#include <metalnessmap_fragment>", axle ? "float metalnessFactor=mix(vR<.35?.42:vR<.5?.35:0.,1.,glass);" : "float metalnessFactor=0.;");
    }; m.customProgramCacheKey = () => "calle" + clay + walk + gloss + thin + shoe + metal + (axle ? name : ""); return m;
  }

  /** qué luz toca y a cuántos metros está el paso */
  get ahead() { return { m: this.place === "ciudad" ? this.stop.p - this.was : 1e3, light: this.stop.phase }; }
  /** copias en gris para la pantalla: misma forma, sitio y pose, otro material */
  twins(pickM: (name: string) => THREE.Material) {
    const out: { a: THREE.InstancedMesh; b: THREE.InstancedMesh }[] = [], put = (a: THREE.InstancedMesh, m: THREE.Material) => { const b = new THREE.InstancedMesh(a.geometry, m, a.instanceMatrix.count); b.instanceMatrix = a.instanceMatrix; out.push({ a, b }); };
    for (const k in this.lots) { const a = this.lots[k].m; if (/brillo|charco/.test(k)) continue; else if (/sombra/.test(k)) put(a, a.material as THREE.Material); else if (/_(roja)$/.test(k)) put(a, a.material as THREE.Material); else if (/_blanca$/.test(k)) continue; else { const w = WHO.find((n) => k.startsWith(n)), b = k.replace("_lejos", "") as Body; put(a, w ? (this.grey[w] ??= this.skin(w, true, 0.7, null, null, false, true)) : AXLE[b] ? (this.grey[b] ??= this.skin(b, false, 0.55, (a.material as THREE.MeshStandardMaterial).map, null, false, true)) : pickM(k)); } }
    put(this.lamps.m, this.lamps.m.material as THREE.Material); return out;
  }
  private grey: Partial<Record<Who | Body, THREE.Material>> = {};

  async load(on: () => void = () => 0) {
    const dr = draco(), ld = new GLTFLoader().setDRACOLoader(dr), low = this.tier.name === "baja", names = [...WHO, "moto", "bici", "furgo", "berlina", "suv", "compacto", "semaforo"], tl = new THREE.TextureLoader(), size = this.tier.name === "alta" ? "" : "-m";
    const net = (navigator as { connection?: { downlink?: number; saveData?: boolean } }).connection, slow = !!net && (net.saveData || (net.downlink ?? 10) < 4);
    // el color de los coches se ve de cerca y va entero; el relieve y las conexiones flojas, a media resolución
    const tex = async (n: string, k: "c" | "n") => { const t = await tl.loadAsync(`${base}3d/t-${n}-${k}${k === "c" && AXLE[n as Body] && !low && !slow ? "" : size}.webp`); t.flipY = false; t.anisotropy = low ? 1 : 4; if (k === "c") t.colorSpace = THREE.SRGBColorSpace; return t; };
    const own = await Promise.all(names.map((n) => Promise.all([ld.loadAsync(`${base}3d/${n}.glb`), tex(n, "c"), low ? null : tex(n, "n")]).then((x) => (on(), x))));
    const D = THREE.DoubleSide, M: Record<string, THREE.Material> = { blanca: new THREE.MeshBasicMaterial({ color: "#fff", side: D }), roja: new THREE.MeshBasicMaterial({ color: "#fff", side: D }) };
    own.forEach(([g, c, nm], i) => {
      const name = names[i], walk = i < WHO.length, post = name === "semaforo", /** el poste se deshace si la cámara pasa rozándolo */ mat = this.skin(name, walk, walk ? 0.78 : post ? 0.45 : 0.3, c, nm, post); g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh) return; const lamp = /_(blanca|roja)$/.exec(q.name)?.[1], geo = q.geometry.clone().applyMatrix4(q.matrixWorld), n = walk ? 9 : post ? 8 : 5, parts = (walk ? ["iA", "iB", "iC", "iD", "iE"] : ["iA", "iB", "iC"]) as ("iA" | "iB" | "iC" | "iD" | "iE")[]; if (geo.hasAttribute("color")) { geo.setAttribute("aC", geo.getAttribute("color")); geo.deleteAttribute("color"); }
        const im = new THREE.InstancedMesh(geo, lamp ? M[lamp] : mat, n); if (post) { this.lots[q.name] = new Lot(im, n, parts); this.posts.add(im); } else this.lots[q.name] = this.add(im, n, lamp ? [] : parts); });
    });
    // sombra de contacto
    const dot = (st: [number, string][]) => { const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d")!, r = x.createRadialGradient(32, 32, 0, 32, 32, 32); st.forEach((s) => r.addColorStop(...s)); x.fillStyle = r; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); };
    this.lots.sombra = this.add(new THREE.InstancedMesh(new THREE.PlaneGeometry(1.18, 1.3).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot([[0, "rgba(0,0,0,.9)"], [0.6, "rgba(0,0,0,.7)"], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false }), 36), 36); this.lots.sombra.m.renderOrder = 1;
    // los faros: destello en el aire mojado y luz sobre el asfalto; detrás, el rojo del freno
    const glow = (g: THREE.PlaneGeometry, st: [number, string][], n: number, o: number) => { const q = this.add(new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ map: dot(st), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, side: D }), n), n); q.m.renderOrder = o; return q; };
    this.lots.brillo = glow(new THREE.PlaneGeometry(1.5, 1.5).rotateY(-Math.PI / 2), [[0, "rgba(255,255,255,.95)"], [0.1, "rgba(235,243,255,.5)"], [0.35, "rgba(200,220,255,.12)"], [1, "rgba(180,205,255,0)"]], 24, 5); this.lots.charco = glow(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), [[0, "rgba(255,255,255,.8)"], [0.4, "rgba(255,255,255,.34)"], [1, "rgba(255,255,255,0)"]], 28, 2);
    // luces del semáforo y su resplandor en el aire húmedo; muñecos del paso
    this.lamps = new Lot(new THREE.InstancedMesh(new THREE.CircleGeometry(0.146, 20).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ color: "#fff" }), 72), 72); this.halo = new Lot(new THREE.InstancedMesh(new THREE.PlaneGeometry(1.5, 1.5).rotateY(Math.PI / 2), new THREE.MeshBasicMaterial({ map: dot([[0, "rgba(255,255,255,.55)"], [0.25, "rgba(255,255,255,.16)"], [1, "rgba(255,255,255,0)"]]), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), 24), 24);
    const mc = document.createElement("canvas"); mc.width = 128; mc.height = 64; const x = mc.getContext("2d")!; x.fillStyle = "#000"; x.fillRect(0, 0, 128, 64); x.strokeStyle = x.fillStyle = "#fff"; x.lineCap = "round"; x.lineWidth = 7; const li = (...p: number[]) => { x.beginPath(); x.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) x.lineTo(p[i], p[i + 1]); x.stroke(); };
    x.beginPath(); x.arc(32, 11, 6, 0, 7); x.arc(97, 11, 6, 0, 7); x.fill(); li(32, 24, 32, 38); li(27, 24, 27, 40, 28, 57); li(37, 24, 37, 40, 36, 57); li(22, 25, 21, 40); li(42, 25, 43, 40); li(96, 23, 95, 39); li(95, 39, 86, 57); li(95, 39, 104, 46, 107, 57); li(95, 25, 84, 34); li(96, 25, 108, 34);
    const mt = new THREE.CanvasTexture(mc), mg = new THREE.PlaneGeometry(0.27, 0.27), mm = new THREE.MeshBasicMaterial({ map: mt }); mm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 iA;").replace("#include <uv_vertex>", "#include <uv_vertex>\n vMapUv.x=(vMapUv.x+iA.x)*.5;"); }; this.men = new Lot(new THREE.InstancedMesh(mg, mm, 32), 32, ["iA"]); this.posts.add(this.lamps.m, this.halo.m, this.men.m); this.halo.m.renderOrder = 5;
    // marcos de lo detectado: solo las esquinas
    const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(new Float32Array(24 * 48 * 3), 3).setUsage(THREE.DynamicDrawUsage)); lg.setAttribute("color", new THREE.BufferAttribute(new Float32Array(24 * 48 * 4), 4).setUsage(THREE.DynamicDrawUsage));
    this.lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, fog: false, toneMapped: false })); this.lines.frustumCulled = false; this.lines.renderOrder = 8; this.root.add(this.lines);
    this.root.traverse((o) => o.layers.enable(1)); this.posts.traverse((o) => o.layers.enable(1)); this.lines.layers.set(0); this.ready = true;
  }
  private add(m: THREE.InstancedMesh, n: number, parts: ("iA" | "iB" | "iC" | "iD" | "iE")[] = []) { this.root.add(m); return new Lot(m, n, parts); }

  /** reparte a todos; close: ya en marcha, cada uno en su sitio */
  private cast(place: PlaceId, W: number, close: boolean, parked: boolean) {
    this.place = place; const city = place === "ciudad"; this.last = -1e9; this.stop.done = true; this.stop.phase = "verde";
    this.riders = (city ? CITY : ROAD).map((k) => ({ kind: k.kind, dir: k.dir, z: k.z, near: k.rel ?? NaN, at: k.at, pace: k.pace ?? 0, p: W + (close && k.rel !== undefined ? k.rel : k.at), x: 0, y: 0, ry: 0, v: k.pace ?? (close ? 8 : 11), show: false, seen: 0, c: new THREE.Color(k.c), c2: new THREE.Color(k.c2 ?? "#17191d"), brake: 0, heard: false, body: k.body ?? (k.kind === "furgoneta" ? "furgo" : k.kind === "moto" ? "moto" : "bici"), roll: 0, away: false }));
    const low = this.tier.name === "baja"; this.walkers = city ? Array.from({ length: low ? 9 : 20 }, (_, i) => { const cross = i < 5, side = (i % 5 < 3 ? -1 : 1) as 1 | -1, mesh = WHO[[2, 0, 1, 3, 2, 0, 3, 1][i % 8]], umb = new THREE.Color(pick(UMB)); return { kind: "persona" as const, x: 0, y: 0.13, z: 0, ry: 0, v: 0, show: false, seen: 0, p: W + rnd(-32, 90), dir: Math.random() < 0.5 ? 1 : -1, ph: rnd(0, 6), amp: 0, mesh, cols: [new THREE.Color(pick(COAT)), new THREE.Color(pick(TROU)), new THREE.Color(0, 0, 0), new THREE.Color(pick(SKIN)), umb], state: cross ? "espera" : "acera", side, dx: (i % 5) * 0.62 - 1.2, wait: rnd(0, 0.9), tall: rnd(0.93, 1.05), zz: rnd(2.5, 3.9) } as Walker; }) : [];
    for (const w of this.walkers) { const h = new THREE.Color(pick(HAIR)); w.cols[2].setRGB(0, 0, h.r + 0.004); if (w.state === "acera") w.v = rnd(1.15, 1.55); else w.v = rnd(1.62, 1.95); }
    if (city) this.next(W, parked); else this.signs.length = this.sign.length = 0;
    // mientras estamos aparcados, la calle está parada en el semáforo de enfrente: nadie aparece de golpe al salir
    if (parked && city) { const tail: Record<string, number> = {}; for (const a of this.riders) { if (a.kind === "bici" || a.near < 0) continue; const lane = Math.round(a.z / 3.5), l = DIM[a.kind][0]; tail[lane] ??= STOP + 0.5; a.p = this.stop.p - a.dir * (tail[lane] + l / 2); tail[lane] += l + rnd(1.8, 3); a.v = 0; a.brake = 1; } this.stop.phase = "rojo"; this.stop.t = 0; }
    else if (parked) for (const a of this.riders) { a.p = W + (a.dir > 0 ? 245 : 250 + a.at); a.v = a.dir > 0 ? 14 : a.pace; }
    this.things = [...this.riders, ...this.walkers, ...this.signs];
  }
  /** el siguiente paso en el que alguien quiere cruzar */
  private next(W: number, first = false) { const from = first ? W + 20 : Math.max(W + 34, this.last + 170), j = Math.ceil((from + ZEBRA) / L); this.stop = { p: j * L - ZEBRA, phase: "verde", t: 0, done: false }; for (const w of this.walkers) if (w.state !== "acera" && w.state !== "espera") w.state = "espera"; for (const w of this.walkers) if (w.state === "espera") { w.z = w.side < 0 ? -5.75 - (w.wait % 0.5) : 9.25 + (w.wait % 0.5); w.p = this.stop.p + w.dx; w.amp = 0; } }
  private lightAt(p: number): Light { return Math.abs(p - this.stop.p) < 1 ? this.stop.phase : "verde"; }

  /** W: metros recorridos por el paisaje; kmh: lo nuestro; limit: hasta dónde (x) hay calle; drive: el visitante acelera por su cuenta */
  update(on: boolean, place: PlaceId, W: number, kmh: number, dt: number, limit: number, close: boolean, drive: boolean, held: boolean, snd: Sound, inside: number, parked: boolean, tidy: boolean) {
    on &&= this.ready; this.root.visible = on; this.posts.visible = this.ready && place === "ciudad"; if (this.posts.visible) this.lightsUp(W, limit);
    if (!on) { this.cap = 1e3; if (this.place) { this.place = ""; this.riders = []; this.walkers = []; this.things = []; } return; }
    // al llegar al tramo de acelerar la calle ya está despejada: nadie cruza y la luz está en verde
    if (parked && !this.parked) this.place = ""; this.parked = parked; const crossing = this.walkers.some((w) => w.state === "cruza"); if (this.stop.phase === "rojo" && tidy && !crossing) { this.stop.phase = "verde"; this.stop.t = 0; this.stop.done = true; this.last = this.stop.p; }
    if (drive && !this.free && (this.stop.phase !== "verde" || this.walkers.some((w) => w.state === "cruza"))) this.place = ""; this.free = drive;
    if (this.place !== place || Math.abs(W - this.was) > 60) this.cast(place, W, close || W - this.was > 60, parked || (limit < 1e4 && !close)); this.was = W; const me = kmh / 3.6, city = place === "ciudad", st = this.stop; let cap = 1e3;
    // semáforo a demanda: ámbar, rojo mientras cruzan y verde otra vez
    if (city) {
      const d = st.p - STOP - 2.45 - W; st.t += dt; if (parked) st.t = Math.min(st.t, 6); else if (st.phase === "rojo" && limit < 1e4 && !crossing) st.t = Math.max(st.t, 11.2);
      if (!st.done && st.phase === "verde" && !drive && d < 48 && d > (me * me) / 5 + 3) { st.phase = "ambar"; st.t = 0; } else if (st.phase === "ambar" && st.t > 1.8) { st.phase = "rojo"; st.t = 0; } else if (st.phase === "rojo" && st.t > 12) { st.phase = "verde"; st.t = 0; st.done = true; this.last = st.p; }
      if (st.p < W - 26 && !this.walkers.some((w) => w.state === "cruza")) this.next(W); if (st.phase !== "verde" && d > -1.5) cap = Math.min(cap, Math.sqrt(2 * 2.3 * Math.max(0, d - 0.6)));
    }
    for (const a of this.riders) {
      // los que nos siguen se incorporan cuando la calle ya es nuestra; en carretera nadie se mueve hasta que salimos
      if (a.near < 0 && limit < 1e4) { a.p = W - 140; a.x = 140; a.v = 0; a.show = false; continue; } if (a.near < 0 && close && a.p - W < -70) { a.p = W - 60; a.v = me; } if (parked && !city) { a.x = W - a.p; a.show = false; continue; }
      if (a.dir < 0) { if (tidy) a.away ||= drive || Math.abs(a.x) > 16; else if (a.away) { a.away = false; a.p = W + 90 + a.at; a.v = a.pace; } if (a.away) { a.x = 300; a.show = false; continue; } }
      const f = a.dir, half = DIM[a.kind][0] / 2, bike = a.kind === "bici"; let want = a.pace;
      if (!Number.isNaN(a.near)) { const rel = a.p - W; want = me + 0.4 * (a.near - rel); if (a.near > 0) want = drive ? Math.max(want, me * 1.12 + (held ? 5 : 1.5)) : Math.max(want, me > 1 ? me * 0.7 : 4.5); want = Math.min(Math.max(0, want), Math.max(me + 6, city ? 13.5 : 25)); } else if (f > 0 && !bike) want = me;
      // quien va delante, nosotros incluidos
      let gap = 1e9, lv = 0; const see = (p: number, h: number, v: number) => { const g = (p - a.p) * f - half - h; if (g > -half && g < gap) { gap = g; lv = v; } }; for (const b of this.riders) if (b !== a && b.dir === f && Math.abs(b.z - a.z) < 1.4) see(b.p, DIM[b.kind][0] / 2, b.v); if (f > 0 && Math.abs(a.z) < 1.4) see(W, 2.45, me);
      let lim = 1e3; if (gap < 1e8) { const g = gap - 2.2 - 0.55 * a.v; lim = g > 0 ? Math.sqrt(lv * lv + 2 * 2.4 * g) : Math.max(0, lv + 0.7 * g); }
      if (city && st.phase !== "verde") { const g = (st.p - a.p) * f - STOP - half - 0.3; if (g > -0.8 && (st.phase === "rojo" || g > (a.v * a.v) / 8)) lim = Math.min(lim, Math.sqrt(2 * 2.6 * Math.max(0, g))); }
      const old = a.v; a.v += Math.max(-7 * dt, Math.min((bike ? 1.4 : drive && a.near > 0 ? 8 : 2.6) * dt, Math.min(want, lim) - a.v)); if (a.v < 0.03 && lim < 0.2) a.v = 0; a.brake += (((old - a.v) / Math.max(dt, 1e-3) > 0.7 || (a.v < 0.4 && f > 0) ? 1 : 0) - a.brake) * (1 - Math.exp(-dt * 9)); a.p += a.v * f * dt; const ax = AXLE[a.body]; if (ax) a.roll = (a.roll + (a.v * dt) / ax[0]) % 6.28318;
      // nadie atraviesa a nadie, por fuerte que sea el frenazo
      if (f > 0 && Math.abs(a.z) < 1.4) { const far = half + 2.45 + 1.6, r = a.p - W; if (Math.abs(r) < far) { const ahead = a.near > 0; a.p = W + (ahead ? far : -far); a.v = ahead ? Math.max(a.v, me) : Math.min(a.v, me); } }
      for (const b of this.riders) if (b !== a && b.dir === f && Math.abs(b.z - a.z) < 1.4) { const g = (b.p - a.p) * f, far = half + DIM[b.kind][0] / 2 + 1; if (g > 0 && g < far) { a.p = b.p - far * f; a.v = Math.min(a.v, b.v); } }
      // quien queda lejos vuelve a entrar por el fondo, si hay sitio
      const r = a.p - W; if (Number.isNaN(a.near) ? r < -80 || r > 260 : r > 270 && !drive) { const to = W + (Number.isNaN(a.near) ? rnd(170, 230) : 170); if (this.riders.every((b) => b === a || Math.abs(b.z - a.z) > 1.4 || Math.abs(b.p - to) > 16)) { a.p = to; a.heard = false; a.seen = 0; } }
      a.x = W - a.p; a.ry = f < 0 ? Math.PI : 0; a.show = a.x < limit - 4 && Math.abs(a.x) < 240;
      // lo que nos cruza se oye pasar: el golpe de aire coincide con el momento en que está al lado
      const rs = f > 0 ? me - a.v : me + a.v, eta = -a.x / Math.max(0.1, rs), lead = a.kind === "moto" ? 1.25 : 1; if (a.show && !a.heard && rs > 6 && eta > lead - 0.25 && eta < lead + 0.05) { a.heard = true; snd.play(a.kind === "moto" ? "pasaMoto" : "pasaCoche", { g: (inside ? 0.34 : 0.62) * Math.min(1, rs / 22) * (Math.abs(a.z) > 5 ? 0.6 : 1), pan: a.z > 0 ? -0.55 : 0.55, r: (a.kind === "furgoneta" ? 0.82 : 1) * rnd(0.95, 1.05), gap: 0.35 }); } if (a.x < -30) a.heard = false;
      if (f > 0 && Math.abs(a.z) < 1.4 && a.p > W) { const g = a.p - W - half - 2.45 - 2.4 - 0.5 * me; cap = Math.min(cap, g > 0 ? Math.sqrt(a.v * a.v + 2 * 2.6 * g) : Math.max(0, a.v + 0.7 * g)); }
    }
    this.cap = drive ? 1e3 : cap * 3.6;
    for (const w of this.walkers) {
      let go = 0; if (w.state === "espera") { w.p = st.p + w.dx; w.ry = w.side < 0 ? Math.PI / 2 : -Math.PI / 2; if (st.phase === "rojo" && st.t > 0.7 + w.wait && st.t < 4) w.state = "cruza"; }
      if (w.state === "cruza") { go = 1; const end = w.side < 0 ? 8.75 + w.zz : -5.25 - w.zz; w.z -= w.side * w.v * dt; if ((w.z - end) * w.side < 0) { w.state = "acera"; w.z = end; w.v = 1.35; } } else if (w.state === "acera") { go = 1; w.p += w.dir * w.v * dt; const left = w.z ? w.z > 1.75 : w.side > 0, z0 = left ? 8.75 + w.zz : -5.25 - w.zz; w.z = w.z ? w.z + (z0 - w.z) * Math.min(1, dt) : z0; const ry = w.dir > 0 ? 0 : Math.PI, dr = Math.atan2(Math.sin(ry - w.ry), Math.cos(ry - w.ry)); w.ry += dr * Math.min(1, dt * 4); const r = w.p - W; if (r < -36 || r > 95) { w.p = W + rnd(60, 92); w.seen = 0; } }
      w.amp += (go - w.amp) * (1 - Math.exp(-dt * 6)); w.ph += dt * (go ? w.v : 0) * 4.35; w.y = w.z > -5.25 && w.z < 8.75 ? 0 : 0.13; w.x = W - w.p; w.show = w.x < limit - 2 && Math.abs(w.x) < 110;
    }
    // a los que ya cruzaron les releva gente nueva en el siguiente paso
    if (city && st.done === false && st.phase === "verde" && st.p - W > 70) { let k = 5 - this.walkers.filter((w) => w.state === "espera").length; for (const w of this.walkers) if (k > 0 && w.state === "acera" && w.x > 26) { w.state = "espera"; w.side = k % 2 ? -1 : 1; w.dx = k * 0.62 - 1.8; w.z = w.side < 0 ? -5.75 - w.wait * 0.4 : 9.25 + w.wait * 0.4; w.v = rnd(1.62, 1.95); w.amp = 0; w.seen = 0; k--; } }
    this.paint();
  }

  private mat(x: number, y: number, z: number, ry: number, k = 1) { return this.m.compose(this.v.set(x, y, z), this.q.setFromEuler(this.e.set(0, ry, 0)), this.s.setScalar(k)); }
  private paint() {
    const F = this.lots, white = this.c, V = this.w3;
    for (const a of this.riders) {
      if (!a.show) continue; const m = this.mat(a.x, 0, a.z, a.ry), tag = a.body, far = Math.abs(a.x) > this.near, ax = AXLE[tag];
      F[far ? tag + "_lejos" : tag].put(m, undefined, [ax ? V.set(a.roll, 0, 0) : a.c2, white.set("#1b1f27"), a.c]);
      F[tag + "_blanca"].put(m, white.setRGB(5, 5.4, 6)); F[tag + "_roja"].put(m, white.setRGB(1.1 + 5 * a.brake, 0.04 + 0.16 * a.brake, 0.04 + 0.12 * a.brake));
      { const [nx, ny, nz] = NOSE[tag], D = Math.abs(a.x), g = (this.place === "ciudad" ? 1 : this.place === "bosque" ? 0.6 : 0.3) * Math.max(0, 1 - D / 200), w = nz ? 1 : 0.6; if (g > 0.02 && a.kind !== "bici") { if (a.dir < 0) for (const s of nz ? [-nz, nz] : [0]) F.brillo.put(this.mat(a.x + nx + 0.1, ny, a.z + s, 0, 0.5 + Math.min(1.6, D / 42)), white.setRGB(0.8 * g, 0.88 * g, g));
        const flat = (off: number, l: number, wd: number, c: THREE.Color) => { this.m.compose(this.v.set(a.x - a.dir * off, 0.022, a.z), this.q.identity(), this.s.set(l, 1, wd)); F.charco.put(this.m, c); }; flat(nx + 2.6, 6.4, 2.9 * w, white.setRGB(0.2 * g, 0.215 * g, 0.235 * g)); if (a.brake > 0.04) flat(-nx - 0.7, 2.6, 2.2 * w, white.setRGB(0.2 * g * a.brake, 0.01 * g * a.brake, 0.007 * g * a.brake)); this.mat(a.x, 0, a.z, a.ry); } }
      const d = DIM[a.kind]; this.m.compose(this.v.set(a.x, 0.012, a.z), this.q, this.s.set(d[0], 1, d[2])); F.sombra.put(this.m);
    }
    for (const w of this.walkers) { if (!w.show) continue; const c = w.cols; V.set(w.ph % 6.28318, w.amp, c[2].b); F[Math.hypot(w.x, w.z) < this.near * 0.55 ? w.mesh : w.mesh + "_lejos"].put(this.mat(w.x, w.y, w.z, w.ry, w.tall), undefined, [c[0], c[1], V, c[3], c[4]]); this.m.compose(this.v.set(w.x, w.y + 0.014, w.z), this.q, this.s.set(0.7, 1, 0.6)); F.sombra.put(this.m); }
    for (const k in F) if (!k.startsWith("semaforo")) F[k].end();
  }
  /** cada paso tiene dos postes: el nuestro al otro lado del cruce, a la derecha, y el de quien viene de frente, igual para su sentido */
  private lightsUp(W: number, limit: number) {
    const x0 = ((W % L) + L) % L; this.signs.length = 0; const off = this.c, k = this.place ? 1 : 0;
    for (let r = 0; r < 4; r++) {
      const cx = x0 + (r - 2.5) * L + 21.6, l = k ? this.lightAt(W - cx) : "verde", ped = l === "rojo" && this.stop.t > 0.4 && this.stop.t < 9.5; if (cx < -250 || cx > Math.min(120, limit - 6)) continue;
      for (const s of [1, -1]) {
        const px = cx - 2.6 * s, pz = 1.75 - 7.6 * s, ry = s > 0 ? 0 : Math.PI; this.lots[Math.abs(px) < this.near ? "semaforo" : "semaforo_lejos"].put(this.mat(px, 0.13, pz, ry), undefined, [off.set("#000"), off, off.setRGB(0.62, 0.42, 0.05)]);
        for (const [d, h, ox] of HEADS) (["rojo", "ambar", "verde"] as Light[]).forEach((n, i) => { const lit = n === l, x = px + (ox + 0.012) * s, y = 0.13 + h + (1 - i) * 0.35, z = pz + d * s; if (i === 0) off.setRGB(lit ? 7 : 0.05, lit ? 0.32 : 0.004, lit ? 0.2 : 0.004); else if (i === 1) off.setRGB(lit ? 6 : 0.045, lit ? 2.6 : 0.022, lit ? 0.2 : 0.002); else off.setRGB(lit ? 0.3 : 0.004, lit ? 5 : 0.034, lit ? 2.4 : 0.02); this.lamps.put(this.mat(x, y, z, ry), off); if (lit) this.halo.put(this.mat(x + 0.24 * s, y, z, ry), off.multiplyScalar(0.16)); });
        // muñecos: miran al otro lado de la calzada
        for (const g of [0, 1]) { const lit = g === (ped ? 1 : 0), b = lit ? 4 : 0.03; this.men.put(this.mat(px + 0.28 * s, 0.13 + (g ? 2.16 : 2.46), pz + 0.306 * s, s > 0 ? 0 : Math.PI), g ? off.setRGB(b * 0.1, b, b * 0.55) : off.setRGB(b, b * 0.07, b * 0.05), [this.w3.set(g, 0, 0)]); }
      }
      if (k) this.signs.push({ kind: "semaforo", x: cx - 2.6 + 0.2, y: 0.13, z: 0, ry: 0, v: 0, show: cx < 0, seen: this.sign[r] ?? 0, light: l });
    }
    for (const q of [this.lots.semaforo, this.lots.semaforo_lejos, this.lamps, this.halo, this.men]) q.end(); if (k) { const n = this.riders.length + this.walkers.length; this.things.length = Math.min(this.things.length, n); this.things.push(...this.signs); }
  }
  private sign: number[] = [];

  /** qué alcanza la cámara elegida: abanicos [x, z, rumbo, apertura, alcance] */
  detect(cone: readonly (readonly number[])[] | null, flip: number, dt: number, snd: Sound) {
    const P = this.lines?.geometry; if (!P || !this.root.visible) return; const pos = P.attributes.position as THREE.BufferAttribute, col = P.attributes.color as THREE.BufferAttribute; let n = 0, fresh = false; const base_ = this.riders.length + this.walkers.length;
    this.things.forEach((o, i) => {
      let hit = false; if (cone && o.show) for (const [x, z, a, w, r] of cone) { const dx = o.x - x, dz = o.z - z * flip, D = Math.hypot(dx, dz); if (D > Math.min(r, o.kind === "semaforo" ? 75 : o.kind === "persona" ? 42 : 62)) continue; let da = (Math.atan2(dz, dx) * 180) / Math.PI - a * flip; da = Math.abs(((da + 540) % 360) - 180); if (da < w / 2 - 2) { hit = true; break; } }
      const old = o.seen; o.seen += ((hit ? 1 : 0) - o.seen) * (1 - Math.exp(-dt * 7)); if (hit && old < 0.12 && o.seen >= 0.12 && Math.hypot(o.x, o.z) < 34) fresh = true; if (o.kind === "semaforo") this.sign[i - base_] = o.seen; if (o.seen < 0.03 || n >= 24) return;
      const [l, h, w, cy] = DIM[o.kind], c = Math.cos(o.ry), s = Math.sin(o.ry), g = 1 + (1 - o.seen) * 0.5, hs = [(l / 2 + 0.08) * g, (h / 2) * g, (w / 2 + 0.08) * g], ar = Math.min(0.42, h * 0.24), rgb = o.light === "rojo" ? [1, 0.3, 0.24] : o.light === "ambar" ? [1, 0.7, 0.2] : o.light === "verde" ? [0.36, 1, 0.68] : o.kind === "persona" ? [1, 0.83, 0.5] : [1, 1, 1]; let q = n * 48;
      for (const X of [-1, 1]) for (const Y of [-1, 1]) for (const Z of [-1, 1]) for (let k = 0; k < 3; k++) for (const e of [0, 1]) { const v = [X * hs[0], Y * hs[1], Z * hs[2]]; if (e) v[k] -= [X, Y, Z][k] * Math.min(ar, hs[k] * 0.7); pos.setXYZ(q, o.x + c * v[0] + s * v[2], o.y + cy + v[1], o.z - s * v[0] + c * v[2]); col.setXYZW(q, rgb[0], rgb[1], rgb[2], o.seen * 0.95); q++; } n++;
    });
    P.setDrawRange(0, n * 48); this.lines.visible = n > 0; if (n) pos.needsUpdate = col.needsUpdate = true; if (fresh) snd.play("detecta", { gap: 0.9, g: 0.8 });
  }
  /** caja de un objeto, para rotularlo */
  static box(o: Thing) { return DIM[o.kind]; }
}
