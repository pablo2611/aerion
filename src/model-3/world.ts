// Paisajes modelados en Blender: un tramo que se repite, un fondo fijo y un cielo. Lluvia, asfalto mojado y mar en vivo.
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { draco } from "./draco";
import type { Tier } from "./tier";
import { A, K, PIV, SW, T } from "./wipers";

export type PlaceId = "ciudad" | "bosque" | "costa" | "desierto";
const base = import.meta.env.BASE_URL + "model-3/", L = 96, REP = 4;
/** sol en coordenadas de three, niebla y luz sobre el coche */
export const LOOK: Record<PlaceId, { sun: [number, number, number]; sunC: string; sunI: number; fog: string; near: number; far: number; sky: number; env: number; hemi: number }> = {
  ciudad: { sun: [-0.3, 0.9, 0.4], sunC: "#9fb4d8", sunI: 1, fog: "#46587a", near: 25, far: 250, sky: 1.7, env: 1.6, hemi: 0.7 },
  bosque: { sun: [-0.22, 0.42, 0.97], sunC: "#ffe2b0", sunI: 3, fog: "#b9c4b8", near: 8, far: 150, sky: 1, env: 0.85, hemi: 0.35 },
  costa: { sun: [-0.42, 0.55, 0.91], sunC: "#fff0d8", sunI: 3, fog: "#c3d3dd", near: 120, far: 1100, sky: 1, env: 1, hemi: 0.5 },
  desierto: { sun: [-0.59, 0.3, 0.81], sunC: "#ffc081", sunI: 3.2, fog: "#d9a988", near: 90, far: 900, sky: 1, env: 0.9, hemi: 0.25 },
};
const NOISE = `float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);} float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+1.),f.x),f.y);}`;
type Built = { move: THREE.Group; far: THREE.Group; sky: THREE.Texture; roads: THREE.Object3D[] };

