import type { WebGLRenderer } from "three";
export type Tier = { name: "alta" | "media" | "baja"; model: "alta" | "media"; nx: number; nz: number; dpr: number; min: number; shadow: number; env: number; rain: number };
const T: Record<Tier["name"], Tier> = {
  alta: { name: "alta", model: "alta", nx: 150, nz: 56, dpr: 1.75, min: 1, shadow: 2048, env: 14, rain: 900 },
  media: { name: "media", model: "media", nx: 128, nz: 48, dpr: 1.5, min: 0.8, shadow: 1536, env: 9, rain: 600 },
  baja: { name: "baja", model: "media", nx: 96, nz: 36, dpr: 1.15, min: 0.65, shadow: 1024, env: 4, rain: 300 },
};
const FAST = 2, MID = 7, SLOW = 30;
/** Prueba corta de fuerza bruta: milisegundos que tarda la gráfica en un relleno pesado, medidos en este equipo y no por su nombre. */
export function probe(): number {
  try {
    const c = document.createElement("canvas"); c.width = c.height = 8; const g = c.getContext("webgl2", { powerPreference: "high-performance", antialias: false }); if (!g) return 0;
    const sh = (t: number, x: string) => { const s = g.createShader(t)!; g.shaderSource(s, x); g.compileShader(s); return s; }, p = g.createProgram()!;
    g.attachShader(p, sh(g.VERTEX_SHADER, "#version 300 es\nvoid main(){ vec2 q=vec2((gl_VertexID<<1)&2,gl_VertexID&2); gl_Position=vec4(q*2.-1.,0.,1.); }")); g.attachShader(p, sh(g.FRAGMENT_SHADER, "#version 300 es\nprecision highp float; out vec4 o; void main(){ vec3 a=vec3(gl_FragCoord.xy*.013,.7); for(int i=0;i<90;i++){ a=fract(a.yzx*1.37+dot(a,a.zxy)*.31)+sin(a)*.11; } o=vec4(a,1.); }")); g.linkProgram(p); g.useProgram(p);
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, 768, 768); const f = g.createFramebuffer(); g.bindFramebuffer(g.FRAMEBUFFER, f); g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, t, 0); g.viewport(0, 0, 768, 768); const px = new Uint8Array(4), one = () => { const a = performance.now(); g.drawArrays(g.TRIANGLES, 0, 3); g.readPixels(0, 0, 1, 1, g.RGBA, g.UNSIGNED_BYTE, px); return performance.now() - a; };
    if (one() > 400) { g.getExtension("WEBGL_lose_context")?.loseContext(); return 400; } let best = 1e3; for (let i = 0; i < 6; i++) best = Math.min(best, one()); g.getExtension("WEBGL_lose_context")?.loseContext(); return best;
  } catch { return 0; }
}
/** Elige perfil segun el equipo; ?perfil=baja|media|alta lo fuerza. */
export function pickTier(r: WebGLRenderer): Tier {
  const q = new URLSearchParams(location.search).get("perfil"); if (q && q in T) return T[q as Tier["name"]];
  const t = byName(r), ms = probe(), weak = matchMedia("(pointer: coarse)").matches, saver = (navigator as { connection?: { saveData?: boolean } }).connection?.saveData; document.documentElement.dataset.fuerza = ms.toFixed(1); if (saver) return T.baja; if (!ms) return t;
  // el nombre orienta; lo que manda es lo que rinde
  if (ms > SLOW) return T.baja; if (t.name === "alta" && ms > MID) return T.media; if (t.name === "media" && !weak && ms < FAST) return T.alta; return t;
}
function byName(r: WebGLRenderer): Tier {
  const gl = r.getContext(), ex = gl.getExtension("WEBGL_debug_renderer_info"), gpu = String(ex ? gl.getParameter(ex.UNMASKED_RENDERER_WEBGL) : "").toLowerCase();
  const mem = (navigator as { deviceMemory?: number }).deviceMemory ?? 8, cores = navigator.hardwareConcurrency || 4, touch = matchMedia("(pointer: coarse)").matches;
  if (/swiftshader|(hd|uhd) graphics|gma|radeon r[2-7]|radeon hd|geforce (gt )?[2-7]\d\dm?\b|llvmpipe|software|basic render/.test(gpu) || mem <= 3 || cores <= 3) return T.baja;
  if (touch) return /apple|adreno \(tm\) [78]|mali-g7[1-9]|immortalis|xclipse/.test(gpu) || mem >= 8 ? T.media : T.baja;
  if (/rtx|radeon rx|radeon pro|apple m\d|arc\(tm\) a|gtx 1[06]/.test(gpu)) return T.alta;
  return T.media;
}
/** Escalones de calidad, del mejor al más ligero: k reparte la resolución entre el máximo y el mínimo del perfil; s espacia espejos, reflejos y sombras; h dibuja a 30 constantes en vez de a tirones. */
const STEP: { k: number; s: number; h?: boolean }[] = [{ k: 1, s: 0 }, { k: 0.8, s: 0 }, { k: 0.8, s: 1 }, { k: 0.5, s: 1 }, { k: 0.5, s: 2 }, { k: 0.2, s: 3 }, { k: 0, s: 4 }, { k: 0, s: 4, h: true }];
const KEY = "m3-calidad";
/** Vigila el tiempo real por fotograma y sube o baja un escalón para que el movimiento sea siempre parejo. */
export class Governor {
  /** 0..4: cuánto se espacian las pasadas secundarias */ save = 0; half = false; dpr: number; q = 0;
  private w: number[] = []; private good = 0; private wait = 0; private back = 8; private tried = -1; private from = 0; private top = 0; private slow = 20.5;
  constructor(private t: Tier, private apply: (dpr: number) => void) { this.dpr = Math.min(devicePixelRatio, t.dpr); try { const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as { t: string; q: number } | null; if (v?.t === t.name) this.q = Math.max(0, Math.min(STEP.length - 2, v.q - 1)); } catch { /* sin memoria, se aprende otra vez */ } this.set(this.q, true); }
  private set(q: number, first = false) {
    this.q = Math.max(0, Math.min(STEP.length - 1, q)); const e = STEP[this.q], hi = Math.min(devicePixelRatio, this.t.dpr), lo = Math.min(hi, this.t.min), d = lo + (hi - lo) * e.k; this.save = e.s; this.half = !!e.h; this.w.length = 0; if (Math.abs(d - this.dpr) > 0.02) { this.dpr = d; if (!first) this.apply(d); }
    if (!first) try { localStorage.setItem(KEY, JSON.stringify({ t: this.t.name, q: this.q })); } catch { /* igual */ }
  }
  /** arranque: con lo que tarda la escena más pesada se elige el escalón antes de abrir, y no a la vista */
  begin(ms: number) { const q = [12, 15, 19, 25, 34, 50].findIndex((x) => ms < x); this.set(q < 0 ? STEP.length - 2 : q); }
  tick(ms: number) {
    if (ms > 160) { this.w.length = 0; return; } this.w.push(ms); if (this.w.length < 32) return;
    // la media sin los cuatro peores: un tirón suelto no cambia la calidad
    const a = this.w.sort((x, y) => x - y).slice(0, 28), m = a.reduce((s, x) => s + x, 0) / 28; this.w = []; if (this.wait > 0) this.wait--;
    if (this.half) { if (m > 40 || this.wait > 0) return; this.tried = this.q; this.wait = 3; return this.set(this.q - 1); }
    if (m > this.slow) {
      if (this.tried >= 0 && this.wait > 0) { const b = this.tried; this.tried = -1; this.back = Math.min(120, this.back * 2); this.set(b); this.wait = this.back; return; }
      if (!this.from) { this.from = m; this.top = this.q; } this.good = 0;
      if (this.q >= STEP.length - 2) {
        // si aligerar no ha servido de nada, el límite lo pone el navegador (ahorro de batería, pantalla a 30 Hz): se recupera la nitidez
        if (this.from > 28 && this.from / m < 1.12) { this.slow = 42; this.from = 0; return this.set(this.top); } if (m < 23) return; this.wait = this.back;
      }
      this.set(this.q + (m > 34 ? 2 : 1));
    } else { this.from = 0; if (this.wait <= 0) this.tried = -1; if (m < this.slow * 0.86 && this.q > 0 && this.wait <= 0 && ++this.good > 7) { this.good = 0; this.tried = this.q; this.wait = 4; this.set(this.q - 1); } }
  }
}
