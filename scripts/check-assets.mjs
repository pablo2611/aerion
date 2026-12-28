// comprueba que los modelos, imágenes y sonidos de la web están completos antes de publicar
import fs from "node:fs"; import path from "node:path";
const root = "public/model-3", bad = []; let n = 0;
const magic = { ".glb": (b) => b.toString("latin1", 0, 4) === "glTF" && b.readUInt32LE(8) === b.length, ".webp": (b) => b.toString("latin1", 8, 12) === "WEBP", ".mp3": (b) => b.toString("latin1", 0, 3) === "ID3" || (b[0] === 0xff && (b[1] & 0xe0) === 0xe0), ".wasm": (b) => b.toString("latin1", 1, 4) === "asm" };
for (const f of fs.readdirSync(root, { recursive: true })) { const t = magic[path.extname(f)]; if (!t) continue; n++; if (!t(fs.readFileSync(path.join(root, f)))) bad.push(f); }
for (const [, f] of fs.readFileSync("index.html", "utf8").matchAll(/src="\/?(model-3\/[^"]+)"/g)) { n++; if (!fs.existsSync(path.join("public", f))) bad.push(f); }
if (bad.length || n < 100) { console.error("FALTAN O ESTÁN DAÑADOS:", bad, n); process.exit(1); } console.log(`PASS: ${n} archivos correctos`);
