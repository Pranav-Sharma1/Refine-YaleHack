import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = fileURLToPath(new URL(".", import.meta.url));

/**
 * Public marketing site only — output is `site-dist/` with `index.html` at root.
 * Local preview: `npm run dev:site` → http://localhost:5174/ (not `npm run dev`, which is the extension on :5173).
 */
export default defineConfig({
  root: resolve(__dirname, "website"),
  plugins: [react()],
  /** Copies `public/CNAME` → `site-dist/CNAME` for GitHub Pages custom domain. */
  publicDir: resolve(__dirname, "website/public"),
  base: "/",
  server: {
    port: 5174,
    strictPort: true,
    fs: {
      allow: [resolve(__dirname)],
    },
  },
  build: {
    outDir: resolve(__dirname, "site-dist"),
    emptyOutDir: true,
    rollupOptions: {
      input: resolve(__dirname, "website/index.html"),
    },
  },
});
