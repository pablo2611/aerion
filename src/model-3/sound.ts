// Sonido: muestras propias y música, disparadas por los mismos valores que mueven lo que se ve.
import D from "./sonidos.json";
import V from "./voz.json";
import C from "./cine.json";

export type Hit = keyof typeof D.golpes;
export type Loop = keyof typeof D.bucles;
export type Line = keyof typeof V;
/** la voz de cine: tres momentos, con su sala y sus graves */
export type Reel = keyof typeof C;
type Bus = "calle" | "coche" | "golpe" | "musica";
const BUS: Partial<Record<Loop, Bus>> = { lluviaFuera: "calle", costa: "calle", bosque: "calle", desierto: "calle", sala: "calle", musicaCalma: "musica", musicaMarcha: "musica" };
const base = import.meta.env.BASE_URL + "model-3/audio/", KEY = "m3-sonido";
type Live = { g: GainNode; s: AudioBufferSourceNode; v: number; r: number };

export class Sound {
  on = false; ctx?: AudioContext; meter?: AnalyserNode; ready = false; /** últimos sonidos lanzados, para comprobar la sincronía */ log: { n: Hit; t: number }[] = [];
  private master!: GainNode; private bus = {} as Record<Bus, GainNode>; private wall!: BiquadFilterNode; private hits?: AudioBuffer; private bufs: Partial<Record<Loop, AudioBuffer>> = {}; private live: Partial<Record<Loop, Live>> = {};
  private st: Record<string, boolean> = {}; private last: Partial<Record<Hit, number>> = {}; private quiet = 0; private vb?: AudioBuffer; private vg!: GainNode; private talk?: { k: Line; s: AudioBufferSourceNode; g: GainNode; t0: number }; private cb?: AudioBuffer; private reel?: { k: Reel; s: AudioBufferSourceNode; g: GainNode; t0: number }; /** momentos de cine que han sonado */ reels: Reel[] = []; private soft = -1; /** frases dichas, para comprobar la sincronía */ said: { k: Line; from: number }[] = []; private shut = -1; private low = -1;

