// Red inestable: cada archivo se vuelve a pedir antes de darlo por perdido, para que un corte suelto no rompa la página.
import * as THREE from "three";
const WAIT = [400, 1200, 3000, 6000], nap = (ms: number) => new Promise((ok) => setTimeout(ok, ms));
export async function retry<T>(job: () => Promise<T>): Promise<T> { for (let i = 0; ; i++) try { return await job(); } catch (e) { if (i >= WAIT.length) throw e; await nap(WAIT[i]); } }
const real = window.fetch.bind(window);
/** descarga con aviso de avance; si se queda sin datos 15 s, se corta y se vuelve a pedir */
export const grab = (url: string, on: (p: number) => void) => retry(async () => {
  const stop = new AbortController(); let dog = setTimeout(() => stop.abort(), 15000); const alive = () => { clearTimeout(dog); dog = setTimeout(() => stop.abort(), 15000); };
  try {
    const r = await real(url, { signal: stop.signal }); if (!r.ok || !r.body) throw new Error(url + " " + r.status);
    const size = Number(r.headers.get("content-length")) || 0, rd = r.body.getReader(), parts: Uint8Array<ArrayBuffer>[] = []; let got = 0;
    for (;;) { const { done, value } = await rd.read(); if (done) break; alive(); parts.push(value); got += value.length; if (size) on(Math.min(1, got / size)); }
    on(1); return await new Blob(parts).arrayBuffer();
  } finally { clearTimeout(dog); }
});
// los cargadores de three y el sonido pasan por aquí
window.fetch = (q, o) => { const u = q instanceof Request ? q.url : String(q); return /model-3\/.*\.(glb|mp3|wasm|js)$/.test(u) ? grab(u, () => 0).then((b) => new Response(b, { headers: { "content-type": u.endsWith(".js") ? "text/javascript" : u.endsWith(".wasm") ? "application/wasm" : "application/octet-stream" } })) : real(q, o); };
const L = THREE.ImageLoader.prototype, image = L.load;
L.load = function (this: THREE.ImageLoader, url: string, ok?: (d: HTMLImageElement) => void, prog?: (e: ProgressEvent) => void, bad?: (e: unknown) => void, n = 0): HTMLImageElement { const seen = (d: HTMLImageElement) => { const go = () => ok?.(d); if (d?.decode) d.decode().then(go, go); else go(); }; return image.call(this, url, seen, prog, (e: unknown) => { if (n >= WAIT.length) bad?.(e); else setTimeout(() => (L.load as (...a: unknown[]) => unknown).call(this, url, ok, prog, bad, n + 1), WAIT[n]); }); } as typeof L.load;
