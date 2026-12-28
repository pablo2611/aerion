// Rótulos de lo que ve el coche: recuadros sobre la imagen en directo y nombre junto a cada marco de la calle.
import * as THREE from "three";
import { NAME, Traffic, type Thing } from "./traffic";
const INK = { rojo: "#ff6a57", ambar: "#ffbf4d", verde: "#6df0b4" }, SAY = { rojo: "rojo", ambar: "ámbar", verde: "verde" };
const tint = (o: Thing) => (o.light ? INK[o.light] : o.kind === "persona" ? "#ffd88a" : "#ffffff"), name = (o: Thing) => NAME[o.kind] + (o.light ? ` ${SAY[o.light]}` : "");
export class Tags {
  private g: CanvasRenderingContext2D; private v = new THREE.Vector3(); private clean = true; /** lo último rotulado, para comprobarlo */ last: string[] = [];
  constructor(private c: HTMLCanvasElement) { this.g = c.getContext("2d")!; }
  size(W: number, H: number) { const k = Math.min(2, devicePixelRatio || 1); this.c.width = Math.round(W * k); this.c.height = Math.round(H * k); this.g.setTransform(k, 0, 0, k, 0, 0); this.clean = true; }
  private pill(s: string, x: number, y: number, c: string, a: number, px = 13) {
    const g = this.g; g.font = `600 ${px}px "Instrument Sans", sans-serif`; const w = g.measureText(s).width + 16, h = px + 10; g.globalAlpha = a; g.fillStyle = "rgba(10,12,15,.72)"; g.beginPath(); if (g.roundRect) g.roundRect(x, y - h, w, h, h / 2); else g.rect(x, y - h, w, h); g.fill(); g.fillStyle = c; g.textBaseline = "middle"; g.textAlign = "left"; g.fillText(s, x + 8, y - h / 2 + 0.5); return w;
  }
  draw(list: Thing[], main: THREE.PerspectiveCamera, eye: THREE.PerspectiveCamera, feed: DOMRect | null, k: number, W: number, H: number, avoid: DOMRect[]) {
    const g = this.g, v = this.v; if (k <= 0.01) { if (!this.clean) { g.clearRect(0, 0, W, H); this.clean = true; } return; } g.clearRect(0, 0, W, H); this.clean = false; this.last = [];
    const see = list.filter((o) => o.seen > 0.15).map((o) => ({ o, d: Math.hypot(o.x, o.z) })).sort((a, b) => a.d - b.d), used: number[][] = [];
    // en la calle: solo lo más cercano, sin pisar textos ni otros rótulos
    for (const { o, d } of see) {
      if (used.length >= 6) break; const b = Traffic.box(o); v.set(o.x, o.y + b[3] + b[1] / 2 + 0.12, o.z).project(main); if (v.z > 1) continue; const s = `${name(o)}  ${Math.round(d)} m`, w = s.length * 7.2 + 16, x = (v.x * 0.5 + 0.5) * W - w / 2, y = (0.5 - v.y * 0.5) * H - 4; if (x < 8 || x + w > W - 8 || y < 90 || y > H - 20) continue;
      const hit = (l: number, t: number, r: number, q: number) => x < r + 6 && x + w > l - 6 && y - 23 < q + 4 && y > t - 4; if (avoid.some((r) => hit(r.left, r.top, r.right, r.bottom)) || used.some((r) => hit(r[0], r[1], r[2], r[3]))) continue; used.push([x, y - 23, x + w, y]); this.pill(s, x, y, tint(o), o.seen * k);
    }
    if (feed) {
      g.save(); g.beginPath(); if (g.roundRect) g.roundRect(feed.left, feed.top, feed.width, feed.height, 28); else g.rect(feed.left, feed.top, feed.width, feed.height); g.clip(); const boxes: number[][] = [], put: number[][] = [];
      for (const { o } of see) {
        if (boxes.length >= 9) break; const [l, h, w, cy] = Traffic.box(o), c = Math.cos(o.ry), s = Math.sin(o.ry); let x0 = 9, x1 = -9, y0 = 9, y1 = -9, ok = true;
        for (const X of [-1, 1]) for (const Y of [-1, 1]) for (const Z of [-1, 1]) { const a = (X * l) / 2, q = (Z * w) / 2; v.set(o.x + c * a + s * q, o.y + cy + (Y * h) / 2, o.z - s * a + c * q).applyMatrix4(eye.matrixWorldInverse); if (v.z > -0.4) { ok = false; continue; } v.applyMatrix4(eye.projectionMatrix); x0 = Math.min(x0, v.x); x1 = Math.max(x1, v.x); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
        if (!ok || x1 < -0.96 || x0 > 0.96 || y1 < -0.96 || y0 > 0.96) continue; const X = (n: number) => feed.left + (Math.max(-0.97, Math.min(0.97, n)) * 0.5 + 0.5) * feed.width, Y = (n: number) => feed.top + (0.5 - Math.max(-0.95, Math.min(0.95, n)) * 0.5) * feed.height, b = [X(x0), Y(y1), X(x1), Y(y0)], ar = (b[2] - b[0]) * (b[3] - b[1]); if (b[3] - b[1] < 7) continue;
        // lo tapado por algo más cercano no se marca dos veces
        if (boxes.some((n) => Math.max(0, Math.min(b[2], n[2]) - Math.max(b[0], n[0])) * Math.max(0, Math.min(b[3], n[3]) - Math.max(b[1], n[1])) > ar * 0.55)) continue; boxes.push(b); this.last.push(name(o));
        const q = Math.min(12, (b[2] - b[0]) * 0.32, (b[3] - b[1]) * 0.32), col = tint(o); g.globalAlpha = o.seen * k; g.strokeStyle = col; g.lineWidth = 1.8; g.lineCap = "round"; g.beginPath(); for (const [cx, cy_, sx, sy] of [[b[0], b[1], 1, 1], [b[2], b[1], -1, 1], [b[2], b[3], -1, -1], [b[0], b[3], 1, -1]]) { g.moveTo(cx + sx * q, cy_); g.lineTo(cx, cy_); g.lineTo(cx, cy_ + sy * q); } g.stroke();
        const t = name(o), tw = t.length * 6.2 + 16, tx = Math.min(Math.max(b[0], feed.left + 8), feed.left + feed.width - tw - 8), ty = Math.max(b[1] - 4, feed.top + 30); if (!put.some((n) => tx < n[2] + 3 && tx + tw > n[0] - 3 && ty - 21 < n[3] && ty > n[1])) { put.push([tx, ty - 21, tx + tw, ty]); this.pill(t, tx, ty, col, o.seen * k, 11); }
      } g.restore();
    } g.globalAlpha = 1;
  }
}
