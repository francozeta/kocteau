import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { chromium, webkit } = require(
  process.env.KOCTEAU_PLAYWRIGHT_MODULE || "playwright",
);
const target = new URL(
  process.env.GALLERY_URL || "http://localhost:3000/search",
);
assert.ok(
  ["localhost", "127.0.0.1"].includes(target.hostname),
  "This check supplies isolated recommendation fixtures",
);
const browserName = process.env.GALLERY_BROWSER || "chromium";
assert.ok(["chromium", "webkit"].includes(browserName), "Unsupported GALLERY_BROWSER");
const browser = await (browserName === "webkit" ? webkit : chromium).launch({
  headless: process.env.GALLERY_HEADED !== "1",
  ...(browserName === "chromium" && process.env.GALLERY_CHROMIUM_EXECUTABLE
    ? { executablePath: process.env.GALLERY_CHROMIUM_EXECUTABLE }
    : {}),
});
try {
  for (const viewport of [
    { width: 1440, height: 950 },
    { width: 390, height: 844 },
  ]) {
    const context = await browser.newContext({
      viewport,
      isMobile: viewport.width < 768,
      hasTouch: viewport.width < 768,
      locale: "en-US",
      reducedMotion: "reduce",
    });
    await context.route("**/*", (route) => {
      const url = new URL(route.request().url());
      if (url.origin === "https://cdn-images.dzcdn.net" && /^\/__kocteau_fixture__\/cover-\d+\.png$/.test(url.pathname)) {
        // Keep realistic HTTPS cover identities while serving all bytes locally.
        return route.fulfill({
          contentType: "image/png",
          body: Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a9WQAAAAASUVORK5CYII=", "base64"),
        });
      }
      return ["127.0.0.1", "localhost"].includes(url.hostname) ? route.continue() : route.abort();
    });
    const page = await context.newPage();
    const errors = [];
    const consoleErrors = [];
    page.on("console", (message) => {
      if (message.type() === "error") consoleErrors.push(message.text().slice(0, 500));
    });
    const mapResponses = [];
    page.on("response", (response) => {
      if (response.url().includes("/api/discovery/map?")) mapResponses.push({ url: response.url(), status: response.status() });
    });
    page.on("requestfailed", (request) => {
      if (request.url().includes("/api/discovery/map?")) mapResponses.push({ url: request.url(), failure: request.failure() });
    });
    const documents = [];
    const routeReads = [];
    page.on("request", (request) => {
      if (request.resourceType() === "document") documents.push(request.url());
      if (new URL(request.url()).searchParams.has("_rsc")) routeReads.push(request.url());
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      // Observe real hit targets without synthesizing or intercepting clicks.
      // WebKit limits History API writes to 100 per 30 seconds. Count the
      // native calls before the router wraps them, including its own writes.
      // Enforce the same ceiling on builds whose local policy differs.
      window.historyBudget = { writes: 0, maxWindow: 0, rejected: 0 };
      const recentWrites = [];
      for (const method of ["pushState", "replaceState"]) {
        const write = history[method].bind(history);
        history[method] = (...args) => {
          const now = performance.now();
          while (recentWrites.length && recentWrites[0] <= now - 30000) recentWrites.shift();
          if (recentWrites.length >= 100) {
            window.historyBudget.rejected++;
            throw new DOMException("Isolated History API write budget exceeded", "SecurityError");
          }
          recentWrites.push(now);
          window.historyBudget.writes++;
          window.historyBudget.maxWindow = Math.max(window.historyBudget.maxWindow, recentWrites.length);
          return write(...args);
        };
      }
      window.galleryInputTrace = [];
      for (const type of ["pointerdown", "pointerup", "pointercancel", "lostpointercapture", "click"]) {
        document.addEventListener(type, (event) => {
          const gallery = event.target instanceof Element && event.target.closest("[data-discovery-gallery]");
          if (!gallery) return;
          const session = history.state?.discovery?.session;
          const frame = session?.frames[session.cursor];
          const button = event.target.closest("button");
          window.galleryInputTrace.push({
            type, label: button?.getAttribute("aria-label") ?? null,
            x: event.clientX, y: event.clientY, detail: event.detail,
            frame: frame?.id, seed: frame?.focus?.provider_id, resolved: frame?.resolved,
          });
          if (window.galleryInputTrace.length > 60) window.galleryInputTrace.shift();
        }, true);
      }
      window.headerMaximum = {
        identity: 0,
        input: 0,
        mobile: 0,
        actions: 0,
        canvases: 0,
      };
      const sample = () => {
        for (const [key, selector] of Object.entries({
          identity: "[data-kocteau-search-desktop-identity-slot] > nav",
          input: "[data-kocteau-search-header-slot] input",
          mobile: "[data-kocteau-search-mobile-header-slot] > nav",
          actions: "[data-kocteau-search-desktop-actions-slot] > div",
          canvases: "[data-discovery-gallery]",
        }))
          window.headerMaximum[key] = Math.max(
            window.headerMaximum[key],
            document.querySelectorAll(selector).length,
          );
      };
      document.addEventListener("DOMContentLoaded", () => {
        new MutationObserver(sample).observe(document.body, {
          childList: true,
          subtree: true,
        });
        sample();
      });
    });
    let initialSeeds = [];
    let mode = "artwork";
    const requests = [];
    await page.route("**/api/discovery/map?**", async (route) => {
      const params = new URL(route.request().url()).searchParams;
      requests.push({
        seed: params.get("providerId"),
        lane: params.get("lane"),
        variation: params.get("variation"),
      });
      if (mode === "failure" || (mode === "failed-deep" && params.get("lane") === "deep"))
        return route.fulfill({
          status: 503,
          json: { error: "Fixture provider unavailable" },
        });
      const base = Number(params.get("providerId")) % 100_000;
      const covers = initialSeeds.filter(
        (seed) => seed.provider_id !== params.get("providerId"),
      );
      const partial = mode === "partial-fast" && params.get("lane") === "fast";
      const recommendations = Array.from({ length: mode === "empty" ? 0 : partial ? 2 : 8 }, (_, index) => ({
        id: `deezer-discovery:${2_000_000_000 + base * 10 + index}`,
        provider: "deezer",
        provider_id: String(2_000_000_000 + base * 10 + index),
        type: "track",
        title: index === 7
          ? `Seed ${params.get("providerId")} neighbor ${index} — a deliberately long fixture title that must remain on a single line under its cover`
          : `Seed ${params.get("providerId")} neighbor ${index}`,
        artist_name: index === 7
          ? "Related artist with a deliberately long name that must remain on a single line"
          : `Related artist ${index}`,
        cover_url: mode === "artwork" && index === 7
          ? null
          : mode === "artwork" && (index === 5 || index === 6)
            ? initialSeeds.find((seed) => seed.provider_id === params.get("providerId"))?.cover_url
            : covers[index]?.cover_url,
        deezer_url: null,
        href: "/search",
        reason: "Isolated seed-specific fixture",
        source: "deezer-related",
        sourceLabel: "Nearby",
        score: mode === "artwork" && index === 7 ? 10_000 : 50 + index,
      }));
      await new Promise((resolve) =>
        setTimeout(resolve, params.get("lane") === "fast" ? 80 : 250),
      );
      await route.fulfill({
        json: {
          partial,
          groups: [
            {
              id: "nearby",
              label: "Nearby",
              shortLabel: "Nearby",
              description: "Fixture",
              recommendations,
            },
          ],
        },
      });
    });
    let railResponseAt = null;
    let railRequests = 0;
    page.on("request", (request) => {
      if (request.url().includes("/api/starter/rail?surface=search&context=search-orbit&limit=32")) railRequests++;
    });
    page.on("response", (response) => {
      if (response.url().includes("/api/starter/rail?surface=search&context=search-orbit&limit=32")) railResponseAt = Date.now();
    });
    if (process.env.GALLERY_EXPECT_LAZY === "1" && viewport.width >= 768) {
      await page.route("**/api/search?**", route => route.fulfill({json:[{
        provider: "deezer", provider_id: "99009", type: "track",
        title: "Fixture early typing", artist_name: "Fixture early artist",
        cover_url: null, deezer_url: null, source: "local",
      }]}));
      // Keep the real Worker rail response in flight until the browser has
      // typed and entered the focused canvas. Wall-clock racing a 2300ms
      // fixture against the production 2500ms server budget is nondeterministic.
      let releaseRail;
      const holdRail = new Promise((resolve) => { releaseRail = resolve; });
      let railStatus;
      await page.route("**/api/starter/rail?surface=search&context=search-orbit&limit=32", async (route) => {
        const response = await route.fetch();
        railStatus = response.status();
        const body = await response.json();
        if (response.ok() && body.tracks?.length >= 8) {
          await holdRail;
        }
        await route.fulfill({ response, json: body });
      });
      const start = Date.now();
      await page.goto(target.href, { waitUntil: "commit" });
      const input = page.locator("[data-global-search-input]:visible");
      await input.waitFor();
      await page.waitForFunction(()=>window.history.state?.discoverySearch?.account);
      await page.waitForFunction(() => window.history.state?.discovery?.session?.frames[0]?.nodes.length === 0);
      await input.fill("Fixture early typing");
      await page.waitForFunction(()=>window.history.state?.discoverySearch?.search.query==="Fixture early typing");
      console.log(JSON.stringify({actualCanvasControlledTypingMs:Date.now()-start,railAlreadyReturned:railResponseAt!==null}));
      assert.equal(railResponseAt,null,"Cold origin gallery must not block controlled typing");
      await page.getByRole("button", { name: /Fixture early typing.*Fixture early artist/ }).first().waitFor();
      mode = "empty";
      const routeReadsBeforeLate = routeReads.length;
      const documentsBeforeLate = documents.length;
      await input.press("Enter");
      await page.waitForFunction(() => {
        const session = window.history.state?.discovery?.session;
        return session?.frames[session.cursor]?.focus?.provider_id === "99009";
      });
      assert.equal(railResponseAt, null, "Search may enter a real focused canvas before the gallery resolves");
      releaseRail();
      try {
        await page.waitForFunction(() => {
          const session = window.history.state?.discovery?.session;
          return session?.frames[0]?.nodes.length >= 8 &&
            session?.frames[session.cursor]?.focus?.provider_id === "99009";
        });
      } catch (error) {
        console.error("Late gallery failure", { railStatus, railRequests, errors });
        throw error;
      }
      assert.equal(routeReads.length, routeReadsBeforeLate, "Late gallery does not request another RSC");
      assert.equal(documents.length, documentsBeforeLate, "Late gallery does not reload document");
      await page.goBack();
      await page.waitForFunction(() => {
        const session = window.history.state?.discovery?.session;
        return !session?.frames[session.cursor]?.focus && session?.frames[0]?.nodes.length >= 8;
      });
      await input.fill("");
      await page.waitForFunction(()=>window.history.state?.discoverySearch?.search.query==="");
      requests.length = 0;
      mode = "artwork";
    } else await page.goto(target.href, { waitUntil: "networkidle" });
    await page.waitForFunction(
      () =>
        window.history.state?.discovery?.session?.frames[0]?.nodes.length >= 8,
    );
    initialSeeds = await page.evaluate(() =>
      window.history.state.discovery.session.frames[0].nodes.map(
        (node) => node.seed,
      ),
    );
    const initialIds = initialSeeds.map((seed) => seed.provider_id);
    if (process.env.GALLERY_EXPECT_LAZY === "1") {
      assert.ok(initialSeeds.every((seed) => seed.cover_url?.startsWith("https://")));
    }
    const initialGallery = await page
      .locator("[data-discovery-gallery]")
      .elementHandle();
    async function settle() {
      try {
        await page.waitForFunction(
          () =>
            document.querySelector("[data-discovery-gallery]")?.dataset
              .galleryMotion === "rest",
        );
      } catch (error) {
        const surface = await page.evaluate(() => {
          const gallery = document.querySelector("[data-discovery-gallery]");
          const session = history.state?.discovery?.session;
          return {
            motion: gallery?.dataset.galleryMotion ?? null,
            rect: gallery?.getBoundingClientRect().toJSON() ?? null,
            visibility: document.visibilityState,
            scrollY,
            viewport: { width: innerWidth, height: innerHeight },
            frame: session?.frames[session.cursor]?.id,
            cards: gallery?.querySelectorAll("[data-discovery-gallery-card]:not([aria-hidden])").length,
          };
        });
        console.error("Gallery settle failure", { surface, errors, consoleErrors, mode, requests, mapResponses,
          details: await page.evaluate(() => ({
            path: location.pathname, body: document.body.innerText.slice(0, 600),
            route: document.querySelector("[data-kocteau-route-page]")?.dataset.kocteauRoutePage,
            budget: window.historyBudget, inputTrace: window.galleryInputTrace,
          })) });
        throw error;
      }
    }
    async function snapshot() {
      return page.evaluate(() => {
        const session = window.history.state.discovery.session;
        return session.frames[session.cursor];
      });
    }
    async function expanded() {
      try {
        await page.waitForFunction(() => {
          const session = window.history.state?.discovery?.session;
          return session?.frames[session.cursor].resolved;
        });
      } catch (error) {
        const state = await page.evaluate(() => {
          const session = history.state?.discovery?.session;
          const frame = session?.frames[session.cursor];
          const gallery = document.querySelector("[data-discovery-gallery]");
          return {
            frame: frame?.id, seed: frame?.focus?.provider_id,
            resolved: frame?.resolved, nodes: frame?.nodes.length,
            path: location.pathname,
            motion: gallery?.dataset.galleryMotion ?? null,
            visibility: document.visibilityState,
            retry: Array.from(document.querySelectorAll("button")).some(
              (button) => button.textContent?.includes("Some paths couldn’t load")),
            inputTrace: window.galleryInputTrace,
          };
        });
        console.error("Canvas resolution failure", JSON.stringify({ state, mode, requests, mapResponses, errors, consoleErrors,
          historyBudget: await page.evaluate(() => window.historyBudget) }));
        throw error;
      }
      await settle();
      return snapshot();
    }
    const labelViewports = viewport.width < 768
      ? [{ width: 375, height: 667 }, { width: 430, height: 932 }]
      : [{ width: 1024, height: 640 }, { width: 1366, height: 768 }];
    async function checkLabels({ initial = false, long = false } = {}) {
      for (const size of labelViewports) {
        await page.setViewportSize(size);
        await page.waitForFunction(() => {
          const gallery = document.querySelector("[data-discovery-gallery]");
          const card = document.querySelector('[data-gallery-center="true"]');
          if (!gallery || !card) return false;
          const expected = matchMedia("(max-width: 767px)").matches
            ? Math.min(gallery.clientWidth * 0.51, 218)
            : Math.min(Math.max(gallery.clientWidth * 0.235, 220), 338);
          return Math.abs(card.offsetWidth - expected) <= 1;
        });
        await settle();
        const result = await page.locator("[data-discovery-gallery-card]:not([aria-hidden])").evaluateAll((cards) => {
          let centered = 0;
          let lateral = 0;
          let truncatedLabels = 0;
          for (const card of cards) {
            const cover = card.querySelector("[data-discovery-cover]");
            const labels = card.querySelectorAll(":scope > span");
            const correct = labels.length === 2 && [...labels].every((label) => {
              const style = getComputedStyle(label);
              if (label.scrollWidth > label.clientWidth) truncatedLabels += 1;
              return style.textAlign === "center" &&
                style.whiteSpace === "nowrap" && style.textOverflow === "ellipsis" &&
                style.overflowX === "hidden" &&
                label.offsetLeft === cover.offsetLeft &&
                Math.abs(label.offsetWidth - cover.offsetWidth) <= 1;
            });
            if (correct) {
              if (card.dataset.galleryCenter === "true") centered += 1;
              else lateral += 1;
            }
          }
          return { cards: cards.length, centered, lateral, truncatedLabels };
        });
        assert.equal(result.centered, 1, `Center labels at ${size.width}px`);
        assert.ok(result.lateral > 0, `Lateral labels at ${size.width}px`);
        assert.equal(result.centered + result.lateral, result.cards);
        if (long) assert.ok(result.truncatedLabels >= 2, `Long labels at ${size.width}px`);
        const touchHint = page.getByText("Swipe to browse · Tap to explore", { exact: true });
        const hint = touchHint.locator("..");
        if (initial) {
          await hint.waitFor({ state: "visible" });
          assert.equal(await hint.getByText("Selections", { exact: true }).count(), 0);
          assert.equal(await touchHint.isVisible(), viewport.width < 768);
          assert.deepEqual(await hint.locator("[data-slot=kbd]").allTextContents(), ["←", "→", "Enter", "/"]);
        } else {
          await touchHint.waitFor({ state: "detached" });
        }
        console.log(JSON.stringify({ browser: browserName, labelViewport: size, initial, long, ...result }));
      }
      await page.setViewportSize(viewport);
      await settle();
    }
    await settle();
    await checkLabels({ initial: true });
    await page.locator('[data-gallery-center="true"]').click();
    const a = await expanded();
    assert.ok(a.nodes.length >= 6);
    const missingCover = a.nodes.find((node) => node.seed.cover_url === null);
    assert.ok(missingCover, "Missing artwork must not suppress a distinct track");
    const sharedCover = a.nodes.filter((node) => node.seed.cover_url === a.focus.cover_url);
    assert.equal(sharedCover.length, 2);
    // The orbit intentionally renders only the local window (five neighbors
    // on mobile, six on desktop). Traverse the complete ranked pool rather
    // than requiring every distinct candidate to be mounted simultaneously.
    const gallery = page.locator("[data-discovery-gallery]");
    const center = page.locator('[data-gallery-center="true"]');
    async function focusDestination(node) {
      const label = `Explore related music from ${node.seed.title} by ${node.seed.artist_name}`;
      for (let step = 0; step <= a.nodes.length; step += 1) {
        if (await center.getAttribute("aria-label") === label) return;
        const previous = await center.getAttribute("aria-label");
        await gallery.press("ArrowRight");
        await page.waitForFunction((previous) =>
          document.querySelector('[data-gallery-center="true"]')?.getAttribute("aria-label") !== previous,
        previous);
        await settle();
      }
      assert.fail(`Distinct destination is unreachable: ${label}`);
    }
    for (const node of [...sharedCover, missingCover]) {
      await focusDestination(node);
      assert.equal(await center.count(), 1, "Every distinct ID is reachable despite shared artwork");
      if (node === sharedCover[0]) await checkLabels();
    }
    const missingCard = center;
    assert.equal(await missingCard.locator('[data-cover-state="missing"]').count(), 1);
    await checkLabels({ long: true });
    assert.equal(requests.length, 2, "Artwork does not add a map fetch");
    assert.ok(
      a.nodes.every((node) => !initialIds.includes(node.seed.provider_id)),
    );
    assert.ok(
      a.nodes.every(
        (node) => node.from === `deezer:${a.focus.type}:${a.focus.provider_id}`,
      ),
    );
    assert.equal(
      await initialGallery.evaluate(
        (element) =>
          element === document.querySelector("[data-discovery-gallery]"),
      ),
      true,
      "Seed navigation must retain one live gallery instead of duplicating route owners",
    );
    mode = "success";
    await missingCard.click();
    const b = await expanded();
    assert.notEqual(a.focus.provider_id, b.focus.provider_id);
    assert.equal(b.focus.provider_id, missingCover.seed.provider_id);
    assert.equal(await page.locator('[data-gallery-center="true"] [data-cover-state="missing"]').count(), 1,
      "A missing-artwork seed retains its central identity");
    assert.notDeepEqual(
      a.nodes.map((node) => node.seed.provider_id),
      b.nodes.map((node) => node.seed.provider_id),
    );
    assert.ok(
      b.nodes.every((node) => !initialIds.includes(node.seed.provider_id)),
    );
    const callsBeforeHistory = requests.length;
    const documentsBeforeHistory = documents.length;
    const routeReadsBeforeHistory = routeReads.length;
    await page.getByRole("button", { name: "Previous canvas" }).click();
    await page.waitForFunction((id) => {
      const session = history.state?.discovery?.session;
      return session?.frames[session.cursor]?.id === id;
    }, a.id);
    await settle();
    assert.deepEqual((await snapshot()).nodes, a.nodes);
    await page.goForward();
    await page.waitForFunction((id) => {
      const session = history.state?.discovery?.session;
      return session?.frames[session.cursor]?.id === id;
    }, b.id);
    for (let count = 0; count < 3; count += 1) {
      await page.goBack();
      await page.waitForTimeout(65);
      await page.goForward();
      await page.waitForTimeout(65);
    }
    await settle();
    assert.equal(
      requests.length,
      callsBeforeHistory,
      "Back/Forward restores each frozen candidate pool",
    );
    assert.deepEqual((await snapshot()).nodes, b.nodes);
    assert.equal(documents.length, documentsBeforeHistory, "Canvas traversal must not reload the document");
    assert.equal(routeReads.length, routeReadsBeforeHistory, "Canvas traversal must not fetch another RSC tree");
    assert.equal(await initialGallery.evaluate((element) => element === document.querySelector("[data-discovery-gallery]")), true);

    // A healthy deep lane and a useful but partial fast lane must not resolve.
    mode = "partial-fast";
    const beforePartial = requests.length;
    await page.locator('[data-gallery-center="false"][data-discovery-gallery-card]:not([aria-hidden])').first().click();
    const retry = page.getByRole("button", { name: "Some paths couldn’t load. Retry" });
    await retry.waitFor();
    await settle();
    const partialFrame = await snapshot();
    assert.equal(partialFrame.resolved, false);
    assert.ok(partialFrame.nodes.length >= 6);
    assert.equal(requests.length - beforePartial, 2);
    await page.waitForTimeout(600);
    assert.equal(requests.length - beforePartial, 2, "No implicit retries");
    mode = "success";
    await retry.click();
    const completeFrame = await expanded();
    assert.equal(requests.length - beforePartial, 3);
    assert.equal(requests.at(-1).lane, "fast");
    assert.ok(partialFrame.nodes.every(node => completeFrame.nodes.some(next => next.seed.provider_id === node.seed.provider_id)));

    mode = "failed-deep";
    const beforeDeep = requests.length;
    await page.locator('[data-gallery-center="false"][data-discovery-gallery-card]:not([aria-hidden])').first().click();
    await retry.waitFor();
    // The failed deep fixture returns immediately, while the healthy fast lane
    // deliberately resolves later. Retry visibility is not its completion signal.
    await page.waitForFunction(() => {
      const session = window.history.state?.discovery?.session;
      const frame = session?.frames[session.cursor];
      return frame && !frame.resolved && frame.nodes.length >= 6;
    });
    await settle();
    assert.ok((await snapshot()).nodes.length >= 6);
    assert.equal(requests.length - beforeDeep, 2);
    mode = "success";
    await retry.click();
    await expanded();
    assert.equal(requests.length - beforeDeep, 3);
    assert.equal(requests.at(-1).lane, "deep");

    mode = "failure";
    const beforeFailure = requests.length;
    await page
      .locator(
        '[data-gallery-center="false"][data-discovery-gallery-card]:not([aria-hidden])',
      )
      .first()
      .click();
    await page
      .getByRole("button", { name: "Some paths couldn’t load. Retry" })
      .waitFor();
    await settle();
    assert.deepEqual(
      (await snapshot()).nodes,
      [],
      "Provider failure must not reintroduce starters or another song's neighbors",
    );
    mode = "success";
    await page
      .getByRole("button", { name: "Some paths couldn’t load. Retry" })
      .click();
    const recovered = await expanded();
    console.log(JSON.stringify({ browser: browserName, viewport, historyBudgetAtRecovery: await page.evaluate(() => window.historyBudget) }));
    assert.equal(requests.length - beforeFailure, 4, "Total failure retries exactly both missing lanes");
    assert.ok(recovered.nodes.length >= 6);
    assert.ok(
      recovered.nodes.every(
        (node) => !initialIds.includes(node.seed.provider_id),
      ),
    );
    mode = "empty";
    const beforeEmpty = requests.length;
    await page.locator('[data-gallery-center="false"][data-discovery-gallery-card]:not([aria-hidden])').first().click();
    const empty = await expanded();
    assert.deepEqual(empty.nodes, []);
    assert.equal(requests.length - beforeEmpty, 2);
    assert.equal(await retry.count(), 0);
    await page.getByText("No related music found.", {exact: true}).waitFor();
    const maximum = await page.evaluate(() => window.headerMaximum);
    assert.ok(
      Object.values(maximum).every((count) => count <= 1),
      JSON.stringify(maximum),
    );
    assert.ok(
      requests.every(
        (request) =>
          request.variation !== null &&
          Number.isInteger(Number(request.variation)) &&
          Number(request.variation) >= 0 && Number(request.variation) < 16,
      ),
    );
    assert.deepEqual(errors, []);
    if (process.env.GALLERY_EXPECT_LAZY === "1") assert.equal(railRequests, 1, "One rail request survives the entire canvas traversal");
    const historyBudget = await page.evaluate(() => window.historyBudget);
    assert.equal(historyBudget.rejected, 0, "Canvas must stay within the native History API budget");
    console.log(JSON.stringify({ browser: browserName, viewport, historyBudget }));
    if (process.env.GALLERY_VERIFY_STATIC_OUTLET === "1") {
      const railBeforeCrossRoute = railRequests;
      // Cross a route group with actual motion enabled. A static outlet must
      // neither hold the incoming content nor mount a second live route tree.
      await page.emulateMedia({ reducedMotion: "no-preference" });
      await page.goto(new URL("/reviews", target).href, { waitUntil: "networkidle" });
      await page.locator('a[href^="/reviews/"]').first().waitFor();
      await page.evaluate(() => {
        window.outletMaximum = 0;
        const sample = () => {
          window.outletMaximum = Math.max(window.outletMaximum,
            document.querySelectorAll("[data-kocteau-route-page]").length);
        };
        new MutationObserver(sample).observe(document.body, { childList: true, subtree: true });
        sample();
        const pane = document.querySelector("[data-kocteau-scroll-main]");
        if (pane && pane.scrollHeight > pane.clientHeight) pane.scrollTop = 300;
        else window.scrollTo(0, 300);
      });
      const readScroll = () => page.evaluate(() => Math.max(window.scrollY,
        document.querySelector("[data-kocteau-scroll-main]")?.scrollTop || 0));
      const scrollBefore = await readScroll();
      assert.ok(scrollBefore >= 200, "fixture review list must be scrollable");
      const documentCount = documents.length;
      const searchLink = page.locator('a[href="/search"]:visible').first();
      if (viewport.width < 768) {
        await searchLink.tap();
      } else {
        await searchLink.focus();
        await page.keyboard.press("Enter");
      }
      await page.waitForURL((url) => url.pathname === "/search");
      await page.locator("[data-discovery-gallery]").waitFor();
      if (process.env.GALLERY_EXPECT_LAZY === "1") {
        await page.waitForFunction(() => {
          const session = window.history.state?.discovery?.session;
          return session?.frames[session.cursor]?.nodes.length >= 8;
        });
        assert.ok(railRequests - railBeforeCrossRoute <= 1,
          "A new root canvas needs at most one bounded gallery read");
      }
      const railAfterNewCanvas = railRequests;
      const styles = await page.locator('[data-kocteau-route-page="/search"]').evaluate(element => {
        const style = getComputedStyle(element);
        return { opacity: style.opacity, filter: style.filter, isolation: style.isolation };
      });
      assert.deepEqual(styles, { opacity: "1", filter: "none", isolation: "isolate" },
        "static outlet preserves shell layering without global motion");
      await page.goBack();
      await page.waitForURL(url => url.pathname === "/reviews");
      await page.locator('a[href^="/reviews/"]').first().waitFor();
      await page.waitForFunction((before) => Math.abs(before - Math.max(window.scrollY,
        document.querySelector("[data-kocteau-scroll-main]")?.scrollTop || 0)) <= 2,
      scrollBefore, { timeout: 5000 });
      await page.goForward();
      await page.waitForURL(url => url.pathname === "/search");
      await page.locator("[data-discovery-gallery]").waitFor();
      if (process.env.GALLERY_EXPECT_LAZY === "1") {
        await page.waitForFunction(() => {
          const session = window.history.state?.discovery?.session;
          return session?.frames[session.cursor]?.nodes.length >= 8;
        });
        // The restored nodes appear before all passive effects have flushed.
        // Observe the bounded no-request interval, not only the first paint.
        await page.waitForTimeout(300);
        assert.equal(railRequests, railAfterNewCanvas,
          "A restored gallery must not require another rail read");
        console.log(JSON.stringify({ browser: browserName, viewport, railBeforeCrossRoute, railAfterNewCanvas, railAfterForward: railRequests }));
      }
      assert.equal(documents.length, documentCount, "cross-route history uses native navigation");
      assert.equal(await page.evaluate(() => window.outletMaximum), 1);
      assert.equal(await page.locator("[data-discovery-gallery]").count(), 1);
      // Restart and Forget must still persist their new empty-root identity and
      // account-scoped search state, even when the prior query was already empty.
      if (process.env.GALLERY_EXPECT_LAZY === "1") {
        const prior = await snapshot();
        const railsBeforeRestart = railRequests;
        await page.getByRole("button", { name: "Canvas options" }).click();
        await page.getByRole("button", { name: "New canvas" }).click();
        await page.waitForFunction((previousId) => {
          const entry = history.state?.discovery;
          const session = entry?.session;
          const frame = session?.frames[session.cursor];
          return session?.frames.length === 1 && !frame?.focus &&
            frame?.id !== previousId && frame.nodes.length >= 8 &&
            history.state?.discoverySearch?.search.query === "";
        }, prior.id);
        const restarted = await snapshot();
        assert.ok(railRequests - railsBeforeRestart <= 1, "Restart needs at most one new rail");
        const railsBeforeForget = railRequests;
        await page.getByRole("button", { name: "Canvas options" }).click();
        await page.getByRole("button", { name: "Clear discovery memory" }).click();
        await page.waitForFunction((previousId) => {
          const entry = history.state?.discovery;
          const session = entry?.session;
          const frame = session?.frames[session.cursor];
          const key = entry?.scope?.replace(/:canvas$/, "");
          const memory = key && localStorage.getItem(key);
          return session?.frames.length === 1 && !frame?.focus &&
            frame?.id !== previousId && frame.nodes.length >= 8 &&
            history.state?.discoverySearch?.search.query === "" &&
            (!memory || JSON.parse(memory).visits?.length === 0);
        }, restarted.id);
        assert.equal(railRequests, railsBeforeForget, "Forget retains the already loaded starter pool");
        assert.equal(await page.evaluate(() => window.historyBudget.rejected), 0);
      }
      assert.deepEqual(errors, []);
    }
    console.log(
      JSON.stringify({
        browser: browserName,
        viewport,
        headerMaximum: maximum,
        seedsIsolated: true,
        artworkDestinationsReachable: 3,
        artworkMapRequests: 2,
        historyRestored: true,
        failureRecovery: true,
        partialRetryRequests: 1,
        singleFailedLaneRetryRequests: 1,
        completeEmpty: true,
        totalFailureRetryRequests: 2,
      }),
    );
    await context.close();
  }
} finally {
  await browser.close();
}
