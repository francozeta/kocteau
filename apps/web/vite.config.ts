import { defineConfig, type Plugin } from "vite";
import { version } from "./package.json";
import { reviewDemoAssets } from "./scripts/review-demo";
import vinext from "vinext";
import { kvDataAdapter } from "@vinext/cloudflare/cache/kv-data-adapter";
import { cloudflare } from "@cloudflare/vite-plugin";
import { createHash } from "node:crypto";
import { patchCssModules } from "vite-css-modules";
import path from "node:path";
import { gzipSync } from "node:zlib";

function reportClientChunks(): Plugin {
  return {
    name: "kocteau-client-bundle-report",
    apply: "build",
    generateBundle(_options, bundle) {
      if (this.environment.name !== "client") return;
      const chunks = Object.values(bundle).flatMap(chunk => {
        if (chunk.type !== "chunk") return [];
        const groups = new Map<string, number>();
        for (const [id, mod] of Object.entries(chunk.modules)) {
          const name = id.split("/node_modules/").at(-1) ?? id;
          const pkg = id.includes("/node_modules/") ? name.split("/").slice(0, name.startsWith("@") ? 2 : 1).join("/") : "app";
          groups.set(pkg, (groups.get(pkg) ?? 0) + mod.renderedLength);
        }
        return [{ file: chunk.fileName, gzip: gzipSync(chunk.code).length, modules: [...groups].sort((a,b)=>b[1]-a[1]).slice(0,5) }];
      }).sort((a,b)=>b.gzip-a.gzip);
      console.log("[KOCTEAU_CLIENT_CHUNKS] " + JSON.stringify(chunks.slice(0,25)));
    },
  };
}

export default defineConfig({
  define: {
    __DOCUMENT_VERSION__: JSON.stringify(crypto.randomUUID()),
    __KOCTEAU_BUILD_COMMIT__: JSON.stringify(process.env.WORKERS_CI_COMMIT_SHA ?? null),
  },
  plugins: [
    {
      name: "kocteau-public-assets",
      apply: "build",
      generateBundle() {
        if (this.environment.name !== "client") return;
        const sha = process.env.WORKERS_CI_COMMIT_SHA;
        if (sha && /^[a-f0-9]{40}$/i.test(sha)) {
          this.emitFile({
            type: "asset",
            fileName: "version.txt",
            source: `${version}+git.${sha.slice(0, 12)}\n`,
          });
        }
        for (const asset of reviewDemoAssets(process.env.NEXT_PUBLIC_SITE_URL)) {
          this.emitFile({ type: "asset", ...asset });
        }
      },
    },
    reportClientChunks(),
    patchCssModules({ exportMode: "default" }),
    // vinext auto-injects @mdx-js/rollup with plugins from next.config
    vinext({ cache: { data: kvDataAdapter() } }),
    cloudflare({
      viteEnvironment: {
        name: "rsc",
        childEnvironments: ["ssr"],
      },
    }),
  ],
  css: {
    modules: {
      generateScopedName(name: string, filename: string) {
        const relativePath = path.relative(import.meta.dirname, filename.replace(/\?.*$/, "")).replaceAll("\\", "/");
        return `_${name}_${createHash("sha256").update(relativePath).digest("hex").slice(0, 7)}`;
      },
    },
  },
});
