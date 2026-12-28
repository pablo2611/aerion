// Cristal líquido: cada botón refracta lo que tiene detrás con su propia lente y el brillo sigue al puntero.
const NS = "http://www.w3.org/2000/svg"; let defs: SVGSVGElement | undefined, id = 0; const made = new WeakMap<Element, { w: number; h: number; f: SVGFilterElement }>();
const lens = /Chrome\//.test(navigator.userAgent) && !matchMedia("(pointer: coarse)").matches;
function map(w: number, h: number, rad: number) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d")!, im = g.createImageData(w, h), B = Math.min(20, h * 0.36), r = Math.min(rad, w / 2, h / 2);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const px = x + 0.5 - w / 2, py = y + 0.5 - h / 2, ax = Math.abs(px) - w / 2 + r, ay = Math.abs(py) - h / 2 + r, mx = Math.max(ax, 0), my = Math.max(ay, 0), l = Math.hypot(mx, my), d = r - l - Math.min(Math.max(ax, ay), 0); let nx = 0, ny = 0; if (l > 0) { nx = (mx / l) * Math.sign(px); ny = (my / l) * Math.sign(py); } else if (ax > ay) nx = Math.sign(px); else ny = Math.sign(py);
    const s = Math.max(0, 1 - d / B), m = s * s * s, i = (y * w + x) * 4; im.data[i] = 128 - 127 * nx * m; im.data[i + 1] = 128 - 127 * ny * m; im.data[i + 2] = 128; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return c.toDataURL();
}
function fit(e: HTMLElement) {
  const w = e.offsetWidth, h = e.offsetHeight; if (w < 8 || h < 8 || w > 900) return; let q = made.get(e); if (q && q.w === w && q.h === h) return;
  const mk = (n: string, a: Record<string, string>) => { const x = document.createElementNS(NS, n); for (const k in a) x.setAttribute(k, a[k]); return x; };
  if (!q) { const n = "lente" + id++, f = mk("filter", { id: n, filterUnits: "userSpaceOnUse", primitiveUnits: "userSpaceOnUse", "color-interpolation-filters": "sRGB", x: "0", y: "0" }) as SVGFilterElement; f.append(mk("feGaussianBlur", { in: "SourceGraphic", stdDeviation: "2.2", result: "b" }), mk("feImage", { x: "0", y: "0", preserveAspectRatio: "none", result: "m" }), mk("feDisplacementMap", { in: "b", in2: "m", scale: "52", xChannelSelector: "R", yChannelSelector: "G", result: "d" }), mk("feColorMatrix", { in: "d", type: "saturate", values: "1.5" })); defs!.append(f); q = { w, h, f }; made.set(e, q); e.style.setProperty("--lens", `url(#${n})`); }
  q.w = w; q.h = h; for (const x of [q.f, q.f.children[1]]) { x.setAttribute("width", String(w)); x.setAttribute("height", String(h)); } q.f.children[1].setAttribute("href", map(w, h, parseFloat(getComputedStyle(e).borderTopLeftRadius) || 0));
}
export function glass() {
  const all = [...document.querySelectorAll<HTMLElement>(".glass")]; addEventListener("pointermove", (e) => { const b = (e.target as Element).closest?.<HTMLElement>(".glass"); if (!b) return; const r = b.getBoundingClientRect(); b.style.setProperty("--mx", `${e.clientX - r.left}px`); b.style.setProperty("--my", `${e.clientY - r.top}px`); }, { passive: true });
  if (!lens) return () => {}; defs = document.createElementNS(NS, "svg") as SVGSVGElement; defs.setAttribute("aria-hidden", "true"); defs.style.cssText = "position:absolute;width:0;height:0"; document.body.append(defs); document.documentElement.classList.add("lens"); const ro = new ResizeObserver((l) => l.forEach((x) => fit(x.target as HTMLElement))); all.forEach((e) => ro.observe(e)); return () => all.forEach(fit);
}
