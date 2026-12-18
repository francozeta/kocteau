import handler from "vinext/server/fetch-handler";
import { enforceEdgeReadPolicy, type EdgeReadLimiters } from "../lib/publication/edge-read-policy";
import { runWithWorkerRequest } from "../lib/runtime/request-scope";
import { applyEdgeResponsePolicy } from "../lib/publication/edge-response";

import { measureCatalogRequest } from "../lib/runtime/catalog-measurement";

type RuntimeEnv = NonNullable<Parameters<typeof handler.fetch>[1]> & EdgeReadLimiters & { KOCTEAU_CATALOG_MEASUREMENT?: string };

const worker = {
  async fetch(request: Request, env: RuntimeEnv, ctx: Parameters<typeof handler.fetch>[2]) {
    return runWithWorkerRequest(() => {
      const run = async () => {
        const denied = await enforceEdgeReadPolicy(request, env);
        const response = denied ?? await handler.fetch(request, env, ctx);
        return applyEdgeResponsePolicy(request, response);
      };
      return env.KOCTEAU_CATALOG_MEASUREMENT === "1" ? measureCatalogRequest(request, run) : run();
    });
  },
};

export default worker;
