import { readFile, mkdir, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { pages } from "./design/routes.ts";

const web = fileURLToPath(new URL(".", import.meta.url));
const outDir = `${web}design-dist`;

export default defineConfig({
  root: `${web}design`,
  base: "/",
  publicDir: false,
  plugins: [
    react(),
    {
      name: "design-catalog-pages",
      apply: "build",
      async closeBundle() {
        const html = await readFile(`${outDir}/index.html`, "utf8");
        await Promise.all(pages.filter(([id]) => id).map(async ([id, title]) => {
          const directory = `${outDir}/${id}`;
          await mkdir(directory, { recursive: true });
          await writeFile(`${directory}/index.html`, html.replace(
            "<title>Kocteau Design System</title>",
            `<title>${title} · Kocteau Design System</title>`,
          ));
        }));
      },
    },
  ],
  resolve: { alias: { "@": web } },
  css: { postcss: web },
  build: { outDir, emptyOutDir: true },
});
