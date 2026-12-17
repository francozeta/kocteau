import handler from "vinext/server/fetch-handler";
import { enforceEdgeReadPolicy, type EdgeReadLimiters } from "../lib/publication/edge-read-policy";
import { runWithWorkerRequest } from "../lib/runtime/request-scope";
import { applyEdgeResponsePolicy } from "../lib/publication/edge-response";

type RuntimeEnv = NonNullable<Parameters<typeof handler.fetch>[1]> & EdgeReadLimiters;

const worker = {
  async fetch(request: Request, env: RuntimeEnv, ctx: Parameters<typeof handler.fetch>[2]) {
    return runWithWorkerRequest(async () => {
      const denied = await enforceEdgeReadPolicy(request, env);
      const response = denied ?? await handler.fetch(request, env, ctx);
      return applyEdgeResponsePolicy(request, response);
    });
  },
};

export default worker;
