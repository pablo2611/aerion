import * as THREE from "three";
import "./net";
import { Sound, type Line, type Loop } from "./sound";
import { Car, PAINTS } from "./car";
import { Field, type Mode } from "./field";
import { LOOK, World, type PlaceId } from "./world";
import { drawSignature } from "./signature";
import { Governor, pickTier } from "./tier";
import { CAP, HOME, STATIONS, WLTP, level, minutes, power, span, P0 } from "./charge";
import { Cams, VIEWS } from "./cams";
import { clean } from "./plate";
import { EDGE, SITE, Site, type SiteId } from "./site";
import { Mirrors } from "./mirrors";
import { Traffic } from "./traffic";
import { Tags } from "./tags";
import VOZ from "./voz.json";
import { Menu } from "./menu";
import type { Side } from "./signals";
import { glass } from "./glass";
import { Film, SAY2 } from "./film";
import { Week, plan as weekPlan } from "./week";
import { Viz } from "./viz";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const cl = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const ss = (x: number, a: number, b: number) => { const t = cl((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
const LIME = new THREE.Color(PAINTS[0].bg), INK = new THREE.Color("#131518"), ACC = new THREE.Color(PAINTS[0].acc);

/** kmh: a lo que se circula dentro; lim: lo que marca la señal */
const PLACES: { id: PlaceId; name: string; say: string; snd: Loop; vol: number; kmh: number; lim: number }[] = [
  { id: "ciudad", name: "Ciudad", say: "Lluvia sobre el techo de cristal.", snd: "lluviaFuera", vol: 0.7, kmh: 48, lim: 50 },
  { id: "bosque", name: "Bosque", say: "Una sola marcha, monte arriba.", snd: "bosque", vol: 1.5, kmh: 72, lim: 80 },
  { id: "costa", name: "Costa", say: "La costa, con batería de sobra.", snd: "costa", vol: 1.2, kmh: 86, lim: 90 },
  { id: "desierto", name: "Desierto", say: "Autopilot para la recta larga.", snd: "desierto", vol: 1.3, kmh: 112, lim: 120 },
];

// ---------- estado ----------
const S = { word: "MODEL 3", place: 0, held: false, r: 0, c: 0, up: false, st: 0, pct: 100, km: WLTP, kmh: 0, dist: 0, u: 0, yaw: 0, yawV: 0, drag: false, days: 45, src: 2, vs: 2, kind: "estacion" as SiteId, b: 0, l: 0, d: 0, v: 0, dim: 1, door: 0, rear: 0, base: 0, ask: 0, askT: -1, temp: 21, acc: 0, tog: { luz: false, inter: false, capo: false, mal: false, puertas: false }, tk: { luz: 0, inter: 0, capo: 0, mal: 0, puertas: 0 }, name: "MODEL 3", trav: 0, tv: 0, cx: 0, in: 0, site: 0, born: -1, film: -1, night: 0 };
type Tog = keyof typeof S.tog;
/** el recorrido r incluye batería, carga, interior y cámaras; u es el del coche visto desde fuera */
const toU = (r: number) => (r < 0.22 ? (r / 0.22) * 0.45 : r < 0.86 ? 0.45 + ((r - 0.22) / 0.64) * 0.13 : r < 1 ? 0.58 + ((r - 0.86) / 0.14) * 0.42 : r < 3 ? r : r < 4 ? 3 + (r - 3) * 0.93 : r < 5 ? 3.93 : r < 6 ? 3.93 + (r - 5) * 0.97 : r < 9 ? 4.9 : r < 10 ? 6 : r - 4), LAST = 11;
const snd = new Sound();
const sections = ["palabra", "llega", "tuyo", "abre", "bateria", "dias", "carga", "llave", "dentro", "camaras", "acelera", "fin"].map($);
let tops: number[] = [], hs: number[] = [];

// ---------- interfaz ----------
$("paints").innerHTML = PAINTS.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}" aria-label="${p.name}" style="--c:${p.hex}"><span aria-hidden="true">${p.name}</span></button>`).join("");
$("places").innerHTML = PLACES.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}">${p.name}</button>`).join("");
$("stations").innerHTML = STATIONS.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}">${p.city}</button>`).join("");
$("views").innerHTML = VIEWS.map((p, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}">${p.id}</button>`).join("");
/** la pastilla del selector se desliza hasta el botón elegido */
const slide = (box: HTMLElement) => { const b = box.querySelector<HTMLElement>('[aria-pressed="true"]'); box.classList.toggle("none", !b); if (!b) return; box.style.setProperty("--x", b.offsetLeft + "px"); box.style.setProperty("--w", b.offsetWidth + "px"); if (box.scrollWidth > box.clientWidth) box.scrollTo({ left: b.offsetLeft - (box.clientWidth - b.offsetWidth) / 2, behavior: "smooth" }); };
const segs = [...document.querySelectorAll<HTMLElement>(".seg")];
const press = (box: Element, b: Element) => { box.querySelectorAll("button").forEach((e) => e.setAttribute("aria-pressed", String(e === b))); if (box.classList.contains("seg")) slide(box as HTMLElement); };

async function boot() {
  const sign = $<HTMLCanvasElement>("sign"); let want = 0, shown = 0, ready = false;
  const canvas = $<HTMLCanvasElement>("gl"); let renderer: THREE.WebGLRenderer;
  // navegadores sin rectángulos redondeados en el lienzo
  if (!CanvasRenderingContext2D.prototype.roundRect) CanvasRenderingContext2D.prototype.roundRect = function (x: number, y: number, w: number, h: number, r?: unknown) { const q = Math.min(Number(r) || 0, Math.abs(w) / 2, Math.abs(h) / 2); this.moveTo(x + q, y); this.arcTo(x + w, y, x + w, y + h, q); this.arcTo(x + w, y + h, x, y + h, q); this.arcTo(x, y + h, x, y, q); this.arcTo(x, y, x + w, y, q); this.closePath(); };
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" }); } catch { return fallback(); }
  // leer el registro de cada sombreado obliga a esperar a la gráfica: solo con ?depura
  renderer.debug.checkShaderErrors = location.search.includes("depura");
  const pen = () => { shown += (want - shown) * 0.09; if (want - shown < 0.004) shown = want; drawSignature(sign, shown, "#f1f1ee"); if (!(ready && shown >= 1)) requestAnimationFrame(pen); }; pen();
  const tier = pickTier(renderer); document.documentElement.dataset.perfil = tier.name;
  // si el sistema retira la gráfica (suspensión, cambio de pantalla), la página vuelve al mismo punto en cuanto regresa
  let lost = false; canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; snd?.say(null); }); canvas.addEventListener("webglcontextrestored", () => location.reload());
  const gov = new Governor(tier, () => size());
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;

  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(35, 1, 0.05, 3000), bg = new THREE.Color().copy(LIME); scene.background = bg; const fog = (scene.fog = new THREE.Fog(bg, 60, 140));
  const key = new THREE.DirectionalLight("#fffdf2", 3); key.castShadow = true; key.shadow.mapSize.set(tier.shadow, tier.shadow); key.shadow.bias = -0.0004; key.shadow.normalBias = 0.025; scene.add(key, key.target);
  const hemi = new THREE.HemisphereLight("#ffffff", PAINTS[0].bg, 0.5); scene.add(hemi); const lampIn = new THREE.PointLight("#fff4e2", 0, 3.2, 1.6); lampIn.position.set(0.35, 1.2, 0); scene.add(lampIn);

  // suelo: solo recibe sombra y charco de luz, para que el horizonte desaparezca
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), grad = (stops: [number, string][]) => { const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d")!, r = g.createRadialGradient(128, 128, 0, 128, 128, 128); stops.forEach((s) => r.addColorStop(...s)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); return new THREE.CanvasTexture(c); };
  const pool = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: grad([[0, "rgba(150,156,166,.40)"], [0.45, "rgba(80,86,96,.17)"], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false, fog: false })); pool.scale.set(26, 1, 18); pool.position.y = -0.012; pool.renderOrder = -3;
  const shade = new THREE.Mesh(flat, new THREE.ShadowMaterial({ opacity: 0.42 })); shade.scale.setScalar(120); shade.position.y = -0.008; shade.receiveShadow = true; shade.renderOrder = -2;
  const under = new THREE.Mesh(flat, new THREE.MeshBasicMaterial({ map: grad([[0, "rgba(0,0,0,.95)"], [0.55, "rgba(0,0,0,.8)"], [0.8, "rgba(0,0,0,.25)"], [1, "rgba(0,0,0,0)"]]), transparent: true, depthWrite: false, fog: false })); under.scale.set(5.5, 1, 2.5); under.position.y = -0.004; under.renderOrder = -1;
  scene.add(pool, shade);

  // reflejos de estudio que cambian de color con cada escena
  const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(30, 24, 16), new THREE.MeshBasicMaterial({ side: THREE.BackSide })); es.add(dome);
  // focos con el borde difuso, para que el reflejo no corte la pintura
  const feather = (() => { const n = 64, c = document.createElement("canvas"); c.width = c.height = n; const g = c.getContext("2d")!, d = g.createImageData(n, n), e = (i: number) => ss(Math.min(i + 0.5, n - i - 0.5) / n, 0, 0.38); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.data.set([255, 255, 255, 255 * e(x) * e(y)], (y * n + x) * 4); g.putImageData(d, 0, 0); return new THREE.CanvasTexture(c); })();
  const boxes = ([[0, 13, 0, 16, 5, 5], [-15, 6, 12, 9, 7, 3], [15, 7, -11, 9, 6, 3], [0, 3.5, 18, 26, 1.1, 4]] as const).map(([x, y, z, w, h, k]) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w * 1.35, h * 1.35), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, map: feather, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.lookAt(0, 0, 0); m.userData.k = k; es.add(m); return m; });
  const grey = new THREE.Color(), envC = new THREE.Color(-1, -1, -1); let envT: THREE.WebGLRenderTarget | undefined, dry = false;
  /** los reflejos de cada lugar se calculan una vez y se guardan */
  const envs: Record<string, THREE.WebGLRenderTarget> = {}, swapEnv = (t: THREE.WebGLRenderTarget) => { if (envT && !Object.values(envs).includes(envT)) envT.dispose(); envT = t; scene.environment = t.texture; };
  const env = (c: THREE.Color, dark: number) => {
    if (Math.abs(envC.r - c.r) + Math.abs(envC.g - c.g) + Math.abs(envC.b - c.b) < 1.2 / tier.env) return; envC.copy(c);
    (dome.material as THREE.MeshBasicMaterial).color.copy(c).lerp(grey.setScalar(0.5 * (1 - dark)), 0.82 * (1 - dark)).multiplyScalar(0.8); boxes.forEach((b) => (b.material as THREE.MeshBasicMaterial).color.setScalar(b.userData.k * (1 - 0.35 * dark)));
    swapEnv(pm.fromScene(es, 0.015, 0.1, 60));
  };

  // ---------- carga ----------
  const car = new Car(), step = [0, 0, 0, 0, 0], PART = [0.34, 0.04, 0.17, 0.2, 0.25], prog = () => (want = Math.max(want, Math.min(0.985, step.reduce((a, x, i) => a + Math.min(1, x) * PART[i], 0))));
  // todo se pide a la vez: el coche, la estación, la ciudad y el tráfico
  const site = new Site(), world = new World(tier), traffic = new Traffic(tier), safe = (p: Promise<unknown>, i: number, k: number) => p.catch((e) => console.error(e)).then(() => { step[i] += k; prog(); });
  const rest = Promise.all([safe(site.load(), 2, 0.5), safe(world.load(PLACES[0].id), 2, 0.5), safe(traffic.load(() => { step[3] += 1 / 11; prog(); }), 3, 0)]);
  const film = new Film(pm);
  const week = new Week(); scene.add(week.root);
  try {
    await Promise.all([film.load(), car.load(tier, (p) => { step[0] = p; prog(); }), Promise.all([document.fonts.load('900 100px "Anybody"', "MODEL 3"), document.fonts.load('500 16px "Instrument Sans"')]).catch(() => 0).then(() => { step[1] = 1; prog(); })]);
  } catch (e) { console.error(e); return fallback(); }
  performance.mark("coche"); scene.add(car.root); car.root.add(under);
  const field = new Field(tier); scene.add(field.mesh); const land = new Field(tier); land.mode = "land"; land.amp = 0; land.mesh.castShadow = false; land.mesh.visible = false; scene.add(land.mesh);
  scene.add(site.root); const soft = new THREE.Mesh(new THREE.PlaneGeometry(16, 3.2), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.5, 1.45, 1.38), fog: false, side: THREE.DoubleSide })); soft.position.set(-2, 3.6, 9); soft.lookAt(0, 0.8, 0); soft.visible = false; scene.add(soft); scene.add(world.root); world.rain.layers.set(0);

  // ---------- camara ----------
  // u, posicion, objetivo, lente, desplazamiento en pantalla; k = cuanto se aleja en vertical
  type K = [number, number[], number[], number, number, number, number?];
  const wide: K[] = [
    [0, [0, 20, 15.5], [0, 0, 1.1], 34, 0, 0.02], [0.45, [0, 20, 15.5], [0, 0, 1.1], 34, 0, 0.02], [1.2, [-9, 4.4, 11.5], [3, 0.4, 0], 36, 0, 0], [1.6, [-7.4, 1.15, 6.1], [0.4, 0.66, 0], 33, 0.1, 0],
    [2.0, [-6.7, 1.15, 4.9], [0, 0.62, 0], 33, 0.16, 0.02], [2.14, [-6.0, 1.4, 7.1], [0, 0.6, 0], 32, 0.2, 0.05], [2.42, [-4.6, 1.5, 7.9], [0, 0.6, 0], 32, 0.2, 0.05], [2.6, [-1.9, 1.3, 6.7], [-0.35, 0.72, 1.4], 30, 0.15, 0.04], [2.84, [-1.7, 1.3, 6.6], [-0.35, 0.72, 1.4], 30, 0.15, 0.04],
    [3.2, [-6.4, 3.0, 4.4], [-0.5, 0.72, 0], 34, -0.13, -0.06], [3.42, [-6.1, 2.8, 4.8], [-0.4, 0.72, 0], 34, -0.13, -0.06], [3.68, [6.3, 2.7, 4.9], [0.5, 0.75, 0], 34, 0.14, -0.06], [3.86, [6.0, 2.5, 5.3], [0.5, 0.75, 0], 34, 0.14, -0.06], [3.93, [5.8, 2.5, 5.6], [0.4, 0.72, 0], 34, 0.06, -0.03],
    [4.1, [0, 2.3, 12.4], [0, 1.75, -0.8], 38, 0, 0.05], [4.78, [0.5, 2.3, 12.2], [0, 1.75, -0.8], 38, 0, 0.05], [4.9, [2.4, 2.6, 11], [0.8, 0.95, -0.6], 36, 0, 0.02],
    [6.0, [-3.4, 4.6, 8.2], [-0.4, 0.5, 0], 38, 0, 0], [6.18, [-6.4, 1.0, 6.2], [0.1, 0.62, 0], 34, -0.12, 0.02], [6.82, [-6.4, 1.0, 6.2], [0.1, 0.62, 0], 34, -0.12, 0.02],
    [7.25, [0, 21, 18.5], [0, 0, 1.6], 34, 0, 0.17], [8, [0, 21, 18.5], [0, 0, 1.6], 34, 0, 0.17],
  ];
  const tall: K[] = [
    [0, [0, 31.5, 19], [0, 0, 0.6], 34, 0, 0.09], [0.45, [0, 31.5, 19], [0, 0, 0.6], 34, 0, 0.09], [1.2, [-12, 5, 13], [1, 0.5, 0], 36, 0, 0.08], [1.62, [-11, 2.4, 8], [0, 0.6, 0], 34, 0, 0.12],
    [2.0, [-10.5, 2.4, 8.2], [0, 0.6, 0], 34, 0, 0.12], [2.16, [-10, 2.8, 11], [0, 0.6, 0], 34, 0, 0.15], [2.42, [-8.6, 3, 12.4], [0, 0.6, 0], 34, 0, 0.15], [2.6, [-2.6, 1.9, 9.4], [-0.45, 0.72, 1.2], 34, 0, 0.14], [2.84, [-2.3, 1.9, 9.3], [-0.45, 0.72, 1.2], 34, 0, 0.14],
    [3.2, [-10.5, 5.6, 8], [-0.2, 0.7, 0], 34, 0, -0.07], [3.42, [-10.2, 5.2, 8.5], [-0.2, 0.7, 0], 34, 0, -0.07], [3.68, [10.2, 5.2, 8.6], [0.2, 0.75, 0], 34, 0, -0.07], [3.86, [9.8, 5, 9], [0.2, 0.75, 0], 34, 0, -0.07], [3.93, [9.4, 5, 9.4], [0.2, 0.75, 0], 34, 0, 0],
    [4.2, [0, 6.4, 20], [0, 1, -1.6], 36, 0, 0.02], [4.78, [0.6, 6.2, 19.6], [0, 1, -1.6], 36, 0, 0.02], [4.9, [3, 4.6, 15], [0.8, 0.95, -0.6], 35, 0, 0.03],
    [6.0, [-6, 7.6, 11], [-0.3, 0.5, 0], 38, 0, 0.02], [6.18, [-11.6, 1.9, 5.3], [0, 0.6, 0], 34, 0, 0], [6.82, [-11.6, 1.9, 5.3], [0, 0.6, 0], 34, 0, 0],
    [7.25, [0, 31, 20], [0, 0, 1], 34, 0, 0.285], [8, [0, 31, 20], [0, 0, 1], 34, 0, 0.285],
  ];
  const spline = (xs: number[], ys: number[]) => {
    const n = xs.length, h = xs.slice(1).map((x, i) => x - xs[i]), d = h.map((q, i) => (ys[i + 1] - ys[i]) / q), m = Array(n).fill(0) as number[];
    for (let i = 1; i < n - 1; i++) m[i] = d[i - 1] * d[i] <= 0 ? 0 : (3 * (h[i - 1] + h[i])) / ((2 * h[i] + h[i - 1]) / d[i - 1] + (h[i] + 2 * h[i - 1]) / d[i]);
    return (x: number) => { let i = 0; while (i < n - 2 && x > xs[i + 1]) i++; const s = cl((x - xs[i]) / h[i]), a = s * s, b = a * s; return (2 * b - 3 * a + 1) * ys[i] + (b - 2 * a + s) * h[i] * m[i] + (-2 * b + 3 * a) * ys[i + 1] + (b - a) * h[i] * m[i + 1]; };
  };
  const path = (k: K[]) => { const x = k.map((q) => q[0]), f = (g: (q: K) => number) => spline(x, k.map(g)); return { p: [0, 1, 2].map((i) => f((q) => q[1][i])), t: [0, 1, 2].map((i) => f((q) => q[2][i])), f: f((q) => q[3]), sx: f((q) => q[4]), sy: f((q) => q[5]) }; };
  // la T de cine: la cámara baja hasta ponerse delante y se acerca muy despacio
  scene.add(film.root); const viz = new Viz(tier.name === "alta" ? 840 : tier.name === "media" ? 640 : 420); car.viz.value = viz.rt.texture; let reeled = false, adios = false; const stage = path([[0, [0, 1.5, 9.6], [0, 1.45, 0], 33, 0, 0], [0.5, [0, 1.22, 8.3], [0, 1.42, 0], 33, 0, 0], [1, [0, 1.1, 7.5], [0, 1.42, 0], 33, 0, 0]]);
  // la carga tiene su propio plano: c, posicion, objetivo, lente, desplazamiento
  const plugs = [path([
    [0, [2.4, 2.6, 11], [0.8, 0.95, -0.6], 36, 0, 0.02], [0.13, [-6.6, 2.0, 8.4], [1.5, 1.35, -1.6], 36, 0, 0.02], [0.28, [3.0, 1.32, 2.75], [2.12, 0.86, 0.75], 30, -0.17, 0.02], [0.49, [2.75, 1.22, 2.6], [2.16, 0.86, 0.78], 30, -0.17, 0.02], [0.59, [-5.6, 1.55, 7.6], [1.1, 1.28, -1.1], 38, -0.15, 0.0], [0.9, [-6.2, 1.6, 7.0], [1.1, 1.28, -1.1], 38, -0.15, 0.0], [1, [-3.6, 1.6, 5.4], [0.2, 0.95, 0.2], 36, 0, 0],
  ]), path([
    [0, [3, 4.6, 15], [0.8, 0.95, -0.6], 35, 0, 0.03], [0.13, [-7.4, 2.4, 9.6], [1.5, 1.3, -1.2], 44, 0, 0.06], [0.28, [3.6, 1.7, 3.9], [2.1, 0.86, 0.75], 34, 0, 0.1], [0.49, [3.4, 1.6, 3.7], [2.12, 0.86, 0.78], 34, 0, 0.1], [0.59, [-5.2, 2.0, 7.4], [1.5, 1.0, -0.3], 46, 0, 0.2], [0.9, [-5.6, 2.0, 7.0], [1.5, 1.0, -0.3], 46, 0, 0.2], [1, [-4, 1.7, 6.4], [0.2, 0.95, 0.2], 40, 0, 0.05],
  ])];
  // llave: del pilar al tirador, la puerta y su cerradura
  const keys = [path([
    [0, [-3.6, 1.6, 5.4], [0.2, 0.95, 0.2], 36, 0, 0], [0.13, [-0.02, 1.26, 2.0], [0.35, 1.1, 0.78], 24, -0.17, 0], [0.31, [0.12, 1.22, 1.92], [0.35, 1.1, 0.78], 22, -0.17, 0], [0.41, [-0.42, 1.12, 2.0], [0.1, 0.86, 0.87], 27, -0.17, 0], [0.5, [-0.5, 1.1, 2.0], [0.1, 0.86, 0.87], 27, -0.17, 0], [0.58, [0.5, 1.3, 3.0], [-0.1, 0.88, 0.7], 38, -0.08, 0], [0.64, [0.95, 1.35, 2.5], [-0.3, 0.9, 0.2], 46, 0, 0],
  ]), path([
    [0, [-4, 1.7, 6.4], [0.2, 0.95, 0.2], 40, 0, 0.05], [0.13, [-0.1, 1.3, 2.3], [0.35, 1.1, 0.78], 28, 0, 0.13], [0.31, [0.05, 1.25, 2.2], [0.35, 1.1, 0.78], 26, 0, 0.13], [0.41, [-0.5, 1.2, 2.5], [0.1, 0.86, 0.87], 32, 0, 0.13], [0.5, [-0.55, 1.18, 2.5], [0.1, 0.86, 0.87], 32, 0, 0.13], [0.58, [0.6, 1.4, 3.6], [-0.1, 0.88, 0.7], 44, 0, 0.08], [0.64, [1.1, 1.4, 2.8], [-0.3, 0.9, 0.2], 54, 0, 0],
  ])];
  // la radiografía, el interior y las cámaras también tienen plano propio
  const xray = [path([
    [0, [5.8, 2.5, 5.6], [0.4, 0.72, 0], 34, 0.06, -0.03], [0.16, [4.9, 2.7, 6.4], [0.1, 0.5, 0], 34, -0.14, 0.02], [0.34, [3.2, 3.7, 5.0], [0.15, 0.25, 0], 34, -0.17, 0.02], [0.42, [2.5, 3.5, 4.4], [0.15, 0.25, 0], 34, -0.17, 0.02], [0.5, [0.62, 0.66, 1.32], [-0.02, 0.19, 0.38], 30, -0.14, 0.03], [0.62, [0.36, 0.62, 1.28], [-0.22, 0.19, 0.36], 30, -0.14, 0.03], [0.72, [0.45, 1.12, 1.35], [1.3, 0.33, 0.02], 34, -0.16, 0.02], [0.87, [0.65, 1.0, 1.42], [1.32, 0.33, 0], 34, -0.16, 0.02], [1, [2.6, 2.6, 8], [0.3, 0.8, 0], 36, 0, 0],
  ]), path([
    [0, [9.4, 5, 9.4], [0.2, 0.75, 0], 34, 0, 0], [0.16, [8, 4.6, 9.8], [0.1, 0.5, 0], 34, 0, 0.12], [0.34, [5.2, 6.6, 7.6], [0.15, 0.25, 0], 34, 0, 0.17], [0.42, [4.6, 6.4, 7.2], [0.15, 0.25, 0], 34, 0, 0.17], [0.5, [0.35, 1.5, 2.2], [0.05, 0.2, 0.1], 38, 0, 0.16], [0.62, [-0.1, 1.45, 2.1], [-0.05, 0.2, 0.1], 38, 0, 0.16], [0.72, [0.35, 1.5, 1.9], [1.32, 0.33, 0], 36, 0, 0.17], [0.87, [0.5, 1.4, 1.95], [1.32, 0.33, 0], 36, 0, 0.17], [1, [4, 4.4, 12], [0.3, 0.8, 0], 36, 0, 0.05],
  ])];
  const CARDX = 0.06, seat = [path([
    [0, [0.95, 1.35, 2.5], [-0.3, 0.9, 0.2], 46, 0, 0], [0.04, [0.15, 1.2, 1.3], [-0.4, 0.88, 0.1], 54, 0, 0], [0.075, [0.38, 1.16, 0.45], [-0.3, 0.75, 0.05], 56, 0, 0], [0.11, [0.3, 1.1, 0.3], [CARDX, 0.64, 0], 33, -0.14, 0], [0.165, [0.27, 1.1, 0.28], [CARDX, 0.64, 0], 32, -0.14, 0], [0.205, [0.2, 1.06, 0.2], [-0.62, 0.86, 0.06], 50, -0.1, 0.04], [0.26, [0.16, 1.04, 0.16], [-0.62, 0.87, 0.04], 48, -0.1, 0.04],
    [0.3, [-0.13, 0.7, 0.3], [-0.7, 0.4, 0.31], 50, -0.13, 0.02], [0.345, [-0.15, 0.69, 0.3], [-0.7, 0.4, 0.31], 50, -0.13, 0.02], [0.385, [0.0, 1.0, 0.0], [-0.3, 0.83, 0.2], 42, -0.12, 0.03], [0.43, [0.0, 1.0, 0.0], [-0.3, 0.83, 0.2], 42, -0.12, 0.03], [0.5, [0.5, 1.12, 0.02], [-0.7, 0.87, 0], 58, 0, 0], [0.775, [0.5, 1.12, 0.02], [-0.7, 0.87, 0], 58, 0, 0], [0.84, [0.24, 1.04, 0.1], [-0.62, 0.86, 0.02], 45, -0.1, 0.02], [0.955, [0.2, 1.03, 0.09], [-0.62, 0.86, 0.02], 44, -0.1, 0.02], [1, [0.5, 1.12, 0.02], [-0.7, 0.87, 0], 58, 0, 0],
  ]), path([
    [0, [1.1, 1.4, 2.8], [-0.3, 0.9, 0.2], 54, 0, 0], [0.04, [0.2, 1.2, 1.3], [-0.4, 0.88, 0.1], 62, 0, 0], [0.075, [0.45, 1.16, 0.45], [-0.3, 0.75, 0.05], 64, 0, 0.03], [0.11, [0.45, 1.16, 0.34], [CARDX, 0.62, 0], 50, 0, 0.12], [0.165, [0.45, 1.16, 0.33], [CARDX, 0.62, 0], 50, 0, 0.12], [0.205, [0.42, 1.06, 0.08], [-0.62, 0.86, -0.03], 64, 0, 0.1], [0.26, [0.38, 1.05, 0.07], [-0.62, 0.86, -0.03], 64, 0, 0.1],
    [0.3, [-0.06, 0.72, 0.29], [-0.7, 0.4, 0.29], 56, 0, 0.12], [0.345, [-0.08, 0.71, 0.29], [-0.7, 0.4, 0.29], 56, 0, 0.12], [0.385, [0.04, 1.02, 0.0], [-0.3, 0.83, 0.2], 50, 0, 0.12], [0.43, [0.04, 1.02, 0.0], [-0.3, 0.83, 0.2], 50, 0, 0.12], [0.5, [0.72, 1.1, 0.03], [-0.7, 0.86, 0.02], 66, 0, 0.09], [0.775, [0.72, 1.1, 0.03], [-0.7, 0.86, 0.02], 66, 0, 0.09], [0.84, [0.42, 1.04, 0.02], [-0.62, 0.86, -0.02], 62, 0, 0.12], [0.955, [0.4, 1.03, 0.02], [-0.62, 0.86, -0.02], 62, 0, 0.12], [1, [0.72, 1.1, 0.03], [-0.7, 0.86, 0.02], 66, 0, 0.09],
  ])];
  // al salir por el techo la cámara se queda sobre la calzada: a los lados hay fachadas y farolas
  const orbit = [path([
    [0, [0.5, 1.12, 0.02], [-0.7, 0.87, 0], 58, 0, 0], [0.05, [0.5, 1.5, 0.05], [-0.7, 0.85, 0], 56, 0, 0], [0.12, [2.6, 4.4, 0.8], [-1.6, 0.6, 0], 48, -0.05, 0], [0.2, [7.6, 7.0, 1.5], [-6.5, 0.4, 0.1], 40, -0.1, -0.03], [0.88, [2.8, 7.0, 4.8], [-1.2, 0, -0.2], 42, -0.1, -0.03], [1, [-3.4, 4.6, 7.2], [-0.4, 0.5, 0], 40, 0, 0],
  ]), path([
    [0, [0.72, 1.1, 0.03], [-0.7, 0.86, 0.02], 66, 0, 0.09], [0.05, [0.66, 1.5, 0.05], [-0.7, 0.85, 0], 62, 0, 0.08], [0.12, [3.4, 5.6, 1], [-1.4, 0.5, 0], 50, 0, 0.04], [0.2, [12, 9.2, 1.4], [-6, 0.2, 0], 40, 0, 0.04], [0.88, [4, 11, 6], [-0.6, 0, 0], 42, 0, 0.04], [1, [-6, 7.6, 7.2], [-0.3, 0.5, 0], 44, 0, 0.02],
  ])];
  const cams = new Cams(tier.name === "baja" ? 384 : 640); scene.add(cams.root); const tags = new Tags($<HTMLCanvasElement>("tags")); scene.add(traffic.root, traffic.posts); cams.every = tier.name === "baja" ? 4 : 2; const mirrors = new Mirrors(tier, car.mirrors), vP = new THREE.Vector3(), vT = new THREE.Vector3(); let vF = 40, vOn = false;
  const paths = [path(wide), path(tall)]; let portrait = false, W = 1, H = 1, vh = 1;

  let dark = false; const logo = () => drawSignature($("logo"), 1, dark ? "#f1f1ee" : "#131518");
  const route = [...document.querySelectorAll<HTMLAnchorElement>("#route a")], menu = new Menu($<HTMLButtonElement>("menu"), $("route"), (v) => snd.play("toque", { r: v ? 1 : 0.84 }));
  function size() {
    W = canvas.clientWidth; H = canvas.clientHeight; vh = innerHeight; portrait = W / H < 0.95; renderer.setPixelRatio(gov.dpr); renderer.setSize(W, H, false); cam.aspect = W / H;
    tops = sections.map((s) => s.offsetTop); hs = sections.map((s) => s.offsetHeight); gTop = gal.offsetTop; gH = gal.offsetHeight; tags.size(W, H); logo(); segs.forEach(slide);
  }
  const gal = $("galeria"), strip = $("strip"); let gTop = 0, gH = 1, covered = false, inGal = false;
  const tone = (d: boolean, w: boolean, c: boolean) => { const b = document.body.classList; if (d !== dark) { dark = d; b.toggle("dark", d); logo(); } b.toggle("in", w); b.toggle("cab", c); };
  const U = () => { const y = scrollY; if (y > gTop + gH * 0.5) return LAST + cl((y - tops[LAST] + vh) / hs[LAST]); if (y >= gTop - vh * 0.02) return LAST - 0.05; let i = sections.length - 1; while (i > 0 && y < tops[i]) i--; return i + (y - tops[i]) / (i === sections.length - 1 ? Math.max(1, hs[i] - vh) : hs[i]); };
  addEventListener("resize", size);

  // ---------- participacion ----------
  const ray = new THREE.Raycaster(), nd = new THREE.Vector2(), hit = new THREE.Vector3(), plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -0.45); let mvx = 0, ptr = 0; const block = (g: number, gap: number) => snd.play((["bloque0", "bloque1", "bloque2"] as const)[Math.floor(Math.random() * 3)], { g, r: 0.8 + Math.random() * 0.55, pan: cl(hit.x / 9, -0.8, 0.8), gap });
  addEventListener("pointermove", (e) => {
    if (S.drag) { S.yawV = (e.clientX - mvx) * 0.006; S.yaw += S.yawV; mvx = e.clientX; }
    if (S.u < 1.1 || S.u > 7) { nd.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2); ray.setFromCamera(nd, cam); if (ray.ray.intersectPlane(plane, hit)) { const f = Math.min(1.1, Math.hypot(e.movementX, e.movementY) * 0.05); field.poke(hit.x, hit.z, f); field.px = hit.x; field.pz = hit.z; ptr = 1; if (f > 0.2 && field.over(hit.x, hit.z)) block(0.22 + 0.4 * f, 0.075); } }
  }, { passive: true });
  addEventListener("pointerdown", (e) => { if ((e.target as Element).closest("button,input,a,label")) return; if (S.u > 1.75 && S.u < 2.45) { S.drag = true; mvx = e.clientX; } else if (S.u < 1.1 || S.u > 7) { nd.set((e.clientX / W) * 2 - 1, 1 - (e.clientY / H) * 2); ray.setFromCamera(nd, cam); if (ray.ray.intersectPlane(plane, hit)) { field.poke(hit.x, hit.z, 9); block(1, 0.05); } } });
  for (const n of ["pointerup", "pointercancel", "blur"]) addEventListener(n, () => { S.drag = false; S.held = false; $("go").classList.remove("held"); });

  const inp = $<HTMLInputElement>("w"), picks = document.querySelector<HTMLElement>(".picks")!;
  // un solo nombre para todo: letras del suelo, chapa, pantalla, final y cartel
  const plate = $<HTMLInputElement>("plate"), setWord = (w: string) => { S.word = S.name = clean(w).trim() || "MODEL 3"; if (S.u < 2 || S.u >= 6.98) field.write(S.word, portrait ? 0.8 : S.u >= 6.98 ? 0.42 : 0.62); car.plate.set(S.name); $("mineCar").textContent = S.name; for (const e of [inp, plate]) if (e !== document.activeElement) e.value = S.word; picks.querySelectorAll("button").forEach((b) => b.setAttribute("aria-pressed", String((b as HTMLElement).dataset.w === S.word))); slide(picks); };
  inp.addEventListener("input", () => { setWord(inp.value); snd.play("tecla", { r: 0.92 + Math.random() * 0.2, gap: 0.03 }); }); inp.addEventListener("focus", () => inp.select()); $("ask").addEventListener("submit", (e) => { e.preventDefault(); inp.blur(); });
  picks.addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) { inp.value = b.dataset.w!; setWord(inp.value); snd.play("toque"); } });
  $("paints").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) { const p = PAINTS[+b.dataset.i!]; car.setPaint(+b.dataset.i!); press($("paints"), b); snd.play("pintura", { gap: 0.2 }); LIME.set(p.bg); ACC.set(p.acc); document.documentElement.style.setProperty("--acc", p.acc); document.documentElement.style.setProperty("--pearl", p.bg); } });
  const setPlace = (i: number) => { S.place = i; $("phrase").textContent = PLACES[i].say; }; setPlace(0);
  /** un paisaje nuevo se trae y se prepara con el anterior aún a la vista; solo se cambia cuando está listo */
  let going = 0; const goPlace = async (i: number) => {
    const n = ++going; if (world.built[PLACES[i].id]) return setPlace(i); const box = $("places"); box.setAttribute("aria-busy", "true");
    await world.fetchAhead(PLACES[i].id); if (n !== going) return; document.body.classList.add("cut"); await new Promise((ok) => setTimeout(ok, 230));
    await world.load(PLACES[i].id); await compileAll([[8.62, i], [8.62, i, 60]]); await compiled(); await drawAll([[8.62, i, 60]]); if (n === going) { if (world.built[PLACES[i].id]) setPlace(i); else press(box, box.children[S.place]); box.removeAttribute("aria-busy"); } last = performance.now(); requestAnimationFrame(() => requestAnimationFrame(() => document.body.classList.remove("cut")));
  };
  $("places").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) { void goPlace(+b.dataset.i!); press($("places"), b); snd.play("aire", { g: 0.7 }); } });
  let weekly = weekPlan(45, WLTP); const km = $<HTMLInputElement>("km"), setKm = () => { S.days = +km.value; const d = Math.floor(WLTP / S.days); weekly = weekPlan(S.days, WLTP); const nights = weekly.filter((q) => q.plug).length; $("nights").textContent = nights ? `Esta semana lo enchufas ${nights === 1 ? "una noche" : `${nights} noches`}. El frío y la autopista acortan la cuenta.` : "Pasas la semana entera sin enchufarlo. El frío y la autopista acortan la cuenta."; $("kmv").textContent = `${S.days} km`; $("every").textContent = `Enchúfalo cada ${d} días.`; km.style.setProperty("--p", `${((S.days - 10) / 205) * 100}%`); }; km.addEventListener("input", () => { setKm(); snd.play("tecla", { g: 0.7, r: 0.75 + S.days / 260, gap: 0.045 }); }); setKm();
  const setSt = (i: number) => { S.st = i; const q = STATIONS[i]; $("stName").textContent = q.name; $("stAt").textContent = `${q.at}, ${q.city}`; $("stNum").textContent = `${q.n} puestos`; $<HTMLAnchorElement>("stUrl").href = q.url; site.label(q.name); curve(); };
  // la curva de carga: cuanto más llena, más despacio entra
  const curve = () => { const post = S.src < 2 ? HOME[S.src].kw : STATIONS[S.st].kw; let d = ""; for (let p = P0; p <= 80; p += 2) d += `${d ? "L" : "M"}${(((p - P0) / 66) * 300).toFixed(1)} ${cy(p, post)}`; $("cvA").setAttribute("d", d); $("cvB").setAttribute("d", d); }, cy = (p: number, post: number) => (74 - (Math.min(170, power(p, post)) / 170) * 66).toFixed(1); setSt(0);
  $("stations").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) { setSt(+b.dataset.i!); press($("stations"), b); } });
  const setSrc = (i: number) => { S.src = i; $("stations").classList.toggle("off", i < 2); $("stUrl").hidden = i < 2; if (i < 2) { $("stName").textContent = HOME[i].name; $("stAt").textContent = HOME[i].at; $("stNum").textContent = ""; curve(); } else setSt(S.st);
    // de la estación a casa se cambia con un fundido, como al llegar
    const k: SiteId = i < 2 ? "garaje" : "estacion"; if (k === S.kind) S.vs = i; else { document.body.classList.add("swap"); setTimeout(() => { S.kind = i === S.src ? k : S.kind; S.vs = S.src; S.kind = S.src < 2 ? "garaje" : "estacion"; setTimeout(() => document.body.classList.remove("swap"), 80); }, 240); } };
  $("srcs").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) { setSrc(+b.dataset.i!); press($("srcs"), b); snd.play("toque"); } });
  let picked = -1; const setView = (i: number) => { if (cams.at === i && $("vMax").textContent) return; cams.at = i; const v = VIEWS[i]; $("vMax").textContent = v.max; $("vSay").textContent = v.say; press($("views"), $("views").children[i]); snd.play("camara", { gap: 0.15 }); }; setView(0);
  $("views").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) { picked = +b.dataset.i!; setView(picked); } });
  $("dock").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (!b) return; const k = b.dataset.k as Tog; S.tog[k] = !S.tog[k]; b.setAttribute("aria-pressed", String(S.tog[k])); snd.play(k === "luz" ? "tic" : "toque", { r: S.tog[k] ? 1 : 0.86 }); });
  plate.addEventListener("input", () => { const v = clean(plate.value); if (v !== plate.value) plate.value = v; setWord(v); snd.play("tecla", { r: 0.92 + Math.random() * 0.2, gap: 0.03 }); }); plate.addEventListener("focus", () => plate.select()); $("plateForm").addEventListener("submit", (e) => { e.preventDefault(); plate.blur(); });
  const toTop = () => { scrollTo({ top: 0, behavior: "instant" }); document.querySelector<HTMLElement>(".logo")?.focus({ preventScroll: true }); }; $("again").addEventListener("click", toTop);
  // Grok: tres peticiones, dichas en inglés y contestadas con voz; la página las cuenta en español
  const TALK = [
    { b: "Ruta", q: "Llévame a cargar y busca un café cerca.", a: "Hecho. Vamos a tu Supercharger, y hay una cafetería justo al lado.", act: () => STATIONS[S.st].name, sub: "Ruta en marcha" },
    { b: "Clima", q: "Oye, tengo las manos frías.", a: "Entendido. Subo el habitáculo a 23 grados y tu asiento ya se está calentando.", act: () => "23 °C y asiento caliente", sub: "Clima" },
    { b: "Autonomía", q: "¿Llego a casa sin cargar?", a: "De sobra. Tu casa está a solo 38 kilómetros y te queda mucha batería.", act: () => `${Math.round(S.km)} km disponibles`, sub: "Casa, 38 km" },
  ];
  // tiempos de la charla: aviso, pregunta, una pausa para pensar y respuesta. Los marca la grabación
  const IN = 0.5, PL = TALK.map((_, i) => { const q = VOZ[`q${i}` as Line], a = VOZ[`a${i}` as Line], at = IN + q.fin + 0.85; return { q, a: at, v: a, end: at + a.fin + 0.2 }; }), plan = () => PL[S.ask];
  const heard = (l: (string | number)[][], t: number) => l.filter((w) => t >= (w[1] as number) - 0.03).map((w) => w[0]).join(" "), loud = (e: string, t: number) => { const x = t * 25, i = Math.floor(x), g = (n: number) => (n < 0 || n >= e.length ? 0 : parseInt(e[n], 36) / 35); return g(i) + (g(i + 1) - g(i)) * (x - i); };
  /** el reloj de la charla es el del audio; sin sonido, sigue el del dibujo y se lee igual */
  function converse(k: number, dt: number) {
    if (k <= 0) { if (S.askT >= 0) { S.askT = -1; snd.say(null); caption(""); sb.classList.remove("call"); } return; } S.askT = S.askT < 0 ? 0 : S.askT + dt; const p = plan(), t = S.askT, inQ = t >= IN && t < IN + p.q.fin, inA = t >= p.a && t < p.a + p.v.fin, from = inQ ? IN : p.a, now = snd.say(inQ ? (`q${S.ask}` as Line) : inA ? (`a${S.ask}` as Line) : null, inQ || inA ? t - from : 0);
    if (now >= 0) S.askT = Math.max(from, from + now); if (S.ask === 1 && t > p.end) S.temp = 23; caption(t < IN ? "" : t < p.a - 0.3 ? `“${TALK[S.ask].q}”` : TALK[S.ask].a); sb.classList.toggle("call", !snd.awake && t < p.end + 2);
  }
  const caption = (s: string) => { const e = $("sub"); if (e.textContent !== s) { e.textContent = s; e.classList.toggle("on", !!s); } };
  function spoken(k: number) { const p = plan(), t = S.askT, q = t - IN, a = t - p.a, w = TALK[S.ask]; return { k, t, say: (q < p.q.fin ? "oye" : a < 0 ? "piensa" : a < p.v.fin ? "habla" : "hecho") as "oye", q: heard(p.q.w, q), a: heard(p.v.w, a), lvl: (b: number) => (a >= 0 ? loud(p.v.e, a - b) : loud(p.q.e, q - b)), card: ss(t, p.end, p.end + 0.35), act: w.act(), sub: w.sub }; }
  $("asks").innerHTML = TALK.map((q, i) => `<button type="button" data-i="${i}" aria-pressed="${i === 0}">${q.b}</button>`).join(""); $("asks").addEventListener("click", (e) => { const b = (e.target as HTMLElement).closest("button"); if (b) { S.ask = +b.dataset.i!; S.askT = 0; snd.say(null); press($("asks"), b); snd.forget("oye", "responde"); } });
  addEventListener("resize", () => { fbox = null; away = []; }); route.forEach((a, i) => a.addEventListener("click", (e) => { e.preventDefault(); const id = a.hash.slice(1), el = $(id), q = +(a.dataset.p ?? 0.4); scrollTo({ top: i ? el.offsetTop + (id === "fin" ? el.offsetHeight : el.offsetHeight * q) : 0, behavior: calm || Math.abs(el.offsetTop - scrollY) > vh * 5 ? "instant" : "smooth" }); }));
  const go = $("go"), hold = (v: boolean) => { S.held = v; go.classList.toggle("held", v); };
  go.addEventListener("pointerdown", (e) => { e.preventDefault(); hold(true); }); go.addEventListener("contextmenu", (e) => e.preventDefault());
  go.addEventListener("keydown", (e) => { if (e.key === " " || e.key === "Enter") { e.preventDefault(); hold(true); } }); go.addEventListener("keyup", () => hold(false));
  const sb = $("snd"); const sound = async (v: boolean, save = true) => { sb.setAttribute("aria-pressed", String(v)); await snd.toggle(v, save); }; sb.addEventListener("click", () => void sound(!snd.on));
  // el navegador pide un gesto: el primero que haya enciende el sonido, salvo que ya se apagara otra vez
  const first = (e: Event) => { if ((e.target as Element | null)?.closest?.("#snd")) return off(); if (e instanceof KeyboardEvent && /^(Tab|Escape|Shift|Control|Alt|Meta)/.test(e.key)) return; if (!snd.wanted) return off(); if (!snd.on) void sound(true, false); else void snd.ctx?.resume().catch(() => 0); setTimeout(() => { if (snd.awake) off(); }, 60); }, off = () => ["pointerup", "click", "keydown"].forEach((n) => removeEventListener(n, first as EventListener, true)); ["pointerup", "click", "keydown"].forEach((n) => addEventListener(n, first as EventListener, true));
  document.addEventListener("visibilitychange", () => { if (snd.ctx && snd.on) void (document.hidden ? snd.ctx.suspend() : snd.ctx.resume()); });
  // galeria: ampliar una imagen
  const big_ = $<HTMLDialogElement>("big"); strip.addEventListener("click", (e) => { const f = (e.target as HTMLElement).closest("button"); if (!f) return; const a = f.querySelector("img")!, b = big_.querySelector("img")!; b.src = a.src.replace("-m.webp", ".webp"); b.alt = a.alt; big_.querySelector("p")!.textContent = f.dataset.t ?? ""; big_.showModal(); snd.play("camara"); }); big_.addEventListener("click", () => big_.close());
  strip.addEventListener("focusin", (e) => { const r = (e.target as HTMLElement).closest("button")?.getBoundingClientRect(); if (r && (r.left < 0 || r.right > innerWidth)) scrollBy(0, (r.left + r.width / 2 - innerWidth / 2) * ((gH - vh) / Math.max(1, strip.scrollWidth - W))); });
  $("save").addEventListener("click", poster);

  // ---------- bucle ----------
  const says = [...document.querySelectorAll<HTMLElement>("[data-a]")].map((e) => ({ e, i: sections.indexOf(e.closest("section")!), a: +e.dataset.a!, b: +e.dataset.b! })), ask = $("ask");
  document.querySelectorAll<HTMLElement>(".say h2:not([id])").forEach((h) => { h.innerHTML = h.textContent!.split(" ").map((w, i) => `<i class="wd" style="--i:${i}"><i>${w}</i></i>`).join(" "); });
  const cA = new THREE.Color(), cB = new THREE.Color(), P = new THREE.Vector3(), Tg = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(); let last = performance.now(), amp = 1, curMode = "", frame = 0, light = -1;
  let tapped = false, flash = -9, envOf = "", swipes = 0; const buf = new THREE.Vector2(), fogC = new THREE.Color();
  function frameAt(dt: number, t: number) {
    // b, c, d, v: avance dentro de batería, carga, interior y cámaras
    const r = S.r, at = (n: number) => cl(r - n), b = (S.b = r < 5 ? at(4) : 0), c = (S.c = r < 7 ? at(6) : 0), l = (S.l = at(7) * 0.64), d = (S.d = at(8)), v = (S.v = at(9)), u = (S.u = toU(r)), pl = PLACES[S.place], ip = portrait ? 1 : 0;
    // cámara: primero se sabe dónde está, y de ahí sale si vamos dentro
    const q = paths[ip], fit = !portrait ? Math.max(1, 1.62 / cam.aspect) : Math.max(0.8, 0.5 / cam.aspect); P.set(q.p[0](u), q.p[1](u), q.p[2](u)); Tg.set(q.t[0](u), q.t[1](u), q.t[2](u)); P.sub(Tg).multiplyScalar(fit).add(Tg); let F = q.f(u), sx = q.sx(u), sy = q.sy(u); if (r > 5 && r < 6 && !portrait) sx -= 0.2 * ss(cam.aspect, 1.12, 1.3) * ss(u, 3.94, 4.1) * (1 - ss(u, 4.77, 4.9));
    const own = (e: ReturnType<typeof path>, n: number, k: number, z: number) => { v3.set(e.t[0](n), e.t[1](n), e.t[2](n)); v4.set(e.p[0](n), e.p[1](n), e.p[2](n)).sub(v3).multiplyScalar(z).add(v3); P.lerp(v4, k); Tg.lerp(v3, k); F += (e.f(n) - F) * k; sx += (e.sx(n) - sx) * k; sy += (e.sy(n) - sy) * k; }, zc = Math.max(1, (portrait ? 0.46 : 1.7) / cam.aspect);
    const dusk = (S.night = r < 1 ? ss(r, 0.2, 0.3) * (1 - ss(r, 0.84, 0.97)) : 0); if (dusk > 0) own(stage, cl((r - 0.2) / 0.75), dusk, Math.max(1, 0.74 / cam.aspect));
    if (r > 4 && r < 5) own(xray[ip], b, ss(b, 0, 0.12) * (1 - ss(b, 0.9, 1)), 1 + (zc - 1) * ss(b, 0, 0.12)); else if (r >= 6 && r < 7) own(plugs[ip], c, 1, 1 + (zc - 1) * ss(c, 0, 0.13)); else if (r >= 7 && r < 8) own(keys[ip], l, 1, zc); else if (r >= 8 && r < 9) own(seat[ip], d, 1, 1 + (zc - 1) * (1 - ss(d, 0, 0.06))); else if (r >= 9 && r < 10) {
      own(orbit[ip], v, 1, 1 + (fit - 1) * ss(v, 0.06, 0.2)); cams.flip = pl.id !== "ciudad" && cams.at === 2 ? -1 : 1; const w = VIEWS[cams.at], a = portrait ? w.up : w.at, e = vOn ? 1 - Math.exp(-dt * 2.3) : 1, wide_ = portrait ? 1 : Math.max(1, 1.35 / cam.aspect); vOn = true; v3.fromArray(a[0]).sub(v4.fromArray(a[1])).multiplyScalar(wide_); if (cams.flip < 0) { v3.z *= -1; v4.z *= 0.5; } v3.add(v4); vP.lerp(v3, e); vT.lerp(v4, e); vF += (a[2] - vF) * e;
      const k = ss(v, 0.1, 0.2) * (1 - ss(v, 0.87, 0.97)); P.lerp(vP, k); Tg.lerp(vT, k); F += (vF - F) * k; sx += ((portrait ? 0 : 0.015) - sx) * k; sy += ((portrait ? 0.06 : -0.02) - sy) * k;
    } else vOn = false;
    // coche
    S.tv = (calm ? 0 : 17) * ss(u, 1.08, 1.3) * (1 - ss(u, 1.8, 1.95)); S.trav += S.tv * dt; if (S.trav > 6000) S.trav = 0; const x = 17 * (1 - ss(u, 1.05, 1.56)) ** 1.6, parked = u > 6.98; car.root.visible = u > 1.02; if (!S.drag) { S.yaw += S.yawV; S.yawV *= Math.exp(-dt * 4); if (u < 1.9 || u > 2.45) S.yaw += (Math.round(S.yaw / 6.28319) * 6.28319 - S.yaw) * (1 - Math.exp(-dt * 7)); }
    // la calle ya está delante del aparcamiento cuando te sientas; al meter la D el coche sale y lo deja atrás
    const built = !!world.built[pl.id], out = d > 0.125 && u < 6.98 && built, inside = r > 8 && r < 10 && Math.abs(P.z) < 0.84 && P.y < 1.4 && P.x < 1.6;
    // una sola velocidad para todo: ruedas, paisaje, pantalla, lluvia y sonido. Sin D o con una puerta abierta, cero
    const drive = u > 6 && u < 7, cruise = r > 8 && r < 10, want = calm ? 0 : Math.min(traffic.cap, pl.kmh * ss(d, 0.47, 0.6) * (1 - ss(v, 0.88, 0.97))), old = S.kmh;
    if (!out || S.door > 0.001 && cruise || (cruise && d < 0.45)) S.kmh = 0; else if (S.held && drive) S.kmh = Math.min(100, S.kmh + (100 / 5.6) * dt); else if (cruise) S.kmh += (want - S.kmh) * (1 - Math.exp(-dt * (want < S.kmh ? 4 : 1.1))); else S.kmh = Math.max(0, S.kmh - 62 * dt); if ((cruise || drive) && S.kmh > traffic.cap) S.kmh = Math.max(traffic.cap, S.kmh - 30 * dt); if (S.kmh < (traffic.cap < 1 ? 0.6 : 0.05)) S.kmh = 0; S.acc += ((S.kmh - old) / Math.max(dt, 0.004) - S.acc) * (1 - Math.exp(-dt * 8)); S.dist += (S.kmh / 3.6) * dt;
    // al volver hacia arriba, el coche deshace el camino hasta su plaza
    if (r < 8.3) S.dist = 0; else if (d < 0.45 && S.dist > 0) { if (S.dist > 70) { S.dist = 14; document.body.classList.add("swap"); setTimeout(() => document.body.classList.remove("swap"), 260); } S.dist *= Math.exp(-dt * 4); if (S.dist < 0.02) S.dist = 0; }
    const gone = S.dist, here = r >= 6 && r < 9.03 && u < 6 && gone < 95 && site.at[S.kind] ? S.kind : "", K = out ? (here ? ss(gone, 3, 16) : 1) : 0, open_ = out ? (here ? ss(gone, S.kind === "garaje" ? 6.5 : 4.5, 13) : 1) : 0; if (gone === 0) S.base = 96 + EDGE[S.kind];
    traffic.update(out && built && r < 10.97, out ? pl.id : "ciudad", S.base + S.dist, S.kmh, dt, here && out ? EDGE[S.kind] + gone : 1e5, r > 8.95, drive, S.held, snd, inside ? 1 : 0, !!here && gone === 0, drive || v > 0.88); traffic.posts.visible &&= out;
    // energía: baja con el uso, sube al cargar; en carretera se gasta lo que se recorre
    S.pct = r < 5.1 ? 100 : r < 6 ? 100 - (100 - P0) * cl((r - 5.1) / 0.5) : r < 7 ? level(c) : Math.max(1, 80 - (S.dist / 1000 / WLTP) * 100); S.km = (WLTP * S.pct) / 100;
    car.root.position.set(x, 0, parked ? (portrait ? 3.9 : 5.2) * ss(u, 6.98, 7.1) : 0); const live = u > 1.95 && u < 2.93; for (const k in S.tk) { const n = k as Tog, g = S.tk[n] + ((S.tog[n] && live ? 1 : 0) - S.tk[n]) * (1 - Math.exp(-dt * 5)); S.tk[n] = g < 0.002 ? 0 : g; if (S.tog[n] && u > 3) { S.tog[n] = false; $("dock").querySelector(`[data-k=${n}]`)!.setAttribute("aria-pressed", "false"); } } const tk = S.tk;
    // para la chapa y el maletero, el coche se gira y enseña la zaga
    S.rear = Math.max(ss(u, 2.43, 2.58) * (1 - ss(u, 2.85, 2.99)), tk.mal * ss(u, 2, 2.1) * (1 - ss(u, 2.85, 2.99))); car.root.rotation.y = S.yaw - 1.92 * S.rear + 0.62 * tk.luz * (1 - S.rear) * (1 - ss(u, 2.4, 2.6)); car.root.scale.setScalar(1);
    const od = ss(u, 3.06, 3.2), back_ = 1 - ss(u, 3.76, 3.9); S.door = ss(l, 0.49, 0.6) * (1 - ss(d, 0.14, 0.19));
    car.open({ capo: Math.max(tk.capo, ss(u, 3.05, 3.2) * (1 - ss(u, 3.44, 3.58))), mal: Math.max(tk.mal, ss(u, 3.42, 3.6) * back_), di: Math.max(tk.puertas, od * back_, S.door), dd: Math.max(tk.puertas, od * back_), ti: Math.max(tk.puertas, ss(u, 3.42, 3.58) * back_), td: Math.max(tk.puertas, ss(u, 3.42, 3.58) * back_) });
    // el sitio de la carga acompaña hasta que se enciende el paisaje
    const q0 = here ? (r < 7 ? ss(c, 0, 0.09) : 1) : 0, sl = SITE[S.kind]; site.show(here, q0, out ? gone : -1); world.edge(here && out ? EDGE[S.kind] + gone : 1e5, here ? gone + (S.kind === "garaje" ? -5.3 : -3) : 1e5, open_);
    car.charge.update(r < 7 ? c : here ? 1 : 0, t, calm, S.vs, dt, STATIONS[S.st].n, here ? q0 : 1, !!here); car.charge.root.position.x = r > 7 ? gone : 0;
    // tarjeta en el pilar: las luces responden y la horquilla queda libre
    const tap = l > 0.215 && l < 0.33 && r < 8; if (tap && !tapped) { flash = t; snd.play("tarjeta"); snd.play("cerradura", { wait: 0.13 }); } tapped = tap; const ft_ = t - flash, blink = r > 7 && r < 8 && ft_ >= 0 && ft_ < 1.1 ? Math.max(0, Math.sin((ft_ / 1.1) * 6.283 * 2 - 0.4)) : 0; keyCard(l, d, r, ft_);
    const free = ss(l, 0.5, 0.52) * (1 - ss(d, 0.17, 0.19)); car.latch(ss(l, 0.4, 0.455) * (1 - ss(l, 0.58, 0.64)), free, S.door);
    // arranque: despierta al abrir, freno, palanca abajo, D
    const foot = ss(d, 0.3, 0.32) * (1 - ss(d, 0.42, 0.45)), press_ = ss(d, 0.3, 0.32), lever = ss(d, 0.392, 0.405) * (1 - ss(d, 0.412, 0.428)), gear = r >= 9 || d > 0.404 ? "D" : "P", wake = r < 6 ? 1 : r < 8 ? 0 : ss(d, 0.02, 0.05), hello = r < 8 || r >= 9 ? 0 : 1 - ss(d, 0.348, 0.366); car.pedals(foot, lever, drive ? (S.held ? 1 : 0) : r > 8 && r < 9 ? ss(d, 0.45, 0.5) * 0.5 : 0);
    S.in = inside ? 1 : 0; S.site = here ? q0 : 0;
    cues(r, u, b, c, l, d, foot, lever, gear, wake);
    const lo = Math.max(ss(u, 2.9, 3.1), live ? tk.luz : 0, dusk), night = lo, seeIn = u > 1.9; world.show(out ? pl.id : ""); car.interior.forEach((m) => (m.visible = seeIn || tier.name !== "baja")); car.cabin(inside, open_ > 0 && pl.id === "ciudad" ? world.glass : undefined); car.pack.update(b, t, dt); const ft = ss(d, 0.265, 0.3) * (1 - ss(d, 0.35, 0.38)), st = ss(d, 0.35, 0.38) * (1 - ss(d, 0.43, 0.48)); lampIn.position.set(0.35 - 0.72 * ft - 0.35 * st, 1.2 - 0.52 * ft - 0.02 * st, 0.36 * ft); lampIn.intensity = inside ? 1.1 + 1.3 * ss(d, 0.1, 0.17) * (1 - K) - 0.4 * ft : ss(d, 0.01, 0.05) * (1 - ss(d, 0.2, 0.3)) * 0.9; lampIn.color.set(ft > 0.5 ? "#f4f6ff" : "#fff4e2");
    reel(dt, r); film.update(dusk, S.film, calm); lampIn.distance = dusk > 0 ? 11 : 3.2; if (dusk > 0) { lampIn.position.set(0, 1.5, 2.6); lampIn.intensity = dusk * (1.2 + 26 * film.hit); lampIn.color.set("#ffe9e2"); }
    // los faros se apagan al cargar, parpadean con la tarjeta y vuelven al pisar el freno
    const xr = r > 4 && r < 5 ? 1 - ss(b, 0.02, 0.1) + ss(b, 0.92, 1) : 1, beams = (r < 6 ? night * xr : r < 7 ? 1 - ss(c, 0, 0.08) : r < 8 ? blink : r < 9 ? press_ : 0) * (1 - K), road = out ? K * (pl.id === "ciudad" ? 1 : pl.id === "bosque" ? 0.4 : 0.2) : 0, head = Math.max(ss(u, 1.1, 1.3) * 0.3 * (1 - ss(u, 1.9, 2.1)), live ? tk.luz : 0, u < 6.98 ? beams : 0, road), stop = Math.max(foot, out && S.kmh > 1 && S.acc < -3.5 || (out && S.kmh === 0 && traffic.cap < 1) ? 1 : 0);
    car.update(dt, head, stop, (17 - x + S.trav + S.dist) / 0.334);

    // color de cada escena
    const lk = LOOK[pl.id]; bg.copy(LIME).lerp(INK, u > 6.98 ? 0 : lo); if (u > 6.98) bg.copy(LIME);
    if (out) { bg.lerp(fogC.set(lk.fog), K); fog.near = lk.near; fog.far = 5 + lk.far; world.skyDim(1); } else { const f = ss(u, 1.12, 1.4) * (1 - ss(u, 1.86, 1.99)); fog.near = 60 - 46 * f; fog.far = 140 - 98 * f; fog.color.copy(bg); }
    const roofed = !!here && gone < 4.2, sited = q0 > 0.3 && (!out || roofed), envId = sited ? here : out ? pl.id : ""; if (envId !== envOf) { envOf = envId; envC.setRGB(-9, 0, 0); if (envId && envs[envId]) swapEnv(envs[envId]); else if (envId) { const vis = [car.root.visible, field.mesh.visible, shade.visible], f = [fog.near, fog.far]; car.root.visible = field.mesh.visible = shade.visible = false; world.rain.visible = false; const cv = cams.root.visible, tv = traffic.root.visible, pv = traffic.posts.visible; cams.root.visible = traffic.root.visible = traffic.posts.visible = false; const cr = car.charge.root.visible; if (!sited) { fog.color.set(lk.fog); } else { site.show(here, 1, out ? gone : -1); car.charge.root.visible = false; soft.visible = true; } swapEnv(pm.fromScene(scene, 0.01, 0.1, 2500, { position: new THREE.Vector3(0, 1, 0) })); if (!dry && (sited ? site.at[here as SiteId] : world.built[pl.id])) envs[envId] = envT!; [car.root.visible, field.mesh.visible, shade.visible] = vis; [fog.near, fog.far] = f; cams.root.visible = cv; traffic.root.visible = tv; traffic.posts.visible = pv; world.rain.visible = pl.id === "ciudad"; if (sited) { site.show(here, q0, out ? gone : -1); car.charge.root.visible = cr; soft.visible = false; } } }
    if (!envId) env(d > 0 && u < 6.98 ? INK : bg, d > 0 && u < 6.98 ? 1 : night);
    document.body.dataset.lugar = out && !cruise ? pl.id : ""; const isDark = (u > 2.98 && u < 6.98) || lo > 0.5 && u < 6.98; tone(isDark && !inGal, (out || (r > 7 && r < 9)) && !inGal, inside);
    (pool.material as THREE.MeshBasicMaterial).opacity = night * (1 - q0); pool.visible = night * (1 - q0) > 0.01 && !out; const mixK = (a: number, b: number) => a + (b - a) * K; (shade.material as THREE.ShadowMaterial).opacity = mixK(0.46 - 0.1 * night + ((here ? sl.shade : 0.36) - 0.36) * q0, pl.id === "ciudad" ? 0.2 : 0.55);
    hemi.intensity = mixK((0.55 - 0.35 * lo) * (1 - q0) + sl.hemi * q0 + (inside ? 0.45 : 0), lk.hemi + (inside ? 1.25 : 0)); hemi.groundColor.copy(bg); scene.environmentIntensity = mixK((0.8 - 0.05 * night) * (1 - q0) + (sited ? sl.env : 0.75) * q0, lk.env * (inside ? 1.7 : 1));

    // campo
    let mode: Mode = "word", a = 0, sc = portrait ? 0.455 : 1, oz = 0;
    if (u < 2) { a = 1 - ss(u, 1.85, 1.99); field.wipe = u > 1.02 ? x - 2.7 - 14 * ss(u, 1.38, 1.62) : 1e3; }
    else if (u < 6.98) { mode = "days"; a = 0; }
    else { a = ss(u, 7.06, 7.25); field.wipe = 1e3; }
    const wk = r > 5 && r < 6 ? ss(u, 4.04, 4.2) * (1 - ss(u, 4.77, 4.86)) : 0, wide_ = 2 * cam.position.z * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect; week.root.position.set(0, 2.0, -1.6); week.update(wk, weekly, dt, cam.aspect > 1.12 ? Math.min(1.14, (wide_ * 0.44) / 6) : Math.min(1.3, (wide_ * 0.84) / 6.6), Math.min(1, 0.62 + wide_ * 0.035) * (innerHeight < 480 ? 0.8 : 1), ACC, calm); if (wk > 0) { lampIn.position.set(0, 3.4, 2.4); lampIn.distance = 14; lampIn.intensity = 26 * wk; lampIn.color.set("#eef2ff"); }
    const end = u >= 6.98, id = mode + sc + (end ? "f" : ""); if (id !== curMode) { curMode = id; field.mode = mode; field.place(sc, false, 0, oz); if (mode === "word") field.write(S.word, portrait ? 0.8 : end ? 0.42 : 0.62); amp = 0; if (u < 1) amp = 1; }
    amp += (a - amp) * (1 - Math.exp(-dt * 9)); field.amp = (amp < 0.002 ? 0 : amp) * (end ? 0.42 : 1); field.jitter = end ? (calm ? 0 : 0.18) : calm ? 0.1 : 0.8;
    // las letras se levantan de izquierda a derecha al abrir, un anillo las recorre cada poco y crecen al bajar la cámara
    if (S.born < 0 && !document.body.classList.contains("loading")) S.born = t; const age = S.born < 0 ? 99 : t - S.born - 0.35; field.front = calm || end || u > 1 || age > 3 ? 1e3 : -13.5 * sc + Math.max(0, age) * 12.5 * sc; const lap = (age - 2.4) % 6.5; field.ring = calm || end || u > 1 || age < 2.4 || lap > 1.9 ? -1 : lap * 8.5; field.tall = calm ? 0 : ss(u, 0.42, 0.98) * (1 - 0.75 * ss(u, 1.12, 1.36)); ptr *= Math.exp(-dt * 1.6); field.press = calm ? 0 : ptr; field.sink = dusk; field.gain = 1; if (film.ring >= 0) { field.ring = film.ring; field.gain = 2.4; } else if (dusk > 0) field.ring = -1; field.days = S.days; field.carX = car.root.visible && !end ? x : 1e3;
    field.u.uA.value.lerp(mode === "days" ? cA.set("#565b61") : ACC, 1 - Math.exp(-dt * 10)); field.u.uB.value.lerp(mode === "days" ? ACC : cB.copy(LIME).multiplyScalar(0.8 - 0.68 * dusk), 1 - Math.exp(-dt * 10));
    field.mesh.visible = !out; if (!out && (amp > 0 || field.energy > 0)) field.update(calm ? dt * 0.6 : dt, t);
    // el paisaje de columnas pasa por detrás mientras el coche llega: ciudad, montes y mar
    const la = ss(u, 1.12, 1.36) * (1 - ss(u, 1.84, 1.97)); if (la > 0 || land.energy > 0.0005) { const m1 = ss(u, 1.42, 1.54), m2 = ss(u, 1.66, 1.78); land.place(portrait ? 2.9 : 2.7, false, 12, -14.2); land.amp = la; land.trip = S.trav; land.kind = [1 - m1, m1 * (1 - m2), m2]; land.u.uA.value.copy(LIME).multiplyScalar(0.74); land.u.uB.value.copy(ACC); land.update(dt, t); } else land.mesh.visible = false;

    // lluvia: las escobillas trabajan mientras llueve
    const rains = open_ > 0.35 && pl.id === "ciudad"; car.wipers.update(dt, rains && !calm); world.wipe(rains && !calm ? car.wipers.tau : 99); if (car.wipers.passes !== swipes) { swipes = car.wipers.passes; if (inside) snd.play("escobilla", { g: 0.7, gap: 0.5 }); }
    const talkK = r > 8 && r < 9 ? ss(d, 0.79, 0.825) * (1 - ss(d, 0.96, 0.985)) : 0; converse(talkK, dt);
    // intermitentes: solo cuando los pone el visitante o al abrir con la tarjeta; saliendo recto no se enciende nada
    const sig: Side = tk.inter > 0.5 ? "I" : r > 7 && r < 8 && ft_ >= 0 && ft_ < 1.5 ? "ID" : ""; car.signals.on = sig;
    const seeing = gear === "D" && out && viz.ready && r < 9.12; if (seeing && frame % ((tier.name === "alta" ? 2 : 3) + 2 * gov.save) === (gov.save ? 2 : 0)) { const q = traffic.ahead; viz.render(renderer, { place: pl.id, dist: S.base + S.dist, kmh: S.kmh, stop: q.m, light: q.light, color: car.paint.color, brake: stop, turn: car.signals.lit ? car.signals.on : "" }); }
    if (r > 2.9 && r < 10.2 && (talkK > 0 ? frame % (S.askT > plan().end ? 8 : tier.name === "alta" ? 2 : 3) === 0 : frame % (tier.name === "alta" ? 5 : 6) === 0 || (d > 0 && d < 0.4 && frame % 2 === 0))) car.screen.draw({ turn: car.signals.lit ? car.signals.on : "", talk: talkK > 0 ? spoken(talkK) : undefined, viz: seeing && viz.drawn, temp: S.temp, kmh: S.kmh, pct: S.pct, km: S.km, dist: S.dist, place: pl.id, limit: pl.lim, gear, wake, hello, name: S.name, foot: press_ });

    // camara
    if (inside && out) { P.z += Math.sin(t * 0.35) * 0.012 * K; Tg.y += Math.sin(t * 0.27) * 0.006 * K; }
    // la cámara nunca sale de la calzada: si falta sitio, abre la lente
    if (out && !inside && r > 9.05) { const z = Math.min(7.3, Math.max(-4, P.z)); if (z !== P.z) { const a = P.distanceTo(Tg); P.z = z; F = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(F / 2)) * (a / P.distanceTo(Tg)))); } }
    cam.position.copy(P); cam.fov = F + (drive ? (S.kmh / 100) * 9 : 0); cam.lookAt(Tg); cam.near = r > 7.05 && r < 9.12 ? 0.1 : 0.3; cam.setViewOffset(W, H, sx * W, sy * H, W, H); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const tail_ = head * 0.45 + stop; const glow = out ? 1 : ss(lo, 0.2, 0.8); car.beams.update(cam, head * glow, u < 6.98 ? tail_ * glow : 0, out ? (pl.id === "ciudad" ? 0.7 : 0.15) : 1, inside);

    if (car.signals.update(dt, cam, inside, 1)) snd.play(car.signals.lit ? "tic" : "tac", { g: inside ? 1 : 0.5 });

    // sol y sombras ajustados a lo que se ve
    const big = u < 1.3 || u > 6.98 || (r > 5 && r < 6), rad = big ? (portrait ? 7.5 : 13.5) : 5; { v3.set(-0.42, 0.8, u >= 6.98 ? 0.5 : 0.46); key.color.set("#fffdf6"); if (q0 > 0) { v3.lerp(v4.set(...sl.sun), q0); key.color.lerp(fogC.set(sl.sunC), q0); } v3.normalize(); if (K > 0) { v3.lerp(v4.set(...lk.sun).normalize(), K).normalize(); key.color.lerp(fogC.set(lk.sunC), K); } } key.target.position.set(0, 0, 0); key.position.copy(v3).multiplyScalar(24);
    if (light !== rad) { light = rad; const c = key.shadow.camera; c.left = c.bottom = -rad; c.right = c.top = rad; c.near = 1; c.far = 60; c.updateProjectionMatrix(); key.shadow.radius = 4; }
    key.shadow.normalBias = q0 > 0.5 ? 0.06 : 0.025; key.intensity = mixK((2.2 - (live ? 1.75 * tk.luz : 0) - 0.5 * ss(u, 2.9, 3.1) - 1.95 * dusk) * (1 - q0) + sl.sunI * q0, lk.sunI);
    renderer.shadowMap.autoUpdate = false; if (inside ? frame % (12 + 6 * gov.save) === 0 : (tier.name === "alta" && !gov.save) || frame % (2 + gov.save) === 0) renderer.shadowMap.needsUpdate = true;
    if (scene.environment) car.env(scene.environment, scene.environmentIntensity * (inside ? 0.26 : 0.7)); cams.every = (tier.name === "baja" ? 4 : 2) + Math.min(3, gov.save);
    // desde el asiento la vista apenas se mueve: suelo y cristal se turnan
    const was_ = sat; sat = inside; world.due = sat !== was_ || (tier.name === "alta" && !gov.save) ? 3 : inside ? (frame % (2 + gov.save) === 0 ? 1 : frame % (2 + gov.save) === 1 ? 2 : 0) : gov.save && frame % (1 + Math.min(2, gov.save)) ? 0 : 1; const glassy = inside || ((live || (r > 7 && r < 8.1)) && car.root.visible); const reflected = [cams.root, wave, world.rain, ...car.panes]; car.reflect(glassy ? (inside ? mirrors.mat : { I: mirrors.mat.I, D: mirrors.mat.D }) : undefined);
    // los espejos se dibujan con la calle ya en su sitio: si no, irían siempre un paso por detrás
    if (out) world.update(t, S.base + S.dist, S.kmh, inside, cam);
    if (inside) mirrors.ride(renderer, scene, cam, reflected, car.root, [envOf, K.toFixed(1), S.door.toFixed(1), car.paint.color.getHex()].join(), [under, car.beams.root, car.charge.root]); else if (glassy) mirrors.update(renderer, scene, cam, reflected, car.root);
    if (out) { renderer.getDrawingBufferSize(buf); world.pre(renderer, scene, cam, buf.x, buf.y, inside, tier.name === "baja" ? [site.root, traffic.root] : [site.root], tier.name === "baja" ? [traffic.posts] : [traffic.root, traffic.posts]); }
    const cone = ss(v, 0.12, 0.2) * (1 - ss(v, 0.86, 0.93)), shot = out ? ss(v, 0.13, 0.19) * (1 - ss(v, 0.87, 0.93)) : 0; cams.update(out ? cone : 0, t, dt); traffic.detect(shot > 0.5 ? VIEWS[cams.at].cone : null, cams.flip, dt, snd); if (v > 0.1 && v < 0.95) { if (picked < 0) setView(Math.min(3, Math.floor(cl((v - 0.14) / 0.18, 0, 3)))); } else picked = -1;
    if (shot > 0 && fbox && frame % 20 === 0) fbox = null; if (shot > 0) cams.shoot(renderer, scene, car.root, frame, dt);
    renderer.render(scene, cam); $("feed").style.opacity = String(shot); $("feed").style.visibility = shot > 0 ? "visible" : "hidden"; if (shot > 0) { fbox ??= $("feed").getBoundingClientRect(); if (frame % 20 === 0 || !away.length) away = [...document.querySelectorAll("#camaras .say.on > *, .bar button, header button, header a")].map((e) => e.getBoundingClientRect()).concat(fbox); cams.blit(renderer, fbox, W, H, shot); } if (frame % (tier.name === "baja" ? 3 : 2) === 0 || shot === 0) tags.draw(traffic.things, cam, cams.cam, fbox, shot, W, H, away);
  }

  let sat = false, fbox: DOMRect | null = null, away: DOMRect[] = [];
  /** lo que está pasando, contado mientras pasa */
  function tale(src: number, pct: number, got: number, time_: string, per: number) {
    if (pct < P0 + 1) return src === 2 ? "Casi vacía, la batería acepta toda la potencia. Es el mejor momento para llegar a una estación." : src ? "Cuelgas el cable al llegar y te olvidas." : "Un enchufe corriente también sirve. Solo pide tiempo.";
    if (pct > 79.4) return src === 2 ? `Listo en ${time_}. Al 80 % conviene seguir viaje: a partir de aquí la carga va mucho más lenta.` : `Listo en ${time_}, mientras duermes. Para el día a día, con el 80 % basta y la batería lo agradece.`;
    const a = `${time_} enchufado y ya tienes ${got} km más.`; if (src < 2) return `${a} Cada hora suma unos ${Math.round(per * 60)} km.`; return pct < 45 ? `${a} Ahora mismo, cada minuto suma ${Math.round(per)} km.` : `${a} Cuanto más llena, más despacio entra: así se cuidan las celdas.`;
  }
  // la tarjeta: del bolsillo al pilar y, ya dentro, a la consola
  const pil = new THREE.Vector3(0.36, 1.07, 0.79), pn = new THREE.Vector3(0, 0.3, 1).normalize(), tbl = new THREE.Vector3(CARDX, 0.62, 0), cQ = new THREE.Quaternion(), cP = new THREE.Vector3(), mB = new THREE.Matrix4(), ax = new THREE.Vector3(), ay = new THREE.Vector3(), az = new THREE.Vector3();
  const face = (n: THREE.Vector3, up: THREE.Vector3) => { ax.copy(n).negate(); az.crossVectors(ax, up).normalize(); ay.crossVectors(az, ax); return cQ.setFromRotationMatrix(mB.makeBasis(ax, ay, az)); };
  const wave = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 64), new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide })); wave.visible = false; car.root.add(wave);
  { const pick = (o: number[], q: number[], p: THREE.Vector3, n?: THREE.Vector3) => { ray.set(cP.fromArray(o), ax.fromArray(q)); ray.far = 4; const h = ray.intersectObject(car.body, true).find((e) => e.object.visible && e.face); ray.far = Infinity; if (!h) return; p.copy(h.point); if (n) { n.copy(h.face!.normal).transformDirection(h.object.matrixWorld); if (n.dot(ax) > 0) n.negate(); } }; car.root.updateMatrixWorld(true); pick([0.36, 1.07, 2.2], [0, 0, -1], pil, pn); tbl.set(CARDX + 0.004, 0.634, 0); }
  function keyCard(l: number, d: number, r: number, ft: number) {
    const o = car.card, sit = r >= 8; o.visible = (r > 7.03 && l < 0.4 && !sit) || (sit && d > 0.07 && r < 10);
    if (o.visible && !sit) { const k = ss(l, 0.05, 0.2) * (1 - ss(l, 0.32, 0.4)), a = 1 - k; o.position.copy(pil).addScaledVector(pn, 0.004 + 0.5 * a); o.position.x += 0.12 * a; o.position.y -= 0.34 * a; o.quaternion.copy(face(pn, ay.set(0.25 * a, 1, 0))); o.rotateX(0.5 * a); o.rotateY(0.7 * a); }
    else if (o.visible) { const a = 1 - ss(d, 0.07, 0.105); o.position.copy(tbl); o.position.y += 0.16 * a; o.quaternion.copy(face(cP.set(-0.46, 0.89, 0).normalize(), ay.set(-1, 0, 0.1))); o.rotateZ(0.6 * a); }
    wave.visible = r > 7 && r < 8 && ft >= 0 && ft < 0.9; if (wave.visible) { wave.position.copy(pil).addScaledVector(pn, 0.008); wave.quaternion.setFromUnitVectors(az.set(0, 0, 1), pn); wave.scale.setScalar(0.05 + 0.13 * ft); (wave.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - ft / 0.9); }
  }
  /** cada golpe nace del mismo valor que mueve la pieza, al bajar y al subir */
  // una nota por cada tramo que se llena, cada vez más aguda
  const NOTES = [-12, -9, -5, -2, 0, 3, 5, 7, 10, 12, 15, 17]; let drop = -1;
  function cues(r: number, u: number, b: number, c: number, l: number, d: number, foot: number, lever: number, gear: string, wake: number) {
    const tk = S.tk, back = 1 - ss(u, 3.76, 3.9), od = ss(u, 3.06, 3.2), oc = ss(u, 3.42, 3.58), P = snd.play.bind(snd), shut = (g: number, pan: number) => () => P("puertaCierra", { g, pan, r: 0.97 + Math.random() * 0.06, gap: 0.04 });
    // al llegar, el morro alcanza la primera letra
    snd.edge("letras", r > 1.17 && r < LAST, () => P("derrumbe"), () => P("sube", { g: 0.6 }));
    snd.gate("capo", Math.max(tk.capo, ss(u, 3.05, 3.2) * (1 - ss(u, 3.44, 3.58))), () => P("capoAbre"), () => P("capoCierra", { g: 0.85 }));
    snd.gate("mal", Math.max(tk.mal, ss(u, 3.42, 3.6) * back), () => P("maleteroAbre"), () => P("maleteroCierra", { g: 0.85 }));
    snd.gate("delante", Math.max(tk.puertas, od * back), () => P("puertaAbre", { pan: -0.25 }), shut(0.8, -0.2)); snd.gate("detras", Math.max(tk.puertas, oc * back), () => P("puertaAbre", { pan: 0.25, r: 1.06, gap: 0.04 }), shut(0.62, 0.3));
    snd.edge("faros", Math.max(ss(u, 2.9, 3.1)) > 0.4 && r < 4.06, () => P("tic", { g: 0.8 }));
    // radiografía
    const X = r > 4 && r < 5; snd.edge("placa", X && b > 0.07 && b < 0.94, () => P("sube", { g: 0.7 }), () => P("aire", { g: 0.6 })); snd.edge("celdas", X && b > 0.43 && b < 0.66, () => P("aire", { r: 1.2, g: 0.6 })); snd.edge("motor", X && b > 0.67 && b < 0.9, () => P("contactor", { g: 0.55, r: 1.2 }));
    // carga
    const C = r >= 6 && r < 7; snd.gate("tapa", C ? ss(c, 0.2, 0.29) * (1 - ss(c, 0.955, 0.985)) : 0, () => P("tapa"), () => P("tapa", { r: 0.9, g: 0.8 })); { const live = C && c > 0.47 && c < 0.905, k = live ? Math.floor((S.pct - P0) / 6) : -1; if (k !== drop) { if (live && drop >= 0) P("gota", { r: 2 ** (NOTES[Math.min(k, NOTES.length - 1)] / 12), g: 0.8, pan: (k % 2 ? 0.25 : -0.25), gap: 0.05 }); drop = k; } }
    snd.edge("cable", C && c > 0.31 && c < 0.95, () => P("cable"), () => P("cable", { r: 0.9 })); snd.edge("enchufe", car.charge.plugged, () => P("enchufe"), () => P("cerradura", { r: 1.25, g: 0.7 })); snd.edge("corriente", C && c > 0.47 && c < 0.905, () => { P("contactor"); P("energia", { wait: 0.16 }); }, () => P("contactor", { r: 0.86, g: 0.7 }));
    // llave y puerta
    const L = r >= 7 && r < 8; snd.gate("tirador", L ? ss(l, 0.4, 0.455) * (1 - ss(l, 0.58, 0.64)) : 0, () => P("tirador"), () => P("tirador", { r: 1.18, g: 0.5 })); snd.gate("mia", S.door, () => P("puertaAbre", { g: 1.1 }), shut(1, -0.25));
    // puesto de conducción
    const I = r >= 8 && r < 9; snd.edge("posar", r >= 8 && d > 0.103, () => P("posar")); snd.edge("pantalla", r >= 8 && wake > 0.5, () => P("despierta")); snd.edge("freno", I && foot > 0.5, () => P("freno"), () => P("freno", { r: 1.25, g: 0.45 })); snd.edge("palanca", I && lever > 0.5, () => P("palanca"), () => P("palanca", { r: 1.2, g: 0.5 })); snd.edge("marcha", r >= 8 && gear === "D", () => P("marchaD"), () => P("marchaD", { r: 0.84 }));
    snd.edge("oye", S.askT > 0.02, () => P("oye")); snd.edge("responde", S.askT > plan().a - 0.34, () => P("responde"));
    snd.edge("techo", r > 9.06 && r < 9.95, () => P("sube", { g: 0.8 }), () => P("aire")); snd.edge("pedal", S.held && u > 6 && u < 7, () => P("freno", { r: 1.5, g: 0.35 }));
    if (r > LAST + 0.1) adios ||= snd.film("despide"); else if (adios) { adios = false; if (snd.playing === "despide") snd.cutFilm(); } snd.edge("cien", u > 6 && u < 7 && S.kmh > 99.5, () => { if (S.held) snd.film("cien"); });
  }
  /** la película va con el reloj del sonido; sin él, con el del dibujo. Si el sonido despierta a media escena, vuelve a empezar */
  const reelBox = $("film");
  function reel(dt: number, r: number) {
    const on = r > 0.25 && r < 0.96; reelBox.classList.toggle("fuera", r > 0.88); if (!on) { if (S.film >= 0) { S.film = -1; reeled = false; if (snd.playing === "presenta") snd.cutFilm(); reelBox.classList.remove("on", "named"); sb.classList.remove("call"); } return; }
    if (S.film < 0) { S.film = 0; reelBox.classList.add("on"); } else S.film += dt; if (!reeled && snd.film("presenta")) { reeled = true; S.film = 0; reelBox.classList.remove("named"); } const t = snd.playing === "presenta" ? snd.reelT : -1; if (t >= 0) S.film = t;
    reelBox.classList.toggle("named", S.film > SAY2 + 0.05); sb.classList.toggle("call", !snd.awake);
  }
  /** los sonidos continuos siguen a la velocidad, la lluvia, la carga y el movimiento de las columnas */
  let cxv = 0;
  function mix(u: number, dt: number) {
    const r = S.r, x = car.root.position.x, dx = Math.abs(x - S.cx) / Math.max(dt, 0.004); S.cx = x; cxv += ((u > 1.03 && u < 1.98 && dx < 200 ? dx : 0) - cxv) * (1 - Math.exp(-dt * 9)); if (!snd.ctx) return;
    const on = covered ? 0 : 1, pl = PLACES[S.place], out = r > 8 && r < 10.95 ? ss(S.dist, 4, 16) * on : 0, air = 1 - S.in * (1 - S.door), city = pl.id === "ciudad" ? out : 0;
    snd.muffle(S.in * (1 - S.door) * 0.85); snd.duck(snd.playing ? 0.86 : Math.min(0.75, (S.askT > 0 && S.askT < plan().end && r > 8 && r < 9 ? 0.72 : 0) + cl(S.kmh / 100) * (u > 6 ? 0.35 : 0)));
    snd.yield_(snd.playing || (S.askT > 0 && S.askT < plan().end) ? 1 : 0); for (const q of PLACES) snd.loop(q.snd, q === pl ? out * q.vol * (q.id === "ciudad" ? 0.25 + 0.75 * air : 1) : 0, 1, 0.3); snd.loop("lluviaDentro", city * (1 - air) * 0.95, 1, 0.12);
    // rodar: la llegada, la calle y el acelerón comparten motor, neumáticos y aire
    const arrive = r < 2 ? cl((S.tv + cxv * 0.6) / 17) * on : 0, k = Math.max(S.kmh, arrive * 62), s = cl(k / 100), soft = S.in ? 0.55 : 1, near = r < 2 ? 1 - cl(x / 24) : 1, rot = r > 4 && r < 5 ? ss(S.b, 0.66, 0.74) * (1 - ss(S.b, 0.86, 0.92)) * on : 0;
    snd.loop("motor", Math.max(cl(k / 9) * (0.5 - 0.2 * s) * soft * near * on, rot * 0.3), rot ? 0.7 : 0.32 + 1.5 * s, 0.08); snd.loop("rodadura", s ** 0.8 * (S.in ? 0.85 : 0.75) * near * on, 0.62 + 0.6 * s, 0.1); snd.loop("viento", s * s * (S.in ? 0.4 : 0.8) * near * on, 0.75 + 0.6 * s, 0.12);
    // columnas: suenan lo que se mueven
    const cols = r < 2.02 || (r > 5 && r < 6) || r > LAST; snd.loop("columnas", cols ? cl((field.energy - 0.3) * 0.55, 0, 0.75) * on : 0, 0.9 + cl(field.energy * 0.1, 0, 0.35), 0.06);
    snd.loop("sala", Math.max(S.site * (1 - out) * 0.9, r > 2.9 && r < 4 ? 0.35 : 0) * on, 1, 0.3); snd.loop("bateria", r > 4 && r < 5 ? ss(S.b, 0.04, 0.16) * (1 - ss(S.b, 0.9, 1)) * 0.7 * on : 0, 1, 0.25);
    const live = r >= 6 && r < 7 && S.c > 0.47 && S.c < 0.905, kw = power(S.pct, S.src < 2 ? HOME[S.src].kw : STATIONS[S.st].kw) / 170; snd.loop("carga", live ? 0.22 + 0.55 * cl(kw) : 0, 1, 0.25);
    const go = cl(Math.max(arrive, ss(S.dist, 5, 30) * (r > 8 && u < 6.94 ? 1 : 0))) * on; snd.loop("musicaMarcha", go * 0.5, 1, 0.7); snd.loop("musicaCalma", (1 - go) * (covered ? 0.55 : 0.42), 1, 0.7);
  }

  let cut = 0, time = 0, still = 0, way = 0, lastY = scrollY, tick = -1; const put = (id: string, v: string) => { const e = $(id); if (e.textContent !== v) e.textContent = v; }; const hud = $("kmh");
  let odd = false, spare = 0; const nap = (ms = 0) => new Promise<void>((ok) => setTimeout(ok, ms));
  /** Deja lista cada escena con su luz y su destino reales: primero compila los sombreados a la vez y después dibuja, que es lo que sube texturas y mallas. Así nada se atasca al estrenarse. */
  const spent: string[] = [];
  /** r, paisaje, metros ya recorridos y fotogramas que hacen falta para pasar por todas las pasadas */
  type Stop = [r: number, place: number, dist?: number, frames?: number];
  function visit([r, p, dist = 0]: Stop, n: number, compile: boolean) {
    const keep = { ...S }, tk = S.tk, fr = frame, real = renderer.render, t0 = performance.now(); snd.hold = true; dry = compile;
    if (compile) renderer.render = ((a: THREE.Scene, c: THREE.Camera) => { renderer.compile(a, c); }) as typeof renderer.render;
    try { S.place = p; S.r = r; S.dist = dist; frame = n; S.tk = r === 2.5 ? { luz: 1, inter: 1, capo: 1, mal: 1, puertas: 1 } : { ...tk }; if (r === 6.5) S.kind = "garaje"; frameAt(0.001, time); } catch (e) { console.error(e); }
    // lo que la escena deja puesto en la página (las bandas de cine, la charla) se retira antes de volver
    renderer.render = real; reel(0, 0); converse(0, 0); Object.assign(S, keep); S.tk = tk; frame = fr; dry = false; envOf = "~"; curMode = ""; snd.hold = false; if (import.meta.env.DEV) spent.push([compile ? "c" : "d", r + "/" + dist, n, Math.round(performance.now() - t0), renderer.info.programs!.length].join(" "));
  }
  /** pide todos los sombreados; la gráfica los compila a la vez mientras sigue la firma */
  async function compileAll(stops: Stop[], on: () => void = () => 0) { for (const q of stops) { visit(q, 0, true); on(); await nap(); } }
  const compiled = async () => { const ps = renderer.info.programs as unknown as { isReady(): boolean }[]; for (let i = 0; i < 1000 && !ps.every((q) => q.isReady()); i++) await nap(20); };
  /** dibujar es lo que sube texturas y mallas: así nada se atasca al estrenarse */
  async function drawAll(stops: Stop[], on: () => void = () => 0) { for (const q of stops) for (let n = 0, m = q[3] ?? 2; n < m; n++) { visit(q, n, false); on(); await nap(); } }
  function loop(now: number) {
    requestAnimationFrame(loop); const ms = now - last; last = now; const dt = Math.min(0.2, ms / 1000), tgt = U(); time += dt; frame++;
    inGal = scrollY > gTop - 60 && scrollY < gTop + gH; covered = scrollY > gTop + 2 && scrollY < gTop + gH - vh - 2; if (covered || cut === 2) { S.r = tgt; if (cut === 2) { cut = 0; snd.hush(420); setTimeout(() => document.body.classList.remove("cut"), 60); } } else if (!cut && Math.abs(tgt - S.r) > 1.3) { cut = 1; document.body.classList.add("cut"); setTimeout(() => (cut = 2), 230); } if (scrollY > gTop - vh && scrollY < gTop + gH) { const p = cl((scrollY - gTop) / Math.max(1, gH - vh)); strip.style.transform = `translate3d(${-p * Math.max(0, strip.scrollWidth - W)}px,0,0)`; }
    if (cut !== 1) S.r += (tgt - S.r) * (calm ? 1 : 1 - Math.exp(-dt * 7)); if (Math.abs(tgt - S.r) < 0.0004) S.r = tgt; const r = S.r, u = toU(r);
    // sentido del recorrido: al subir se cuenta otra cosa
    way = Math.max(-90, Math.min(90, way + scrollY - lastY)); lastY = scrollY; if (way < -60 && !S.up) { S.up = true; document.body.classList.add("up"); } else if (way > 60 && S.up) { S.up = false; document.body.classList.remove("up"); }
    ask.classList.toggle("on", r < 0.19); for (const s of says) { const p = covered ? -1 : r - s.i; s.e.classList.toggle("on", p >= s.a && p <= s.b); }
    menu.update(scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight));
    const sp = String(Math.round(S.kmh)); if (hud.textContent !== sp) hud.textContent = sp; go.style.setProperty("--k", String(S.kmh / 100)); mix(u, dt);
    const at = scrollY > gTop - vh * 0.3 && scrollY < gTop + gH - vh * 0.5 ? 11 : r >= 10.95 ? 12 : Math.max(0, Math.floor(r + 0.08)); if (at !== tick) { tick = at; route.forEach((a, i) => a.toggleAttribute("aria-current", i === at)); menu.at(at); snd.play("aire", { g: 0.32, r: S.up ? 0.86 : 1, gap: 0.8 }); }
    if (frame % 3 === 0) { put("batKm", `${Math.round(S.km)} km`); $("bat").style.setProperty("--e", String(S.pct / 100)); document.body.classList.toggle("veil", (r > 4.1 && r < 4.95) || (r > 6.1 && r < 6.95)); document.body.classList.toggle("semana", r > 5.04 && r < 5.96); document.body.classList.toggle("deep", r > 4.1 && r < 4.95); document.body.classList.toggle("filling", r > 6.2 && r < 6.93); document.body.classList.toggle("keyed", r > 7.1 && r < 7.9); document.body.classList.toggle("trip", r > 1.5 && r < LAST + 0.05); put("trip", S.dist < 1000 ? `${Math.round(S.dist)} m` : `${(S.dist / 1000).toFixed(1).replace(".", ",")} km`);
      if (r > 6.4 && r < 7) { const post = S.src < 2 ? HOME[S.src].kw : STATIONS[S.st].kw, on = S.c > 0.49 && S.pct < 79.9; put("pct", String(Math.round(S.pct))); const got = Math.round(((S.pct - P0) / 100) * WLTP), kw = power(S.pct, post), per = ((kw * (S.src < 2 ? 0.9 : 1)) / CAP / 60) * WLTP; put("tale", tale(S.src, S.pct, got, span(minutes(S.pct, post)), per)); const x = ((S.pct - P0) / 66) * 300; $("cvDot").setAttribute("transform", `translate(${x.toFixed(1)} ${cy(S.pct, post)})`); $("cvClip").setAttribute("width", x.toFixed(1)); void on; } }
    // en reposo total no se gasta bateria
    const alive = tgt !== S.r || (r > 4 && r < 5) || (r > 6 && r < 10) || Math.max(...Object.values(S.tk)) > 0 || S.drag || Math.abs(S.yawV) > 1e-4 || field.energy > 0.002 || week.busy || u < 1.98 || (u > 6 && u < 7) || S.kmh > 0; still = alive ? 0 : still + 1; if (still > 90 && frame % 6) return;
    if (lost || document.hidden) return; if (gov.half && (odd = !odd)) { spare += dt; return; } if (covered) { tone(false, false, false); return; } gov.tick(ms + spare * 1000 * (gov.half ? 1 : 0)); frameAt(Math.min(0.2, dt + spare), time); spare = 0;
  }

  function poster() {
    const c = document.createElement("canvas"); c.width = 1080; c.height = 1350; const g = c.getContext("2d")!; const o = { yaw: S.yaw, u: S.u, pr: portrait }, vis = [field.mesh.visible];
    // retrato propio, sin tocar el recorrido
    renderer.setPixelRatio(1); renderer.setSize(1080, 1350, false); cam.aspect = 0.8; field.mesh.visible = false; world.show(""); bg.copy(LIME); envC.setRGB(-9, 0, 0); env(LIME, 0); car.root.position.set(0, 0, 0); car.root.visible = true; car.root.rotation.y = 0; hemi.groundColor.copy(LIME); hemi.intensity = 0.55; pool.visible = false; fog.near = 60; fog.far = 140; key.intensity = 2.2; key.target.position.set(0, 0, 0); key.position.set(-10, 19, 11); const sc = key.shadow.camera; sc.left = sc.bottom = -5; sc.right = sc.top = 5; sc.updateProjectionMatrix(); light = -1;
    cam.position.set(-8.6, 1.9, 6.6); cam.fov = 32; cam.lookAt(0, 0.6, 0); cam.setViewOffset(1080, 1350, 0, -150, 1080, 1350); cam.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; renderer.render(scene, cam); g.drawImage(canvas, 0, 0, 1080, 1350);
    g.fillStyle = "#" + ACC.getHexString(); g.font = '900 200px "Anybody"'; (g as unknown as { fontStretch: string }).fontStretch = "expanded"; const w = g.measureText(S.word).width, k = Math.min(960 / w, 1.5); g.save(); g.translate(60, 60 + 150 * k); g.scale(k, k); g.fillText(S.word, 0, 0); g.restore();
    g.fillStyle = "#131518"; g.font = '600 34px "Instrument Sans"'; g.fillText("Tesla Model 3", 62, 1290); g.drawImage(car.plate.c, 62, 1130, 200, 102); const l = document.createElement("canvas"); l.style.cssText = "position:fixed;left:-999px;width:240px;height:104px"; document.body.append(l); drawSignature(l, 1, "#131518"); g.drawImage(l, 800, 1200, 230, 100); l.remove();
    field.mesh.visible = vis[0]; size(); curMode = ""; void o;
    c.toBlob((b) => { if (!b) return; if (window.self !== window.top) { const im = big_.querySelector("img")!; im.src = URL.createObjectURL(b); im.alt = `Tu ${S.word}`; big_.querySelector("p")!.textContent = S.word; big_.showModal(); return; } const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `tesla-${S.word.toLowerCase().replace(/ /g, "-")}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); });
  }

  // ---------- comprobacion previa: se compila y se dibuja todo antes de abrir ----------
  renderer.localClippingEnabled = true; const refit = glass(); size(); refit(); setWord("MODEL 3"); env(LIME, 0);
  car.root.visible = true; field.update(0.016, 0);
  const EARLY: Stop[] = [0, 0.5, 1.7, 2.5, 3.3, 3.7, 4.1, 4.5].map((r) => [r, 0]), LATE: Stop[] = [[6.05, 0], [6.35, 0], [6.5, 0], [8.14, 0], [8.5, 0], [8.62, 0], [8.92, 0, 5], [9.35, 0, 60]];
  const DRAW: Stop[] = [[0, 0], [0.5, 0], [1.7, 0], [2.29, 0], [2.5, 0, 0, 4], [3.3, 0], [3.7, 0], [4.1, 0], [4.5, 0], [5.5, 0], [6.05, 0], [6.35, 0], [6.5, 0], [7.22, 0], [8.14, 0, 0, 4], [8.3, 0], [8.5, 0], [8.62, 0, 0, 3], [8.92, 0, 5], [9.16, 0, 7], [9.35, 0, 60, 4], [10.4, 0, 90], [11.5, 0]];
  const all = EARLY.length + LATE.length + DRAW.reduce((a, q) => a + (q[3] ?? 2), 0), did = () => { step[4] += 1 / all; prog(); };
  // lo del coche se prepara mientras acaba de llegar lo demás
  await compileAll(EARLY, did); await compiled(); await drawAll(DRAW.filter((q) => q[0] < 5), did); await rest; performance.mark("descarga"); await viz.load(traffic).catch((e) => console.error(e));
  await compileAll(LATE, did); performance.mark("visto"); await compiled(); performance.mark("compilado"); await drawAll(DRAW.filter((q) => q[0] > 5), did);
  performance.mark("dibujado"); 
  // la escena más pesada, cronometrada de verdad, decide la calidad antes de abrir
  { const gl = renderer.getContext(), px = new Uint8Array(4), keep = { ...S }, tk = { ...S.tk }, wait = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); snd.hold = true; let ms = 1e3; const at = () => { S.r = 8.62; S.dist = 60; frame++; frameAt(0.016, time); };
    for (let i = 0; i < 3; i++) at(); for (let n = 0; n < 3; n++) { wait(); const t = performance.now(); for (let i = 0; i < 4; i++) at(); wait(); ms = Math.min(ms, (performance.now() - t) / 4); await nap(); } Object.assign(S, keep); S.tk = tk; snd.hold = false; gov.begin(ms); document.documentElement.dataset.ms = ms.toFixed(1); }
  size(); S.r = U(); envOf = "~"; curMode = ""; for (let i = 0; i < 40; i++) field.update(0.03, i * 0.03);
  // y la firma no se cierra hasta que varios fotogramas seguidos salen a su hora
  for (let i = 0, ok = 0, l = performance.now(); i < 90 && ok < 8; i++) { if (document.hidden) await nap(200); else await new Promise((f) => requestAnimationFrame(f)); frameAt(0.001, 0); const n = performance.now(); ok = n - l < 45 ? ok + 1 : 0; l = n; }
  performance.mark("estable"); want = 1; ready = true; const t0 = performance.now(); await new Promise<void>((r) => { const w = () => (shown >= 1 || performance.now() - t0 > 3000 ? r() : setTimeout(w, 50)); w(); });
  document.body.classList.remove("loading"); size(); S.r = U(); last = performance.now(); requestAnimationFrame(loop);
  // el telón sube cuando la página ya colocada lleva unos fotogramas en marcha
  { let n = 0; const up = () => (++n > 5 ? $("load").classList.add("off") : requestAnimationFrame(up)); requestAnimationFrame(up); setTimeout(() => $("load").classList.add("off"), 1500); }
  // los otros paisajes solo se descargan, sin prisa y sin tocar la gráfica
  setTimeout(() => void (async () => { for (const q of PLACES) await world.fetchAhead(q.id); })(), 6000);
  if (import.meta.env.DEV) Object.assign(window, { __c: { warm: true, spent, viz, land, traffic, mirrors, site, S, field, car, snd, gov, world, tier, renderer, frameAt, U, cams, cam } });
}

function fallback() { document.body.classList.add("nogl"); document.body.classList.remove("loading"); $("load").classList.add("off"); const io = new IntersectionObserver((e) => e.forEach((x) => x.target.querySelectorAll("[data-a],.ask").forEach((q) => q.classList.toggle("on", x.isIntersecting))), { threshold: 0.3 }); sections.forEach((s) => io.observe(s)); }
void boot();
