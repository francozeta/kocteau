import { documentation } from "../lib/docs";
import { helpDocuments } from "../lib/help";
import { documentTypes, serveDocument } from "../lib/publication/document-cache";
import handler from "vinext/server/fetch-handler";
import { enforceEdgeReadPolicy, type EdgeReadLimiters } from "../lib/publication/edge-read-policy";
import { runWithWorkerRequest } from "../lib/runtime/request-scope";
import { applyEdgeResponsePolicy } from "../lib/publication/edge-response";

import { measureCatalogRequest } from "../lib/runtime/catalog-measurement";

type RuntimeEnv = NonNullable<Parameters<typeof handler.fetch>[1]> & EdgeReadLimiters & { KOCTEAU_CATALOG_MEASUREMENT?: string };

declare const __DOCUMENT_VERSION__: string;
const types = documentTypes(documentation, helpDocuments);

const worker = {
  async fetch(request: Request, env: RuntimeEnv, ctx: Parameters<typeof handler.fetch>[2]) {
    return runWithWorkerRequest(() => {
      const run = async () => {
        const denied = await enforceEdgeReadPolicy(request, env);
        if (denied) return applyEdgeResponsePolicy(request, denied);
        const cache = (globalThis.caches as (CacheStorage & { default?: Cache }) | undefined)?.default;
        return serveDocument(request, async input =>
          applyEdgeResponsePolicy(request, await handler.fetch(input, env, ctx)),
          types, __DOCUMENT_VERSION__, cache, ctx);
      };
      return env.KOCTEAU_CATALOG_MEASUREMENT === "1" ? measureCatalogRequest(request, run) : run();
    });
  },
};

export default worker;
