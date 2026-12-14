// URLs and request capabilities are set by the reader in extension Settings, never by an article or a tool call.
export const university = Object.freeze({
  base: "https://ai-assistant.responsibleai.arizona.edu/v1",
  model: "claude-opus-5-5",
  searchUrl: "https://genai.arizona.edu/api/v1/retrieval/process/web/search",
});
const loopback = (u) =>
  ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname);
function server(raw, label) {
  let u;
  try {
    u = new URL(raw);
  } catch {
    /* report the field, not a possibly sensitive URL */
  }
  if (
    !u ||
    u.hostname.includes("*") ||
    u.username ||
    u.password ||
    u.href.includes("?") ||
    u.href.includes("#") ||
    !(u.protocol === "https:" || (u.protocol === "http:" && loopback(u)))
  )
    throw Error(
      `${label}: use an HTTPS URL (HTTP only for loopback), without credentials, query or fragment.`,
    );
  return u;
}
export function connection(fields) {
  const baseUrl = server(fields.base, "API base URL"),
    base = baseUrl.href.replace(/\/+$/, "");
  if (base.endsWith("/chat/completions"))
    throw Error("Enter the API base URL, without /chat/completions.");
  const model = fields.model?.trim();
  if (!model || model.length > 200 || /\s/.test(model))
    throw Error("Enter a model ID from your endpoint.");
  const search = fields.search ?? "off";
  let searchUrl = "";
  if (search === "searxng")
    searchUrl = server(fields.searchUrl, "SearXNG /search endpoint").href;
  else if (search === "ua" && base === university.base)
    searchUrl = university.searchUrl;
  else if (search !== "off")
    throw Error("Choose a supported search service for this connection.");
  const effort = fields.effort || "";
  if (effort && !["low", "medium", "high"].includes(effort))
    throw Error("Invalid thinking effort.");
  return {
    base,
    model,
    search,
    searchUrl,
    effort,
    checkpoint: fields.checkpoint === true,
    requiresKey: !loopback(baseUrl) || fields.requiresKey === true,
  };
}
export function hostPattern(raw) {
  // Chromium match patterns grant a host across ports. Fetches still use the exact saved port and path.
  const u = new URL(raw);
  return `${u.protocol}//${u.hostname}/*`;
}
export function serviceOrigins(c) {
  return c
    ? [...new Set([c.base, c.searchUrl].filter(Boolean).map(hostPattern))]
    : [];
}
export function routeId(c) {
  // Non-secret binding: do not dispatch a queued article to newly selected recipients.
  return c ? JSON.stringify([c.base, c.model, c.search, c.searchUrl]) : "";
}
export function keyFor(c, credential) {
  return c && credential?.base === c.base ? credential.key : "";
}
export function checkRoute(ticket, c) {
  if (!c)
    throw Error(
      "Connect a model in Coda Settings, then retry. No request sent.",
    );
  if (ticket !== routeId(c))
    throw Error(
      "The connection changed. Retry to send to your current endpoint. No request sent.",
    );
}
