const MAX_IMAGE_BYTES = 4 * 1024 * 1024;
const IMAGE_TIMEOUT_MS = 3_000;
const IMAGE_TYPES = new Set(["image/png", "image/jpeg", "image/gif", "image/webp", "image/avif"]);

// OG artwork is optional. Reject invalid responses instead of passing them to
// the image renderer; keep the existing one-hour fetch revalidation policy.
export async function readOgImageDataUrl(
  url: string,
  fetchImage: typeof fetch = fetch,
): Promise<string | null> {
  try {
    if (url.startsWith("data:")) {
      if (url.length > Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 64) return null;
      const match = /^data:(image\/[a-z]+);base64,([A-Za-z0-9+/]+={0,2})$/.exec(url);
      if (!match || !IMAGE_TYPES.has(match[1]) || match[2].length % 4 !== 0) return null;
      return Buffer.from(match[2], "base64").byteLength <= MAX_IMAGE_BYTES ? url : null;
    }
    const parsed = new URL(url);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;

    const response = await fetchImage(parsed.toString(), {
      signal: AbortSignal.timeout(IMAGE_TIMEOUT_MS),
      next: { revalidate: 60 * 60 },
    });

    const contentType = response.headers.get("content-type")?.split(";")[0]?.trim().toLowerCase();
    const contentLength = Number(response.headers.get("content-length"));
    if (!response.ok || !contentType || !IMAGE_TYPES.has(contentType) ||
        contentLength > MAX_IMAGE_BYTES || !response.body) {
      void response.body?.cancel().catch(() => undefined);
      return null;
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        size += value.byteLength;
        if (size > MAX_IMAGE_BYTES) {
          void reader.cancel().catch(() => undefined);
          return null;
        }
        chunks.push(value);
      }
    } finally {
      reader.releaseLock();
    }

    if (!size) return null;
    return `data:${contentType};base64,${Buffer.concat(chunks, size).toString("base64")}`;
  } catch {
    return null;
  }
}
