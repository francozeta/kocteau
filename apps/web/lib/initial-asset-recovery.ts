// Inline before hydration: a missing entry chunk cannot load a client component.
// Only a verified different build can trigger one recovery, before the listener edits.
export function initialAssetRecoveryScript(commit: unknown): string | null {
  if (typeof commit !== "string" || !/^[a-f0-9]{40}$/i.test(commit)) return null;
  const version = commit.slice(0, 12).toLowerCase();
  return String.raw`(() => {
    const built = ${JSON.stringify(version)};
    const key = 'kocteau:initial-asset-recovery';
    const events = ['pointerdown', 'touchstart', 'keydown', 'input'];
    let interacted = false, attempted = false;
    const recordInteraction = () => { interacted = true; };
    const detachInteractions = () => events.forEach(name => window.removeEventListener(name, recordInteraction, true));
    async function recover(event) {
      if (attempted || interacted) return;
      const node = event.target;
      const script = node instanceof HTMLScriptElement;
      const link = node instanceof HTMLLinkElement && ['stylesheet', 'modulepreload'].includes(node.rel);
      if (!script && !link) return;
      const asset = new URL(script ? node.src : node.href, location.href);
      if (asset.origin !== location.origin || !asset.pathname.startsWith('/_next/static/') || !/\.(?:js|css)$/.test(asset.pathname)) return;
      attempted = true;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3000);
      try {
        const response = await fetch('/version.txt', { cache: 'no-store', credentials: 'same-origin', redirect: 'error', signal: controller.signal });
        if (!response.ok) return;
        const current = (await response.text()).trim().match(/^\d+\.\d+\.\d+(?:-[a-z0-9.-]+)?\+git\.([a-f0-9]{12})$/i)?.[1]?.toLowerCase();
        if (!current || current === built || interacted) return;
        const previous = sessionStorage.getItem(key);
        const [lastVersion, lastTime] = previous?.split(':') ?? [];
        if (lastVersion === current || (lastTime && Date.now() - Number(lastTime) < 120000)) return;
        sessionStorage.setItem(key, current + ':' + Date.now());
        // No reload of a live editor, even if the version request took time.
        if (!interacted) location.reload();
      } catch { /* Unverified version or unavailable storage: leave the document in place. */ }
      finally { clearTimeout(timer); detachInteractions(); }
    }
    events.forEach(name => window.addEventListener(name, recordInteraction, { capture: true, passive: true }));
    window.addEventListener('error', recover, true);
    window.addEventListener('load', () => {
      window.removeEventListener('error', recover, true);
      if (!attempted) detachInteractions();
    }, { once: true });
  })();`;
}
