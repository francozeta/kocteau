import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { discoveryHistoryData, discoverySearchPath, getDiscoveryEntityPath, matchDiscoverySessionToPath } from "./navigation.ts";
import type { CanvasSession } from "./canvas.ts";
import { discoveryCanvasScope, parseCanvasSnapshot } from "./memory.ts";
import { getDiscoverySeedPath } from "./seed.ts";

describe("discovery entity navigation", () => {
  it("gives each focused entity a stable discovery route", () => {
    assert.equal(
      getDiscoverySeedPath({
        provider_id: "6641748",
        title: "Love Is",
        type: "track",
      }),
      "/search/track/love-is/6641748",
    );

    assert.equal(
      getDiscoverySeedPath({
        provider_id: "98765",
        title: "Heaven or Las Vegas",
        type: "album",
      }),
      "/search/album/heaven-or-las-vegas/98765",
    );

    assert.equal(
      getDiscoverySeedPath({
        provider_id: "302127",
        title: "Cocteau Twins",
        type: "artist",
      }),
      "/search/artist/cocteau-twins/302127",
    );
  });

  it("restores the canvas frame that belongs to the visible route", () => {
    const session: CanvasSession = {
      cursor: 1,
      frames: [
        { id: "root", focus: null, nodes: [], depth: 0, resolved: true },
        {
          id: "song",
          focus: {
            id: "6641748",
            entityId: null,
            provider_id: "6641748",
            type: "track",
            title: "Love Is",
            artist_name: "Gino Soccio",
            artist_provider_id: null,
            cover_url: null,
          },
          nodes: [],
          depth: 1,
          resolved: true,
        },
      ],
    };

    assert.equal(matchDiscoverySessionToPath(session, "/search")?.cursor, 0);
    assert.equal(
      matchDiscoverySessionToPath(session, "/search/track/love-is/6641748")?.cursor,
      1,
    );
    assert.equal(matchDiscoverySessionToPath(session, "/search/artist/other/1"), null);
    assert.equal(matchDiscoverySessionToPath(session, "/search/track/old-title/6641748")?.cursor, 1);
    assert.equal(matchDiscoverySessionToPath(session, "/search/album/love-is/6641748"), null);

    const snapshot = {
      savedAt: 1_800_000_000_000,
      scope: discoveryCanvasScope(null),
      session,
    };
    const reloaded = parseCanvasSnapshot(
      snapshot,
      snapshot.savedAt,
      discoveryCanvasScope(null),
    );
    assert.equal(
      matchDiscoverySessionToPath(reloaded, "/search/track/love-is/6641748")
        ?.cursor,
      1,
    );
    assert.equal(matchDiscoverySessionToPath(reloaded, "/search")?.cursor, 0);
  });

  it("passes only app-owned history fields, leaving framework snapshot ownership to the router", () => {
    const discovery = { historyDepth: 1 };
    const discoverySearch = { search: { query: "", scope: "track" } };
    assert.deepEqual(discoveryHistoryData({
      discovery, discoverySearch, __NA: true, __PRIVATE_NEXTJS_INTERNALS_TREE: ["search"],
      __vinext_history: { private: true },
    }), { discovery, discoverySearch });
    assert.deepEqual(discoveryHistoryData(null), {});
  });

  it("only handles supported discovery paths, never reloads other app routes", () => {
    assert.equal(discoverySearchPath("/search"), true);
    assert.equal(discoverySearchPath("/search/track/a-song/1234"), true);
    assert.equal(discoverySearchPath("/reviews"), false);
    assert.equal(discoverySearchPath("/search/invalid/a-song/1234"), false);
    assert.equal(discoverySearchPath("/search/track/a-song/not-a-provider-id"), false);
  });

  it("opens database-backed results on their canonical Kocteau route", () => {
    assert.equal(
      getDiscoveryEntityPath({
        entityId: "e9cfe82b-5a2b-4324-9e85-a861fdbbddf4",
        providerId: "717273972",
        type: "track",
        title: "White Ferrari",
        artistName: "Frank Ocean",
      }),
      "/tracks/white-ferrari-frank-ocean-e9cfe82b5a2b",
    );

    assert.equal(
      getDiscoveryEntityPath({
        entityId: "a83f59be-c955-4ec1-91d6-a2eea0ff2ed1",
        providerId: "302127",
        type: "artist",
        title: "Cocteau Twins",
        artistName: null,
      }),
      "/artists/cocteau-twins-a83f59bec955",
    );
  });

  it("keeps unresolved catalog results on their canonical provider route", () => {
    assert.equal(
      getDiscoveryEntityPath({
        entityId: null,
        providerId: "717273972",
        type: "track",
        title: "White Ferrari",
        artistName: "Frank Ocean",
      }),
      "/track/deezer/717273972",
    );

    assert.equal(
      getDiscoveryEntityPath({
        entityId: null,
        providerId: "302127",
        type: "artist",
        title: "Cocteau Twins",
        artistName: null,
      }),
      "/artist/deezer/302127",
    );
  });
});
