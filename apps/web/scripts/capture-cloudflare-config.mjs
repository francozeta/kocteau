// One-off compatibility capture. Run only in fixture CI, never with secrets.
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { gzipSync } from "node:zlib";
import { resolve } from "node:path";

const root = process.cwd();
const web = resolve(root, "apps/web");
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== "https://example.supabase.co") {
  throw new Error("Capture requires the fixture Supabase URL");
}
const packagePath = resolve(web, "package.json");
const before = JSON.parse(execFileSync("git", ["show", "HEAD:apps/web/package.json"], {encoding:"utf8", cwd:root}));
const after = JSON.parse(readFileSync(packagePath, "utf8"));
for (const section of ["dependencies", "devDependencies"]) {
  for (const [name, range] of Object.entries(after[section] ?? {})) {
    if (before[section]?.[name] !== range) {
      const installed = JSON.parse(readFileSync(resolve(web, "node_modules", name, "package.json"), "utf8"));
      after[section][name] = installed.version;
    }
  }
}
writeFileSync(packagePath, JSON.stringify(after, null, 2) + "\n");
execFileSync("pnpm", ["install", "--lockfile-only"], {cwd:root, stdio:"inherit"});
const allowlist = [
  "apps/web/package.json", "apps/web/vite.config.ts", "apps/web/cloudflare.config.ts",
  "apps/web/.gitignore", "apps/web/tsconfig.json", ".gitignore",
  "pnpm-lock.yaml", "pnpm-workspace.yaml"
];
const files = allowlist.filter(name => existsSync(resolve(root, name))).map(name => {
  const content = readFileSync(resolve(root, name), "utf8");
  return {name, content, sha256:createHash("sha256").update(content).digest("hex")};
});
for (const name of ["apps/web/package.json","apps/web/vite.config.ts","apps/web/cloudflare.config.ts","pnpm-lock.yaml"]) {
  if (!files.some(f=>f.name===name)) throw new Error("Missing generated file " + name);
}
const payload = gzipSync(JSON.stringify(files)).toString("base64");
const chunks = payload.match(/.{1,1800}/g);
console.log("KOCTEAU_CAPTURE_META " + JSON.stringify({parts:chunks.length,bytes:payload.length,files:files.map(({name,sha256})=>({name,sha256}))}));
chunks.forEach((chunk,index)=>console.log("KOCTEAU_CAPTURE_PART " + index + " " + chunk));
console.log("KOCTEAU_CAPTURE_COMPLETE");
