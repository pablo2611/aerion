import { DRACOLoader } from "three/examples/jsm/loaders/DRACOLoader.js";
let one: DRACOLoader | undefined;
/** Un solo descompresor para toda la página; si el sitio que la aloja no deja usar WebAssembly, tira de la versión en JavaScript. */
export function draco(): DRACOLoader {
  if (one) return one; one = new DRACOLoader().setDecoderPath(import.meta.env.BASE_URL + "model-3/draco/"); one.setWorkerLimit(Math.max(1, Math.min(4, (navigator.hardwareConcurrency || 4) - 1)));
  try { new WebAssembly.Module(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0])); } catch { one.setDecoderConfig({ type: "js" }); } return one;
}
