import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { before, test } from "node:test";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

type Profile = { username: string | null; onboarded: boolean | null; taste_onboarded?: boolean | null };
type Response = { data: Profile | null; error: unknown };
let getPostAuthRedirect: typeof import("./post-auth-redirect").getPostAuthRedirect;
before(async () => {
  const hook = registerHooks({
    resolve(specifier, context, nextResolve) {
      if (specifier === "server-only") return { url: "data:text/javascript,export%20{}", shortCircuit: true };
      return nextResolve(specifier, context);
    },
  });
  try {
    ({ getPostAuthRedirect } = await import("./post-auth-redirect"));
  } finally {
    hook.deregister();
  }
});
function fixture(responses: Response[]) {
  const calls: string[] = [];
  const client = {
    from(table: string) {
      assert.equal(table, "profiles");
      return {
        select(selection: string) {
          calls.push(selection);
          return { eq(column: string, value: string) {
            assert.equal(column, "id");
            assert.equal(value, "listener");
            return { maybeSingle: async () => responses.shift() };
          } };
        },
      };
    },
  } as unknown as SupabaseClient<Database>;
  return { client, calls };
}
test("a completed profile returns to the intended draft regardless of taste setup", async () => {
  for (const taste_onboarded of [false, true, null]) {
    const { client, calls } = fixture([{ data: { username: "listener", onboarded: true, taste_onboarded }, error: null }]);
    const next = "/feed?compose=1&draft=review";
    assert.equal(await getPostAuthRedirect(client, "listener", { next }), next);
    assert.equal(calls.length, 1);
  }
});
test("no taste selection is required on the default home path; external returns are rejected", async () => {
  for (const next of [null, "//outside.example", "/\\outside.example"]) {
    const { client } = fixture([{ data: { username: "listener", onboarded: true, taste_onboarded: false }, error: null }]);
    assert.equal(await getPostAuthRedirect(client, "listener", { next }), "/");
  }
});
test("incomplete or absent profiles still require identity setup", async () => {
  for (const data of [null, { username: null, onboarded: false, taste_onboarded: false }, { username: "listener", onboarded: false, taste_onboarded: true }]) {
    const { client } = fixture([{ data, error: null }]);
    assert.equal(await getPostAuthRedirect(client, "listener", { next: "/search" }), "/onboarding?next=%2Fsearch");
  }
});
test("legacy schema fallback still routes a completed profile without taste setup", async () => {
  const { client, calls } = fixture([
    { data: null, error: { code: "42703" } },
    { data: { username: "listener", onboarded: true }, error: null },
  ]);
  assert.equal(await getPostAuthRedirect(client, "listener", { next: "/search" }), "/search");
  assert.equal(calls.length, 2);
  assert.doesNotMatch(calls[1], /taste_onboarded/);
});
