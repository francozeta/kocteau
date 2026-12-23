import { compile } from "@mdx-js/mdx";
import remarkGfm from "remark-gfm";
import { readFile, access } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repositoryRoot = fileURLToPath(new URL("../../../", import.meta.url));
const sources = JSON.parse(await readFile(path.join(repositoryRoot, "docs/meta.json"), "utf8"));

function textContent(node) {
  return node.value ?? node.children?.map(textContent).join("") ?? "";
}

function headingSlug(value) {
  return value.toLowerCase().replace(/[^\p{L}\p{N}_\s-]/gu, "").replace(/\s/g, "-");
}

function visit(node, callback) {
  callback(node);
  node.children?.forEach((child) => visit(child, callback));
}

const registered = new Map();
const links = [];
for (const source of sources) {
  const filename = path.resolve(repositoryRoot, source);
  if (path.isAbsolute(source) || source.includes("\\") ||
      !filename.startsWith(repositoryRoot) || !source.endsWith(".md") ||
      /(^|\/)(\.plan|\.codex-private|\.env[^/]*|node_modules)(\/|$)/.test(source) ||
      registered.has(filename)) {
    throw new Error(`Invalid or duplicate documentation source: ${source}`);
  }
  const ids = new Set();
  registered.set(filename, ids);
  function inspectDocument() {
    return (tree) => visit(tree, (node) => {
      if (node.type === "heading") {
        const base = headingSlug(textContent(node));
        let id = base;
        let suffix = 1;
        while (ids.has(id)) id = `${base}-${suffix++}`;
        ids.add(id);
      }
      if ((node.type === "link" || node.type === "definition" || node.type === "image") &&
          node.url && !/^(?:[a-z][a-z\d+.-]*:|\/)/i.test(node.url)) {
        const [relative, hash] = node.url.split("#");
        const target = relative ? path.resolve(path.dirname(filename), decodeURIComponent(relative)) : filename;
        if (!target.startsWith(repositoryRoot)) throw new Error(`Link escapes repository: ${source}: ${node.url}`);
        links.push({ source, target, hash });
      }
    });
  }
  // Parse and validate only. Never publish repository Markdown or generated modules.
  await compile({ value: await readFile(filename, "utf8"), path: filename }, {
    format: "md",
    remarkPlugins: [remarkGfm, inspectDocument],
  });
}

for (const { source, target, hash } of links) {
  try { await access(target); }
  catch { throw new Error(`Broken documentation link in ${source}: ${path.relative(repositoryRoot, target)}`); }
  if (hash && registered.has(target) && !registered.get(target).has(decodeURIComponent(hash))) {
    throw new Error(`Missing heading in ${path.relative(repositoryRoot, target)}: #${hash} (from ${source})`);
  }
}
console.log(`Repository documentation: ${registered.size} sources, ${links.length} links checked (no generated output).`);