export class World {
  /** la calle solo existe por delante de este plano mientras el aparcamiento sigue a la vista */
  cut = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 1e5);
  root = new THREE.Group(); built: Partial<Record<PlaceId, Built>> = {}; on: PlaceId | "" = ""; rain = new THREE.Group();
  private u = { t: { value: 0 }, d: { value: 0 }, wet: { value: 0 }, refl: { value: null as THREE.Texture | null }, res: { value: new THREE.Vector2(1, 1) }, asf: { value: null as THREE.Texture | null }, are: { value: null as THREE.Texture | null }, tie: { value: null as THREE.Texture | null }, sun: { value: new THREE.Vector3() }, vel: { value: new THREE.Vector3() }, tau: { value: 9 }, cab: { value: 0 }, car: { value: 1 }, dim: { value: 1 }, seam: { value: 1e5 }, wetK: { value: 1 } };
  private sky: THREE.Mesh; private leaf?: THREE.Texture; private busy: Partial<Record<PlaceId, Promise<void>>> = {}; private ld = new GLTFLoader(); private tl = new THREE.TextureLoader(); private sea: THREE.Mesh;
  private rtR: THREE.WebGLRenderTarget; private rtO: THREE.WebGLRenderTarget; glass: THREE.ShaderMaterial; private mats: Record<string, THREE.Material> = {};

  constructor(private tier: Tier) {
    this.ld.setDRACOLoader(draco());
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 48, 24).rotateY(Math.PI), new THREE.MeshBasicMaterial({ side: THREE.BackSide, fog: false, depthWrite: false, toneMapped: false, clippingPlanes: [this.cut] })); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.root.add(this.sky);
    const mk = (w: number) => new THREE.WebGLRenderTarget(w, w, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }); this.rtR = mk(8); this.rtO = mk(8); this.u.refl.value = this.rtR.texture;
    this.sea = this.mkSea(); this.root.add(this.sea); this.glass = this.mkGlass(); this.mkRain(); this.root.add(this.rain); this.root.visible = false;
  }

  private async tex(f: string, srgb: boolean, rep = true) { const t = await this.tl.loadAsync(base + "mundo/" + f); t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; }

  private mat(k: string): THREE.Material {
    if (this.mats[k]) return this.mats[k]; const card = k === "hoja";
    const m = new THREE.MeshBasicMaterial({ vertexColors: true, clippingPlanes: [this.cut], side: card || k === "muro" || k === "corteza" || k === "acera" ? THREE.DoubleSide : THREE.FrontSide }); m.color.setScalar(2); if (k === "luzlejos" || k === "torre") m.fog = false;
    if (card) { m.map = this.leaf!; m.alphaTest = 0.42; m.alphaToCoverage = true; }
    const ground = k === "via" || k === "arena" || k === "tierra" || k === "acera", U = this.u, wet = k === "via" || k === "acera", rock = k === "piedra" || k === "muro" || k === "corteza" || k === "fondo";
    if (ground || card || rock || k === "cristal") m.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uT: U.t, uD: U.d, uWet: U.wet, uRefl: U.refl, uRes: U.res, uAsf: U.asf, uAre: U.are, uTie: U.tie });
      s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; uniform float uT,uD; ${card ? "attribute vec3 aL;" : ""}`)
        .replace("#include <begin_vertex>", `#include <begin_vertex>\n vec4 w0=vec4(transformed,1.);\n#ifdef USE_INSTANCING\n w0=instanceMatrix*w0;\n#endif\n w0=modelMatrix*w0; ${card ? "float ph=w0.x*.35+w0.z*.4-uD*.35; transformed.x+=sin(uT*1.3+ph)*.012*transformed.y; transformed.z+=cos(uT*1.05+ph*1.3)*.010*transformed.y; vColor.rgb*=aL;" : ""} vW=w0.xyz;`);
      const col = k === "via" ? "float a1=texture2D(uAsf,q*.42).r, a2=texture2D(uAsf,q*.031).r; diffuseColor.rgb*=mix(1.,.45+1.1*a1,near)*(.72+.56*a2);"
        : k === "arena" ? "float a1=texture2D(uAre,q.yx*vec2(.16,.13)+vec2(0.,q.x*.05)).r, a2=texture2D(uTie,q*.06).r; diffuseColor.rgb*=mix(1.,.62+.76*a1,near)*(.8+.4*a2);"
        : k === "acera" ? "float a1=texture2D(uAsf,q*.5).r; vec2 j=abs(fract(q/1.5)-.5); diffuseColor.rgb*=(.7+.6*a1)*mix(1.,smoothstep(.5,.485,max(j.x,j.y))*.45+.55,near);"
        : ground ? "float a1=texture2D(uTie,q*.55).r, a2=texture2D(uTie,q*.07).r, a3=texture2D(uTie,q*1.9).r; diffuseColor.rgb*=mix(1.,.3+.75*a1+.65*a3,near)*(.62+.76*a2);"
        : rock ? `float a1=texture2D(uTie,vec2((q.x+q.y)*${k === "corteza" ? "2.6" : "1."},vW.y*${k === "corteza" ? ".35" : "1."})*.5).r; diffuseColor.rgb*=mix(1.,${k === "corteza" ? ".25+1.5*a1" : ".72+.56*a1"},near);` : "";
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vW; uniform float uT,uD,uWet; uniform sampler2D uRefl,uAsf,uAre,uTie; uniform vec2 uRes; ${wet ? NOISE + ` vec2 ring(vec2 p,float t){vec2 i=floor(p),f=fract(p)-.5; float h=h21(i),k=fract(t*1.3+h); vec2 o=(vec2(h21(i+7.),h21(i+13.))-.5)*.5, d=f-o; float r=length(d),w=smoothstep(.06,.0,abs(r-k*.42))*(1.-k)*step(.35,h21(i+floor(t*1.3+h))); return normalize(d+1e-4)*w;}` : ""}`)
        .replace("#include <alphamap_fragment>", `#include <alphamap_fragment>\n{ float dist=length(vW-cameraPosition); float near=exp(-dist*.016); vec2 q=vW.xz-vec2(uD,0.); ${col}
        ${wet ? `if(uWet>.01){ float pd=smoothstep(.40,.64,vn(q*vec2(.22,.5))+.16*vn(q*1.7)); vec2 rp=(ring(q*2.6,uT)+ring(q*3.7+9.,uT+.4))*exp(-dist*.09); vec2 n=(vec2(vn(q*3.+uT*.5),vn(q*3.+40.-uT*.5))-.5)*.02*pd+rp*.05+(vec2(texture2D(uAsf,q*.7).r,texture2D(uAsf,q*.7+.37).r)-.5)*(1.-pd)*.05; vec3 V=normalize(cameraPosition-vW); float fr=.045+.955*pow(1.-clamp(V.y,0.,1.),4.); vec2 sc=gl_FragCoord.xy/uRes+n*vec2(.6,1.5); vec3 R=texture2D(uRefl,sc,mix(3.4,.6,pd)).rgb; R=mix(R,(texture2D(uRefl,sc+vec2(0.,.028),3.).rgb+texture2D(uRefl,sc-vec2(0.,.028),3.).rgb)*.5,.45); diffuseColor.rgb=diffuseColor.rgb*mix(1.,.5,uWet)+R*uWet*mix(.5,1.,pd)*clamp(fr*1.35,0.,.92); }` : ""} }`);
      if (card) s.fragmentShader = s.fragmentShader.replace("#include <map_fragment>", "#include <map_fragment>\n diffuseColor.a=clamp(diffuseColor.a*1.25,0.,1.);");
    };
    m.customProgramCacheKey = () => "mundo-" + k; m.name = k; return (this.mats[k] = m);
  }

  private ahead: Partial<Record<PlaceId, Promise<unknown>>> = {};
  /** trae los archivos de un paisaje a la caché del navegador */
  fetchAhead(id: PlaceId) { return (this.ahead[id] ??= this.built[id] ? Promise.resolve() : Promise.all([`3d/m-${id}.glb`, `mundo/cielo_${id}.webp`].map((f) => fetch(base + f, { priority: "low" }).then((r) => r.blob()))).catch(() => { delete this.ahead[id]; })); }
  load(id: PlaceId) { return (this.busy[id] ??= this.build(id).catch((e) => { console.error(e); delete this.busy[id]; })); }
  private async build(id: PlaceId) {
    const U = this.u; if (!this.leaf) { const [a, b, c, d] = await Promise.all([this.tex("hojas.webp", true, false), this.tex("d_asfalto.webp", false), this.tex("d_arena.webp", false), this.tex("d_tierra.webp", false)]); a.flipY = false; this.leaf = a; U.asf.value = b; U.are.value = c; U.tie.value = d; }
    const [g, sky] = await Promise.all([this.ld.loadAsync(`${base}3d/m-${id}.glb`), this.tex(`cielo_${id}.webp`, true, false)]); sky.wrapS = THREE.RepeatWrapping; sky.repeat.y = 1.6; sky.offset.y = -0.6;
    const move = new THREE.Group(), far = new THREE.Group(), roads: THREE.Object3D[] = [], sets = new Map<string, { geo: THREE.BufferGeometry; k: string; m: THREE.Matrix4[]; l: number[][] }>();
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const k = (m.material as THREE.Material).name;
      if (o.name.startsWith("F_")) { const q = new THREE.Mesh(m.geometry, this.mat(k)); if (id === "ciudad" && k === "fondo") q.material = this.mat("torre"); q.applyMatrix4(m.matrixWorld); far.add(q); return; }
      const key = m.geometry.uuid; let s = sets.get(key); if (!s) sets.set(key, (s = { geo: m.geometry, k, m: [], l: [] })); s.m.push(m.matrixWorld.clone()); s.l.push((o.userData.l as number[]) ?? [1, 1, 1]);
    });
    // la vegetacion menuda se aclara en equipos modestos
    const thin = this.tier.name === "baja" ? 0.5 : 1, T = new THREE.Matrix4();
    for (const s of sets.values()) for (let r = 0; r < REP; r++) {
      // un InstancedMesh por tramo: asi se descarta lo que queda fuera de cuadro
      const keep = s.m.length > 14 ? s.m.filter((_, i) => i / s.m.length < thin || thin === 1) : s.m, geo = s.geo.clone(), im = new THREE.InstancedMesh(geo, this.mat(s.k), keep.length), l = new Float32Array(keep.length * 3);
      keep.forEach((m, i) => { im.setMatrixAt(i, T.makeTranslation((r - 2.5) * L, 0, 0).multiply(m)); l.set(s.l[i], i * 3); }); geo.setAttribute("aL", new THREE.InstancedBufferAttribute(l, 3)); im.computeBoundingSphere(); move.add(im); if (s.k === "via" || s.k === "acera") roads.push(im);
    }
    move.visible = far.visible = false; this.root.add(move, far); [move, far].forEach((q) => q.traverse((o) => o.layers.enable(1))); this.built[id] = { move, far, sky, roads };
  }
  show(id: PlaceId | "") {
    if (id === this.on) return; this.on = id; for (const [k, b] of Object.entries(this.built)) b.move.visible = b.far.visible = k === id; const b = id && this.built[id]; this.root.visible = !!b; if (!b) return;
    const m = this.sky.material as THREE.MeshBasicMaterial; m.map = b.sky; m.needsUpdate = true; this.sea.visible = id === "costa"; this.rain.visible = id === "ciudad"; this.u.wet.value = id === "ciudad" ? 1 : 0; this.u.sun.value.set(...LOOK[id].sun).normalize(); this.sky.layers.enable(1); this.sea.layers.enable(1); (this.sea.material as THREE.ShaderMaterial).uniforms.sky.value = b.sky;
  }

  /** 0 = a oscuras, 1 = a plena luz: el paisaje se enciende o se apaga entero */
  skyDim(k: number) { this.u.dim.value = k; for (const m of Object.values(this.mats)) (m as THREE.MeshBasicMaterial).color.setScalar(2 * k); k *= this.on ? LOOK[this.on].sky : 1; (this.sky.material as THREE.MeshBasicMaterial).color.setScalar(k); }
  update(t: number, dist: number, kmh: number, inside: boolean, cam: THREE.Camera) {
    this.u.t.value = t; const b = this.on && this.built[this.on]; if (!b) return; b.move.position.x = ((dist % L) + L) % L; this.u.d.value = dist; this.u.cab.value = inside ? 1 : 0; this.u.vel.value.set(kmh / 3.6, -9.4, 0.9); this.sky.position.copy(cam.position);
  }

  /** qué pases tocan: 3 los dos, 1 solo el suelo, 2 solo el cristal, 0 se quedan los de antes */
  due = 3;
  /** pases previos: reflejo del asfalto y vista exterior para las gotas del cristal */
  pre(r: THREE.WebGLRenderer, scene: THREE.Scene, cam: THREE.PerspectiveCamera, w: number, h: number, inside: boolean, hide: THREE.Object3D[] = [], flip: THREE.Object3D[] = []) {
    if (this.on !== "ciudad" || !this.built.ciudad) return; const b = this.built.ciudad, k = this.tier.name === "baja" ? 0.35 : 0.5, W = Math.max(8, Math.round(w * k)), H = Math.max(8, Math.round(h * k)); this.u.res.value.set(w, h);
    if (this.rtR.width !== W || this.rtR.height !== H) { this.rtR.setSize(W, H); this.rtO.setSize(W, H); this.due = 3; } if (!this.due) return;
    const tm = r.toneMapping, au = r.shadowMap.autoUpdate; r.toneMapping = THREE.NoToneMapping; r.shadowMap.autoUpdate = false; r.shadowMap.needsUpdate = false; cam.layers.set(1); const bg = scene.background; scene.background = null; const wasRain = this.rain.visible; this.rain.visible = false;
    if (this.due & 1) { const hv = hide.map((o) => o.visible); hide.forEach((o) => (o.visible = false)); b.roads.forEach((o) => (o.visible = false)); b.move.scale.y = b.far.scale.y = this.sky.scale.y = -1; flip.forEach((o) => (o.scale.y = -1)); r.setRenderTarget(this.rtR); r.clear(); r.render(scene, cam); b.move.scale.y = b.far.scale.y = this.sky.scale.y = 1; flip.forEach((o) => (o.scale.y = 1)); b.roads.forEach((o) => (o.visible = true)); hide.forEach((o, i) => (o.visible = hv[i])); }
    if (inside && this.due & 2) { this.glass.uniforms.res.value.set(w, h); this.glass.uniforms.out_.value = this.rtO.texture; r.setRenderTarget(this.rtO); r.clear(); r.render(scene, cam); }
    r.setRenderTarget(null); cam.layers.set(0); scene.background = bg; this.rain.visible = wasRain; r.toneMapping = tm; r.shadowMap.autoUpdate = au;
  }

  /** seam: hasta dónde llega el cielo abierto (x); wet: cuánta agua hay ya en el cristal */
  edge(seam: number, roof: number, wet: number) { this.cut.constant = seam; this.u.seam.value = roof; this.u.wetK.value = wet; }
  /** reloj de las escobillas para el cristal mojado */
  wipe(tau: number) { this.u.tau.value = tau; }

  private mkSea() {
    const g = new THREE.PlaneGeometry(2600, 1300, 1, 1).rotateX(-Math.PI / 2); const U = this.u;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: { t: U.t, d: U.d, dim: U.dim, sun: U.sun, sky: { value: null }, fogC: { value: new THREE.Color(LOOK.costa.fog) } },
      vertexShader: "varying vec3 w; void main(){ vec4 p=modelMatrix*vec4(position,1.); w=p.xyz; gl_Position=projectionMatrix*viewMatrix*p; }",
      fragmentShader: `varying vec3 w; uniform float t,d,dim; uniform vec3 sun,fogC; uniform sampler2D sky; ${NOISE}
        float hgt(vec2 p){ float a=0.; mat2 m=mat2(.8,.6,-.6,.8); float f=.16,k=.55; for(int i=0;i<5;i++){ float n=vn(p*f+vec2(t*.35,t*.28)*(1.+float(i)*.35)); a+=k*(1.-abs(2.*n-1.)); p=m*p; f*=2.05; k*=.47; } return a; }
        void main(){ vec2 p=w.xz-vec2(d,0.); vec3 V=cameraPosition-w; float D=length(V); V/=D; float e=.08+D*.0025, h=hgt(p), a=min(1.,26./D+.10)*1.15; vec3 n=normalize(vec3(-(hgt(p+vec2(e,0.))-h)/e*a*.55,1.,-(hgt(p+vec2(0.,e))-h)/e*a*.55));
        float s=-w.z-22.; float fr=.02+.98*pow(1.-max(dot(n,V),0.),5.); vec3 R=reflect(-V,n); R.y=abs(R.y)+.02; R=normalize(R); vec2 uv=vec2(.5+atan(-R.z,-R.x)*.1591549,(.5+asin(R.y)*.3183099-.375)/.625); vec3 S=textureLod(sky,uv,2.).rgb; S=S*S;
        vec3 deep=vec3(.006,.060,.095), sh=vec3(.05,.27,.27); vec3 c=mix(sh,deep,smoothstep(0.,55.,s+8.*vn(p*.05)))*(.75+.5*h); c=mix(c,S,fr*.85); c+=vec3(1.,.86,.65)*pow(max(dot(n,normalize(V+sun)),0.),420.)*2.2;
        float lap=s+1.3*vn(p*.12)*2.+.5*vn(p*.7); float w1=fract(lap/9.+t*.085), band=smoothstep(.0,.05,w1)*smoothstep(.42,.05,w1)*exp(-max(s,0.)*.055); float lace=smoothstep(.42,.62,vn(p*2.3+t*.15)*.6+vn(p*6.1)*.4); float foam=max(band*mix(lace,1.,smoothstep(.22,.04,w1)),smoothstep(2.2,.2,abs(lap-.6))*lace); foam=max(foam,smoothstep(1.02,1.2,h)*smoothstep(160.,30.,D)*lace*.6); c=mix(c,vec3(.86,.90,.90),clamp(foam,0.,1.)*.92);
        c=mix(c,pow(fogC.rgb,vec3(1.)),smoothstep(200.,1200.,D)); gl_FragColor=vec4(c*dim,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }`,
    })); m.position.set(0, -5.12, -650 - 14); m.visible = false; m.frustumCulled = false; return m;
  }

  private mkRain() {
    const n = this.tier.rain * 9, q = new THREE.PlaneGeometry(1, 1), U = this.u, seed = (c: number) => { const a = new Float32Array(c * 4); for (let i = 0; i < a.length; i++) a[i] = Math.random(); return new THREE.InstancedBufferAttribute(a, 4); }, mk = (c: number) => { const g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute("position", q.attributes.position); g.setAttribute("uv", q.attributes.uv); g.setAttribute("s", seed(c)); g.instanceCount = c; return g; };
    // gotas: cada una es una lamina fina estirada por su propia velocidad, que siempre mira a la camara
    const drops = new THREE.Mesh(mk(n), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, d: U.d, dim: U.dim, vel: U.vel, refl: U.refl, seam: U.seam },
      vertexShader: `attribute vec4 s; uniform float t,d,seam; uniform vec3 vel; varying vec2 v; varying float a; varying vec2 sc; const vec3 B=vec3(34.,15.,30.);
        void main(){ float k=.8+.45*s.w; vec3 p=s.xyz*B; p.y-=t*(-vel.y)*k; p.x+=d+t*.0; p.z+=t*vel.z*k; vec3 o=vec3(cameraPosition.x-(cameraPosition.y<1.3&&abs(cameraPosition.z)<1.?14.:0.),6.8,cameraPosition.z); p=mod(p-o+B*.5,B)-B*.5+o; vec3 dir=normalize(vec3(vel.x*.55,vel.y*k,vel.z)); vec3 V=cameraPosition-p; float D=length(V); vec3 side=normalize(cross(dir,V)); float len=(.34+.42*s.w)*(1.+length(vel.xz)*.02), wd=.0030+D*.0011; vec3 q=p+dir*position.y*len+side*position.x*wd; v=uv; a=(.35+.65*s.w)*smoothstep(.5,2.2,D)*smoothstep(19.,9.,D)*min(1.,.0042/wd*1.7); 
        vec3 c=abs(p-vec3(.0,.7,0.)); if(c.x<2.45&&c.y<.85&&c.z<1.) a=0.; if(p.y<0.||p.x>seam) a=0.; gl_Position=a==0.?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(q,1.); sc=gl_Position.xy/gl_Position.w*.5+.5; }`,
      fragmentShader: `uniform sampler2D refl; uniform float dim; varying vec2 v; varying float a; varying vec2 sc; void main(){ float x=abs(v.x-.5)*2.; float y=smoothstep(0.,.55,v.y)*smoothstep(1.,.9,v.y)+smoothstep(.12,.0,abs(v.y-.12))*.5; float b=(1.-x*x)*y; vec3 L=textureLod(refl,vec2(sc.x,1.-sc.y),4.).rgb; vec3 c=vec3(.42,.50,.62)+L*1.5; gl_FragColor=vec4(c,b*a*.95*dim*dim);
        #include <colorspace_fragment>
        }` }));
    // salpicaduras: corona que sube, se abre y cae
    const sp = new THREE.Mesh(mk(Math.round(this.tier.rain * 1.6)), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { t: U.t, d: U.d, dim: U.dim, seam: U.seam },
      vertexShader: `attribute vec4 s; uniform float t,d,seam; varying vec2 v; varying float k; float h(float n){return fract(sin(n)*43758.5453);} void main(){ float T=t*(1.9+s.w)+s.x*9.; k=fract(T); float i=floor(T); vec2 r=vec2(h(i*1.7+s.y*91.),h(i*2.3+s.z*57.)); vec3 p=vec3(cameraPosition.x+mod(r.x*30.+d-cameraPosition.x,30.)-15.-(abs(cameraPosition.z)<1.?12.:0.),-.01,-8.7+r.y*14.); float D=length(cameraPosition-p); vec3 S=normalize(cross(vec3(0.,1.,0.),cameraPosition-p)); float w=.022+.05*k,hh=.010+.05*k*(1.-k)*4.*(.6+.6*s.w); vec3 q=p+S*position.x*w+vec3(0.,(position.y+.5)*hh,0.); v=uv; vec3 c=abs(p); bool under=c.x<2.3&&c.z<.95; gl_Position=(under||D>17.||p.x>seam)?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(q,1.); }`,
      fragmentShader: `uniform float dim; varying vec2 v; varying float k; void main(){ float x=v.x*2.-1.; float rim=smoothstep(.22,.0,abs(abs(x)-v.y*.85-.1)); float jets=.55+.45*sin(x*17.); float dots=smoothstep(.16,.06,length(vec2((fract(v.x*4.)-.5)*.5,v.y-.86+.25*abs(x)))); float a=(rim*jets*.35+dots)*(1.-k)*(1.-k); gl_FragColor=vec4(vec3(.62,.70,.82),a*.42*dim);
        #include <colorspace_fragment>
        }` }));
    for (const m of [drops, sp]) { m.frustumCulled = false; m.renderOrder = 4; this.rain.add(m); }
  }

  private mkGlass() {
    return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { t: this.u.t, tau: this.u.tau, amt: this.u.wetK, out_: { value: null }, res: { value: new THREE.Vector2(1, 1) }, vel: this.u.vel },
      vertexShader: "varying vec3 p; varying vec3 n; void main(){ p=position; n=normal; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }",
      fragmentShader: `varying vec3 p; varying vec3 n; uniform float t,tau,amt; uniform sampler2D out_; uniform vec2 res; ${NOISE}
        // segundos desde que pasó la goma por este punto del cristal (9 = no llega)
        float since(vec2 q,vec4 P){ vec2 d=vec2((q.x-P.x)*${K.toFixed(3)},q.y-P.y); float r=length(d); if(r<P.w*.14||r>P.w) return 9.; float a=(atan(d.x,d.y)-P.z)/${SW.toFixed(3)}; if(a<0.||a>1.) return 9.; float t1=acos(1.-2.*a)/6.28318*${A.toFixed(3)}, t2=${A.toFixed(3)}-t1; return tau>=t2?tau-t2:tau>=t1?tau-t1:tau+${T.toFixed(3)}-t2; }
        vec3 h3(float n_){ vec3 q=fract(vec3(n_)*vec3(.1031,.11369,.13787)); q+=dot(q,q.yzx+19.19); return fract(vec3((q.x+q.y)*q.z,(q.x+q.z)*q.y,(q.y+q.z)*q.x)); }
        float saw(float b,float x){ return smoothstep(0.,b,x)*smoothstep(1.,b,x); }
        // gotas que resbalan con su estela
        vec2 run(vec2 uv,float T){ vec2 U0=uv; uv.y+=T*.62; vec2 a=vec2(6.,1.), g=a*2., id=floor(uv*g); uv.y+=h21(vec2(id.x,3.1)); id=floor(uv*g); vec3 r=h3(id.x*35.2+id.y*2376.1); vec2 st=fract(uv*g)-vec2(.5,0.); float x=r.x-.5, w=sin(U0.y*20.+sin(U0.y*20.)); x+=w*(.5-abs(x))*(r.z-.5); x*=.7; float ti=fract(T*.8+r.z), y=(saw(.86,ti)-.5)*.9+.5; float dd=length((st-vec2(x,y))*a.yx), m=smoothstep(.40,.0,dd); float rr=sqrt(smoothstep(1.,y,st.y)), cd=abs(st.x-x), tr=smoothstep(.23*rr,.15*rr*rr,cd), fr=smoothstep(-.02,.02,st.y-y); tr*=fr*rr*rr; float yy=fract(U0.y*10.)+(st.y-.5); float dr=length(st-vec2(x,yy)); float tw=max(0.,sin(U0.y*120.)-st.y)*tr*fr*r.z; m+=smoothstep(.3,.0,dr)*rr*fr*r.z; return vec2(m,tr+tw*.0); }
        float still(vec2 uv,float T){ uv*=34.; vec2 id=floor(uv); uv=fract(uv)-.5; vec3 r=h3(id.x*107.45+id.y*3543.654); float d=length(uv-(r.xy-.5)*.7), f=saw(.025,fract(T*.55+r.z)); return smoothstep(.32*(.4+.8*r.y),0.,d)*fract(r.z*10.)*f; }
        vec2 gotas(vec2 uv,float T){ float s=still(uv,T); vec2 a=run(uv*1.15,T*.55), b=run(uv*2.1+3.7,T*.55); float c=s*.8+a.x+b.x*.75; return vec2(smoothstep(.25,1.,c),max(a.y,b.y)); }
        void main(){ vec2 uv=abs(n.z)>.62?vec2(p.x,p.y*1.15):vec2(p.z,p.y*1.9); uv*=.95; float T=t*.42; vec2 e=vec2(.0016,0.); vec2 c=gotas(uv,T); vec2 g=vec2(gotas(uv+e.xy,T).x-c.x,gotas(uv+e.yx,T).x-c.x);
        float S=9.; vec2 bq=vec2(p.x,-p.z); if(abs(n.z)<=.62&&p.x<1.42) S=min(since(bq,vec4(${PIV[0].map((v) => v.toFixed(3)).join(",")})),since(bq,vec4(${PIV[1].map((v) => v.toFixed(3)).join(",")})));
        // recién barrido queda limpio; las gotas vuelven una a una
        float grow=smoothstep(.04,1.5,S), seed=vn(uv*26.); float keep=S>8.?1.:smoothstep(seed*.9,seed*.9+.35,grow); c*=keep; g*=keep;
        float film=S>8.?0.:exp(-S*7.); float comb=vn(vec2(length(bq-vec2(.4,-.3))*150.,t*3.)); g+=film*(comb-.5)*.05; vec2 sc=gl_FragCoord.xy/res; vec3 col=textureLod(out_,sc-g*vec2(.62,.8),.4+1.4*c.x).rgb; float m=clamp(c.x*1.7,0.,1.); col*=.80+.35*smoothstep(-.3,.3,g.y)+.0; col+=pow(clamp(-g.x*1.2+g.y*1.6,0.,1.),2.5)*.22; 
        float mist=.16*(1.-c.y*.9)*(S>8.?1.:.12+.88*grow)+film*.10*comb; vec3 bl=textureLod(out_,sc,3.6).rgb*1.03; vec3 o=mix(bl,col,m); gl_FragColor=vec4(o,max(m*.95,mist)*(abs(n.z)>.62?.45:1.)*amt);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        }` });
  }
}
