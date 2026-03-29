import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { crx } from "@crxjs/vite-plugin";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import manifest from "./apps/extension/manifest.json";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

/**
 * Browser extension build — root is apps/extension, output is dist/extension.
 * Run with: npm run dev:ext  (loads unpacked from dist/extension/)
 *           npm run build:ext
 */
export default defineConfig({
  root: resolve(__dirname, "apps/extension"),
  plugins: [react(), crx({ manifest })],
  resolve: {
    alias: {
      "@shared": resolve(__dirname, "packages/shared/src"),
    },
  },
  server: {
    port: 5173,
    strictPort: true,
    hmr: false,
  },
  build: {
    emptyOutDir: true,
    outDir: resolve(__dirname, "dist/extension"),
  },
});
