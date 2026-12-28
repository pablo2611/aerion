// "Model 3" escrito a mano: la pluma avanza con la carga real.
const P: number[][][] = [
  [
    [-0.05, 0.12], [0.1, 0.0], [0.45, 1.0], [0.82, 2.1], [0.96, 2.14], [1.0, 1.2], [1.06, 0.36], [1.2, 0.32], [1.62, 1.3], [2.02, 2.14], [2.14, 2.08], [2.04, 1.0], [2.03, 0.2], [2.2, 0.02], [2.5, 0.25],
    [2.95, 0.85], [3.16, 1.0], [2.84, 0.82], [2.72, 0.3], [2.96, 0.02], [3.28, 0.32], [3.34, 0.82], [3.16, 1.0], [3.44, 0.84],
    [3.9, 0.92], [4.26, 1.0], [3.96, 0.86], [3.78, 0.34], [3.98, 0.02], [4.28, 0.34], [4.52, 1.2], [4.7, 2.22], [4.62, 2.18], [4.48, 1.0], [4.5, 0.2], [4.68, 0.02], [4.98, 0.28],
    [5.3, 0.62], [5.54, 0.94], [5.36, 1.04], [5.14, 0.62], [5.22, 0.12], [5.56, 0.04], [5.9, 0.5], [6.24, 1.45], [6.36, 2.18], [6.18, 2.24], [6.04, 1.3], [6.06, 0.3], [6.24, 0.02], [6.52, 0.22],
  ],
  [[7.0, 1.86], [7.32, 2.16], [7.64, 1.86], [7.46, 1.34], [7.14, 1.14], [7.52, 1.02], [7.68, 0.52], [7.32, 0.02], [6.86, 0.16], [6.2, -0.2], [4.5, -0.46], [2.2, -0.5], [0.8, -0.36]],
];
const pts: { x: number; y: number; w: number; d: number; up?: boolean }[] = [];
(() => {
  let d = 0;
  for (const S of P) for (let i = 0; i < S.length - 1; i++) {
    const a = S[Math.max(0, i - 1)], b = S[i], c = S[i + 1], e = S[Math.min(S.length - 1, i + 2)];
    for (let k = 0; k < 14; k++) {
      const t = k / 14, t2 = t * t, t3 = t2 * t;
      const f = (j: number) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3);
      const y = f(1), x = f(0) + y * 0.28, q = pts[pts.length - 1], up = i === 0 && k === 0;
      if (up) { d += q ? 0.35 : 0; pts.push({ x, y, d, w: 0.06, up }); } else { const dx = x - q.x, dy = y - q.y, l = Math.hypot(dx, dy); d += l; const down = Math.max(0, -dy / (l || 1)); pts.push({ x, y, d, w: q.w * 0.8 + (0.045 + 0.085 * down) * 0.2 }); }
    }
  }
})();
export const total = pts[pts.length - 1].d;
export function drawSignature(cv: HTMLCanvasElement, p: number, color: string) {
  const dpr = Math.min(2, devicePixelRatio), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext("2d")!, s = Math.min(W / 8.7, H / 3.4) * dpr, ox = cv.width / 2 - 4.05 * s, oy = cv.height / 2 + 0.95 * s;
  c.clearRect(0, 0, cv.width, cv.height); c.strokeStyle = color; c.lineCap = "round";
  const end = total * p;
  for (let i = 1; i < pts.length && pts[i].d <= end; i++) { const a = pts[i - 1], b = pts[i]; if (b.up) continue; c.lineWidth = b.w * s; c.beginPath(); c.moveTo(ox + a.x * s, oy - a.y * s); c.lineTo(ox + b.x * s, oy - b.y * s); c.stroke(); }
}
