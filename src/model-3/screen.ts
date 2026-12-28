// Pantalla central en directo: marca, velocidad, autonomía y mapa salen de lo que hace el coche.
import * as THREE from "three";
import type { PlaceId } from "./world";
import { HOLE } from "./viz";

export type Drive = { kmh: number; pct: number; km: number; dist: number; place: PlaceId; limit: number; gear?: "P" | "D"; wake?: number; hello?: number; name?: string; foot?: number; turn?: "" | "I" | "D" | "ID"; talk?: Talk; /** hueco para la calle en 3D */ viz?: boolean; temp?: number };
/** conversación con Grok: k 0..1 abre el panel; q y a, lo dicho hasta ahora; lvl, el nivel real de la voz; card 0..1, la acción hecha */
export type Talk = { k: number; t: number; say: "oye" | "piensa" | "habla" | "hecho"; q: string; a: string; lvl: (back: number) => number; card: number; act: string; sub: string };
const LAND: Record<PlaceId, string> = { ciudad: "#e6e9eb", bosque: "#cddfc8", costa: "#dde4d2", desierto: "#ecdcc4" };
const h = (n: number) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

export class Screen {
  private c = document.createElement("canvas"); private g: CanvasRenderingContext2D; tex: THREE.CanvasTexture; private key = "";
  constructor(private base: CanvasImageSource, private q = 1.6) {
    this.c.width = Math.round(1200 * q); this.c.height = Math.round(728 * q); /* en memoria normal: enviarlo a la gráfica cuesta la tercera parte */ this.g = this.c.getContext("2d", { willReadFrequently: true })!; const b = document.createElement("canvas"); b.width = this.c.width; b.height = this.c.height; const h = b.getContext("2d", { willReadFrequently: true })!; h.imageSmoothingQuality = "high"; h.drawImage(base, 0, 0, b.width, b.height); this.base = b; this.tex = new THREE.CanvasTexture(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.tex.flipY = false; this.tex.anisotropy = 16;
    this.draw({ kmh: 0, pct: 80, km: 344, dist: 0, place: "ciudad", limit: 50 });
  }
  draw(d: Drive) {
    const v = Math.round(d.kmh), now = new Date(), clock = `${now.getHours()}:${String(now.getMinutes()).padStart(2, "0")}`, key = [v, Math.round(d.pct), Math.round(d.km), Math.round(d.dist * 1.5), d.place, clock, d.gear, Math.round((d.wake ?? 1) * 25), Math.round((d.hello ?? 0) * 25), d.name, Math.round((d.foot ?? 0) * 10), d.turn, d.temp, d.viz, d.talk && d.talk.k > 0 ? Math.round(d.talk.k * 50) + "/" + (d.talk.say === "hecho" ? d.talk.card : Math.round(d.talk.t * 30)) + d.talk.q : ""].join(); if (key === this.key) return; this.key = key;
    const g = this.g, T = (s: string, x: number, y: number, px: number, c = "#26282c", w = 500, a: CanvasTextAlign = "center") => { g.font = `${w} ${px}px "Instrument Sans", sans-serif`; g.fillStyle = c; g.textAlign = a; g.textBaseline = "middle"; g.fillText(s, x, y); };
    g.setTransform(this.q, 0, 0, this.q, 0, 0); g.imageSmoothingQuality = "high"; g.clearRect(0, 0, 1200, 728); this.map(d); g.drawImage(this.base, 0, 0, 1200, 728);
    if (d.viz) g.clearRect(HOLE.x, HOLE.y, HOLE.w, HOLE.h); if (d.temp && d.temp !== 21) { g.fillStyle = "#fafafa"; g.fillRect(624, 676, 64, 40); T(`${d.temp}°`, 656, 697, 34, "#26282c", 500); }
    // marcha: D en movimiento, P parado
    const on = (d.gear ?? (v > 0 ? "D" : "P")) === "D" ? 3 : 0; "PRND".split("").forEach((q, i) => T(q, 44 + i * 30, 33, i === on ? 30 : 23, i === on ? "#26282c" : "#b9bcc0", i === on ? 600 : 500));
    T(String(v), 215, 98, 84, "#26282c", 400); T(String(d.limit), 350, 124, 31, v > d.limit + 2 ? "#ce3c38" : "#26282c", 600);
    T(`${Math.round(d.km)} km`, 340, 33, 19, "#43464a", 500, "right"); g.lineWidth = 2; g.strokeStyle = "#5a5c60"; g.beginPath(); g.roundRect(354, 23, 41, 20, 4.5); g.stroke(); g.fillStyle = "#5a5c60"; g.fillRect(397, 29, 3, 8); g.fillStyle = d.pct < 20 ? "#d98a1f" : "#3fae5a"; g.beginPath(); g.roundRect(357, 26, Math.max(3, (35 * d.pct) / 100), 14, 2); g.fill();
    // intermitentes en el panel, como en el coche
    for (const [sd, x, m] of [["I", 128, -1], ["D", 300, 1]] as const) if (d.turn?.includes(sd)) { g.fillStyle = "#22b14c"; g.beginPath(); g.moveTo(x + 24 * m, 98); g.lineTo(x + 2 * m, 78); g.lineTo(x + 2 * m, 90); g.lineTo(x - 18 * m, 90); g.lineTo(x - 18 * m, 106); g.lineTo(x + 2 * m, 106); g.lineTo(x + 2 * m, 118); g.closePath(); g.fill(); }
    T(clock, 525, 23, 18, "#26282c", 600);
    g.fillStyle = "#262a32"; g.beginPath(); g.roundRect(450, 111, 236, 88, 10); g.fill(); g.strokeStyle = "#fff"; g.lineWidth = 4; g.lineCap = g.lineJoin = "round"; g.beginPath(); g.moveTo(486, 177); g.lineTo(486, 135); g.moveTo(474, 147); g.lineTo(486, 134); g.lineTo(498, 147); g.stroke();
    const left = 12.4 - ((d.dist / 1000) % 12); T(`${left.toFixed(1).replace(".", ",")} km`, 520, 142, 25, "#fff", 600, "left"); T("Sigue recto", 520, 172, 16, "#c4c8d0", 500, "left");
    // al abrir la puerta despierta y saluda; con el freno pisado queda lista
    if (d.talk && d.talk.k > 0) this.grok(d.talk);
    const hi = d.hello ?? 0, wk = d.wake ?? 1;
    if (hi > 0) {
      const e = 1 - (1 - hi) ** 3, ft = d.foot ?? 0, l = g.createLinearGradient(0, 0, 0, 728); l.addColorStop(0, "#fbfcfc"); l.addColorStop(1, "#dfe2e5"); g.globalAlpha = Math.min(1, hi * 1.5); g.fillStyle = l; g.fillRect(0, 0, 1200, 728); T(clock, 600, 44, 24, "#26282c", 600);
      T("Hola,", 90, 214 + 26 * (1 - e), 54, "#5a5e64", 500, "left"); g.font = '850 168px "Anybody", sans-serif'; g.fillStyle = "#131518"; g.textAlign = "left"; const w = g.measureText(d.name ?? "").width, k = Math.min(1, 1020 / w); g.save(); g.translate(84, 350 + 26 * (1 - e)); g.scale(k, k); g.fillText(d.name ?? "", 0, 0); g.restore();
      g.fillStyle = "#c9cdd1"; g.beginPath(); g.roundRect(90, 486, 1020, 14, 7); g.fill(); g.fillStyle = "#2fae5b"; g.beginPath(); g.roundRect(90, 486, (1020 * d.pct * e) / 100, 14, 7); g.fill(); T(`${Math.round(d.km)} km`, 90, 546, 40, "#131518", 600, "left"); T(`${Math.round(d.pct)} %`, 1110, 546, 40, "#5a5e64", 500, "right"); T(ft > 0.95 ? "Listo para conducir" : "Pisa el freno y elige marcha", 1110, 636, 34, ft > 0.95 ? "#1d8a44" : "#5a5e64", 600, "right"); g.globalAlpha = 1;
    }
    if (wk < 1) { g.fillStyle = `rgba(4,5,6,${1 - wk})`; g.fillRect(0, 0, 1200, 728); }
    this.tex.needsUpdate = true;
  }
  /** panel de Grok: escucha, piensa y contesta palabra a palabra */
  private grok({ k, t, say, q, a, lvl, card, act, sub }: Talk) {
    const g = this.g, e = 1 - (1 - k) ** 3, X = 446, Y = 84 + 40 * (1 - e), W = 738, H = 560; g.save(); g.globalAlpha = Math.min(1, k * 1.6); g.shadowColor = "#0007"; g.shadowBlur = 40 * this.q; g.fillStyle = "#0a0b0d"; g.beginPath(); g.roundRect(X, Y, W, H, 26); g.fill(); g.shadowBlur = 0; g.clip();
    const T = (s: string, x: number, y: number, px: number, c: string, w = 500, al: CanvasTextAlign = "left") => { g.font = `${w} ${px}px "Instrument Sans", sans-serif`; g.fillStyle = c; g.textAlign = al; g.textBaseline = "middle"; g.fillText(s, x, y); };
    const wrap = (s: string, w: number, px: number, wt: number) => { g.font = `${wt} ${px}px "Instrument Sans", sans-serif`; const out: string[] = []; let l = ""; for (const p of s.split(" ")) { const n = l ? l + " " + p : p; if (g.measureText(n).width > w && l) { out.push(l); l = p; } else l = n; } if (l) out.push(l); return out; };
    T("Grok", X + 34, Y + 42, 30, "#fff", 600); T({ oye: "Te escucho", piensa: "Pensando", habla: "Respondiendo", hecho: "Hecho" }[say], X + W - 34, Y + 42, 20, "#8d939b", 500, "right");
    // la onda sale de la voz que suena: el centro es ahora y los lados, lo que se acaba de oír
    const N = 57, cx = X + W / 2, cy = Y + 142, mid = (N - 1) / 2; for (let i = 0; i < N; i++) { const f = Math.abs(i - mid) / mid, env = Math.cos(f * 1.5) ** 1.4, v = say === "piensa" ? 0.1 + 0.26 * Math.max(0, Math.sin(t * 8 - i * 0.24)) : say === "hecho" ? 0.04 : 0.05 + 0.95 * lvl(f * 0.55) * (0.72 + 0.28 * Math.sin(i * 2.4)), hh = 5 + 104 * env * v; g.fillStyle = say === "oye" ? `rgba(150,200,255,${0.3 + 0.7 * env})` : `rgba(255,255,255,${0.25 + 0.75 * env})`; g.beginPath(); g.roundRect(cx + (i - mid) * 11.3 - 2.6, cy - hh / 2, 5.2, hh, 2.6); g.fill(); }
    const qs = q ? wrap(q, 460, 25, 500) : []; if (qs.length) { g.font = '500 25px "Instrument Sans", sans-serif'; const w = Math.max(...qs.map((l) => g.measureText(l).width)) + 44, h = qs.length * 32 + 24; g.fillStyle = "#24272c"; g.beginPath(); g.roundRect(X + W - 34 - w, Y + 222, w, h, 22); g.fill(); qs.forEach((l, i) => T(l, X + W - 12 - w, Y + 251 + i * 32, 25, "#fff")); }
    if (a) wrap(a, W - 68, 34, 500).forEach((l, i) => T(l, X + 34, Y + 330 + i * 43, 34, "#f4f5f6"));
    if (card > 0) { g.globalAlpha *= card; g.fillStyle = "#f4f5f6"; g.beginPath(); g.roundRect(X + 34, Y + H - 108 + 12 * (1 - card), W - 68, 78, 20); g.fill(); T(act, X + 58, Y + H - 69 + 12 * (1 - card), 28, "#131518", 600); T(sub, X + W - 58, Y + H - 69 + 12 * (1 - card), 24, "#5a5e64", 500, "right"); }
    g.restore();
  }
  private map({ place, dist }: Drive) {
    // norte arriba no: el mapa gira con el coche, que siempre mira hacia arriba
    const g = this.g, X = 815, Y = 470, k = 1.7, y = (m: number) => Y - (m - dist) * k; g.save(); g.beginPath(); g.rect(430, 0, 770, 661); g.clip(); g.fillStyle = LAND[place]; g.fillRect(430, 0, 770, 661);
    const each = (step: number, f: (i: number, py: number) => void) => { for (let i = Math.floor((dist - 160) / step); i * step < dist + 330; i++) f(i, y(i * step)); };
    if (place === "ciudad") {
      each(48, (i, p) => { for (let j = -4; j <= 4; j++) { const s = h(i * 7.3 + j * 3.1); if (s < 0.12) { g.fillStyle = "#cbe1cc"; g.fillRect(X + j * 96 + 10, p - 74, 76, 64); } else for (let q = 0; q < 4; q++) { g.fillStyle = "#d4d9dc"; g.fillRect(X + j * 96 + 14 + (q % 2) * 38, p - 70 + (q >> 1) * 32, 18 + 16 * h(i + j * 5 + q), 14 + 12 * h(i * 3 + j + q)); } } });
      g.strokeStyle = "#fff"; g.lineWidth = 9; g.beginPath(); each(48, (_, p) => { g.moveTo(430, p); g.lineTo(1200, p); }); for (let j = -4; j <= 4; j++) if (j) { g.moveTo(X + j * 96, 0); g.lineTo(X + j * 96, 661); } g.stroke();
    } else {
      const c = { bosque: "#b3cfac", costa: "#c9d6bc", desierto: "#e0caa8" }[place]; each(34, (i, p) => { for (let j = 0; j < 5; j++) { const s = h(i * 3.7 + j), x = X + (s - 0.5) * 760; g.fillStyle = c; g.beginPath(); g.ellipse(x, p + h(i + j * 9) * 40, place === "bosque" ? 11 : 34, place === "bosque" ? 11 : 9, 0.2, 0, 7); g.fill(); } });
      if (place === "costa") { g.fillStyle = "#b0d0e8"; g.beginPath(); g.moveTo(1200, 0); for (let p = -10; p < 680; p += 14) { const m = dist + (Y - p) / k; g.lineTo(X + 62 + 16 * Math.sin(m * 0.031) + 8 * Math.sin(m * 0.083), p); } g.lineTo(1200, 680); g.fill(); }
      g.strokeStyle = "#fff"; g.lineWidth = 6; g.beginPath(); each(260, (i, p) => { g.moveTo(X, p); g.bezierCurveTo(X - 120, p - 10, X - 200, p - 90 * h(i), 420, p - 60); }); g.stroke();
    }
    g.lineCap = "butt"; g.strokeStyle = "#fff"; g.lineWidth = 24; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, 661); g.stroke(); g.strokeStyle = "#4285f4"; g.lineWidth = 11; g.beginPath(); g.moveTo(X, 0); g.lineTo(X, Y); g.stroke();
    g.fillStyle = "#fff"; g.shadowColor = "#0005"; g.shadowBlur = 10; g.beginPath(); g.arc(X, Y, 25, 0, 7); g.fill(); g.shadowBlur = 0; g.fillStyle = "#c40f1c"; g.beginPath(); g.moveTo(X, Y - 17); g.lineTo(X + 13, Y + 13); g.lineTo(X, Y + 6); g.lineTo(X - 13, Y + 13); g.fill(); g.restore();
  }
}
