import path from "path";
import { fileURLToPath } from "url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// https://vite.dev/config/
export default defineConfig({
  base: process.env.GITHUB_ACTIONS ? "/aerion/" : "/",
  plugins: [react(), tailwindcss()],
  // Three.js travels only in the lazy Scene chunk; a manual chunk would pull React into it.
  build: { target: ["es2021", "chrome111", "edge111", "firefox113", "safari16.4"], chunkSizeWarningLimit: 1600 },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "src"),
    },
  },
});
