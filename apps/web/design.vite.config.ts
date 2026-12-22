import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

const web = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig({
  root: `${web}design`,
  base: "./",
  publicDir: false,
  plugins: [react()],
  resolve: { alias: { "@": web } },
  css: { postcss: web },
  build: { outDir: `${web}design-dist`, emptyOutDir: true },
});
