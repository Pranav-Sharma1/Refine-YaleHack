import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

/**
 * Website build — root is apps/web, output is dist/web.
 * Run with: npm run dev:web  (localhost:5174)
 *           npm run build:web
 */
export default defineConfig({
  root: resolve(__dirname, "apps/web"),
  plugins: [react()],
  publicDir: resolve(__dirname, "apps/web/public"),
  base: "/",
  resolve: {
    alias: {
      "@shared": resolve(__dirname, "packages/shared/src"),
    },
  },
  server: {
    port: 5174,
    strictPort: true,
    fs: {
      allow: [resolve(__dirname)],
    },
  },
  build: {
    outDir: resolve(__dirname, "dist/web"),
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(__dirname, "apps/web/index.html"),
    },
  },
});
