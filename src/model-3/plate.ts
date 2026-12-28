// Chapa con el nombre que elijas. La misma textura sirve para el coche y para el cartel.
import * as THREE from "three";
export const clean = (s: string) => s.toUpperCase().replace(/[^\p{L}\p{N} ·-]/gu, "").replace(/\s+/g, " ").slice(0, 8);
export class Plate {
  c = document.createElement("canvas"); tex: THREE.CanvasTexture; bump: THREE.CanvasTexture; name = "MODEL 3"; private b = document.createElement("canvas");
  constructor() { this.c.width = this.b.width = 1024; this.c.height = this.b.height = 522; const T = (c: HTMLCanvasElement) => { const t = new THREE.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t; }; this.tex = T(this.c); this.tex.colorSpace = THREE.SRGBColorSpace; this.bump = T(this.b); this.set(this.name); }
  set(s: string) {
    this.name = clean(s).trim() || "MODEL 3"; const W = 1024, H = 522;
    for (const [c, ink, bg, edge] of [[this.c, "#15171a", "#eeeeea", "#15171a"], [this.b, "#fff", "#555", "#fff"]] as const) {
      const g = c.getContext("2d")!; g.fillStyle = bg; g.fillRect(0, 0, W, H); g.strokeStyle = edge; g.lineWidth = 9; g.beginPath(); g.roundRect(22, 22, W - 44, H - 44, 40); g.stroke(); g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "alphabetic";
      g.font = '800 250px "Anybody", sans-serif'; const w = g.measureText(this.name).width, k = Math.min(1.12, 880 / w); g.save(); g.translate(W / 2, 350); g.scale(k, Math.min(1.12, Math.max(k, 0.94))); g.fillText(this.name, 0, 0); g.restore();
      g.font = '600 44px "Instrument Sans", sans-serif'; g.fillText("100 % eléctrico", W / 2, 448); for (const x of [150, W - 150]) { g.beginPath(); g.arc(x, 74, 13, 0, 7); g.fillStyle = c === this.b ? "#000" : "#7c7f83"; g.fill(); }
    }
    this.tex.needsUpdate = this.bump.needsUpdate = true;
  }
}
