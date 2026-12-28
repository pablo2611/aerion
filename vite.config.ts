import { defineConfig } from "vite";

// rutas relativas: la web funciona igual en cualquier dirección o carpeta
export default defineConfig({
  base: "./",
  build: { rollupOptions: { output: { manualChunks: { three: ["three"] } } } },
});