  /** el navegador solo deja sonar tras un gesto; si la persona lo apagó, se respeta */
  get wanted() { try { return localStorage.getItem(KEY) !== "no"; } catch { return true; } }
  async toggle(on: boolean, save = true) {
    this.on = on; if (save) try { localStorage.setItem(KEY, on ? "si" : "no"); } catch { /* sin almacenamiento */ }
    if (on && !this.ctx) this.build(); const c = this.ctx; if (!c) return; if (on) void c.resume().catch(() => 0);
    this.master.gain.setTargetAtTime(this.on ? 0.9 : 0, c.currentTime, 0.12); if (!on) setTimeout(() => { if (!this.on) void c.suspend(); }, 700);
  }
  /** ¿de verdad está sonando? Hasta que hay un gesto, el navegador lo tiene en pausa */
  get awake() { return this.on && this.ctx?.state === "running"; }
  private build() {
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext, c = (this.ctx = new AC({ latencyHint: "interactive" })), G = (v: number, to: AudioNode) => { const g = c.createGain(); g.gain.value = v; g.connect(to); return g; };
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -9; lim.ratio.value = 8; lim.attack.value = 0.003; lim.release.value = 0.2; this.meter = c.createAnalyser(); this.meter.fftSize = 2048; lim.connect(this.meter).connect(c.destination); this.master = G(0, lim);
    this.wall = c.createBiquadFilter(); this.wall.type = "lowpass"; this.wall.frequency.value = 18000; this.wall.Q.value = 0.4; this.wall.connect(this.master);
    this.bus = { calle: G(1, this.wall), coche: G(1, this.master), golpe: G(1, this.master), musica: G(1, this.master) }; this.vg = G(1.45, this.master); void this.fetch();
  }
  private async fetch() {
    const get = async (n: string) => this.ctx!.decodeAudioData(await (await fetch(`${base}${n}.mp3`)).arrayBuffer());
    try { [this.vb, this.hits] = await Promise.all([get("voz"), get("golpes")]); } catch (e) { console.warn("sonido", e); }
    void get("cine").then((b) => (this.cb = b)).catch((e) => console.warn("sonido", e));
    await Promise.all((Object.keys(D.bucles) as Loop[]).map(async (n) => { try { this.bufs[n] = await get(n); } catch (e) { console.warn("sonido", e); } })); this.ready = true;
  }
  /** g volumen, r tono, pan -1..1, gap separación mínima, wait retardo */
  /** mientras se prepara la página en segundo plano, nada suena */ hold = false;
  play(n: Hit, o: { g?: number; r?: number; pan?: number; gap?: number; wait?: number } = {}) {
    if (this.hold) return;
    const now = performance.now(); if (this.soft > 0.5 && n.startsWith("pasa")) o = { ...o, g: (o.g ?? 1) * 0.3 }; if (now < this.quiet || now - (this.last[n] ?? -1e9) < (o.gap ?? 0.09) * 1000) return; this.last[n] = now; this.log.push({ n, t: now }); if (this.log.length > 400) this.log.shift();
    const c = this.ctx; if (!c || !this.on || !this.hits) return; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner?.(), [at, len] = D.golpes[n]; s.buffer = this.hits; s.playbackRate.value = o.r ?? 1; g.gain.value = o.g ?? 1; s.connect(g); if (p) { p.pan.value = o.pan ?? 0; g.connect(p).connect(this.bus.golpe); } else g.connect(this.bus.golpe); s.start(c.currentTime + (o.wait ?? 0), at, len);
  }
  loop(n: Loop, v: number, r = 1, tau = 0.12) { if (this.hold) return;
    const c = this.ctx, b = this.bufs[n]; if (!c || !b) return; let l = this.live[n];
    if (!l) { if (v < 0.004) return; const [from, len] = D.bucles[n], s = c.createBufferSource(), g = c.createGain(); s.buffer = b; s.loop = true; s.loopStart = from; s.loopEnd = from + len; s.playbackRate.value = r; g.gain.value = 0; s.connect(g).connect(this.bus[BUS[n] ?? "coche"]); s.start(0, from + (n.startsWith("musica") ? 0 : Math.random() * len)); l = this.live[n] = { g, s, v: 0, r }; }
    const t = c.currentTime; if (Math.abs(l.v - v) > 0.003 || (v === 0 && l.v !== 0)) { l.v = v; l.g.gain.setTargetAtTime(v, t, tau); } if (Math.abs(l.r - r) > 0.004) { l.r = r; l.s.playbackRate.setTargetAtTime(r, t, 0.06); }
  }
  /** dentro y con la puerta cerrada, la calle se oye a través del cristal */
  muffle(k: number) { if (!this.ctx || Math.abs(k - this.shut) < 0.01) return; this.shut = k; const t = this.ctx.currentTime; this.wall.frequency.setTargetAtTime(18000 * (900 / 18000) ** k, t, 0.05); }
  /** la música se aparta cuando hay algo que escuchar */
  duck(k: number) { if (!this.ctx || Math.abs(k - this.low) < 0.02) return; this.low = k; this.bus.musica.gain.setTargetAtTime(1 - k, this.ctx.currentTime, 0.25); }
  /** la calle y el coche bajan mientras alguien habla */
  yield_(k: number) { if (!this.ctx || Math.abs(k - this.soft) < 0.02) return; this.soft = k; const t = this.ctx.currentTime; this.bus.calle.gain.setTargetAtTime(1 - 0.62 * k, t, 0.18); this.bus.coche.gain.setTargetAtTime(1 - 0.55 * k, t, 0.18); }
  /** dice una frase desde el segundo at; null la corta. Devuelve por dónde va el audio, o -1 si no suena */
  say(k: Line | null, at = 0): number {
    const c = this.ctx, w = this.talk; if (w && (w.k !== k || !this.awake)) { const t = c!.currentTime; w.g.gain.setTargetAtTime(0, t, 0.03); w.s.stop(t + 0.16); this.talk = undefined; }
    if (!k || !c || !this.awake || !this.vb) return -1; const v = V[k]; if (!this.talk) { if (at > v.fin - 0.1) return -1; const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.vb; g.gain.value = 1; s.connect(g).connect(this.vg); s.start(0, v.at + at, v.len - at); this.talk = { k, s, g, t0: c.currentTime - at }; this.said.push({ k, from: at }); if (this.said.length > 40) this.said.shift(); }
    return c.currentTime - this.talk.t0 - (c.outputLatency || c.baseLatency || 0);
  }
  /** pone un momento de cine desde el principio; false si todavía no puede sonar */
  film(k: Reel): boolean {
    const c = this.ctx; if (!c || !this.awake || !this.cb || performance.now() < this.quiet) return false; this.cutFilm(0.08); const s = c.createBufferSource(), g = c.createGain(); s.buffer = this.cb; s.connect(g).connect(this.master); s.start(0, C[k].at, C[k].len); const o = { k, s, g, t0: c.currentTime }; this.reel = o; s.onended = () => { if (this.reel === o) this.reel = undefined; }; this.reels.push(k); if (this.reels.length > 40) this.reels.shift(); return true;
  }
  /** por dónde va la película, en segundos, o -1 */
  get reelT() { const c = this.ctx, o = this.reel; return c && o && this.awake ? Math.max(0, c.currentTime - o.t0 - (c.outputLatency || c.baseLatency || 0)) : -1; }
  get playing() { return this.reel?.k; }
  /** la corta con un fundido */
  cutFilm(tau = 0.35) { const o = this.reel, c = this.ctx; if (!o || !c) return; this.reel = undefined; o.g.gain.setTargetAtTime(0, c.currentTime, tau); o.s.stop(c.currentTime + tau * 6); }
  /** avisa una vez al cruzar: up al encender, down al apagar */
  edge(k: string, on: boolean, up?: () => void, down?: () => void) { const was = this.st[k]; if (was === on) return; this.st[k] = on; if (was !== undefined) (on ? up : down)?.(); }
  /** igual, con un valor que abre y cierra: el golpe de cierre cae cuando la pieza llega a tope */
  gate(k: string, v: number, up?: () => void, down?: () => void) { this.edge(k, this.st[k] ? v > 0.018 : v > 0.045, up, down); }
  forget(...k: string[]) { k.forEach((n) => (this.st[n] = false)); }
  /** durante un salto de la página cambian muchas cosas a la vez: no se cuentan */
  hush(ms: number) { this.quiet = Math.max(this.quiet, performance.now() + ms); }
}
