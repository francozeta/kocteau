// Only loaded by the disposable local catalog integration run.
const localApi = "http://127.0.0.1:54321";
if (process.env.NEXT_PUBLIC_SUPABASE_URL !== localApi) {
  throw new Error("Catalog integration requires the exact loopback Supabase URL");
}
const nativeFetch = globalThis.fetch;
globalThis.fetch = (input, init) => {
  const url = new URL(typeof input === "string" || input instanceof URL ? String(input) : input.url);
  if (url.origin === "https://api.deezer.com" || url.origin === "https://musicbrainz.org") {
    return nativeFetch("http://127.0.0.1:54327" + url.pathname + url.search, init);
  }
  if (["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) return nativeFetch(input, init);
  return Promise.reject(new TypeError("Catalog integration blocked outbound fetch"));
};
