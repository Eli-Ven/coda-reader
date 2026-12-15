import { mountReader } from "../reader.js";
import { connection, keyFor } from "../connection.js";
import { articleHost } from "./host.js";
import { gmFetch } from "./request.js";

// Only a manager menu can change recipients or collect a key. Never mount a key field
// inside an article, expose a message listener on window, or accept a page-provided URL.
async function start() {
  if (window.top !== window.self) return;
  const menu = (label, fn) =>
    GM_registerMenuCommand(`Coda · ${label}`, () => {
      Promise.resolve()
        .then(fn)
        .catch((e) => alert(e.message));
    });
  if (
    GM_info.scriptHandler !== "Tampermonkey" ||
    GM_info.sandboxMode !== "dom" ||
    !/^(?:5\.(?:[5-9]|\d{2,})\b|(?:[6-9]|\d{2,})\.)/.test(GM_info.version) ||
    !navigator.locks ||
    !crypto.randomUUID
  ) {
    menu("Setup required", () =>
      alert(
        `Detected ${GM_info.scriptHandler} ${GM_info.version} / ${GM_info.sandboxMode}. Use desktop Chromium, Tampermonkey 5.5+ with its DOM sandbox enabled, and an HTTPS article (or localhost). No article or credential has been read.`,
      ),
    );
    return;
  }
  const { origin } = location,
    site = `site:${origin}`,
    cfg = "model-connection",
    secret = "model-key";
  const here = () => {
    const u = new URL(location.href);
    u.hash = "";
    return u.href;
  };
  const url = here(),
    data = `article:${url}`;
  let current,
    stopped = false,
    busy = false,
    occupied = false;
  const enabled = () => GM.getValue(site, false);
  const preferences = async () => {
    const c = await GM.getValue(cfg, null);
    return c && connection(c);
  };
  // Read only for a model request or an explicit menu action. Keep the key
  // separate from preferences, site consent, article records and exports.
  const savedKey = async (c) => keyFor(c, await GM.getValue(secret, null));
  const stop = () => current?.abort();
  const attach = async (explicit = false) => {
    if (busy || stopped || here() !== url || !(await enabled())) return;
    busy = true;
    try {
      await navigator.locks.request(
        `coda-reader:writer:${url}`,
        { ifAvailable: true },
        async (lock) => {
          occupied = !lock;
          if (!lock) {
            if (explicit)
              alert(
                "This article is already open with Coda. Use the first tab or close it and reload this one.",
              );
            return;
          }
          if (stopped || here() !== url || !(await enabled())) return;
          const controller = new AbortController();
          current = controller;
          const { signal } = controller;
          const done = new Promise((r) =>
            signal.addEventListener("abort", r, { once: true }),
          );
          let host;
          try {
            host = await articleHost({
              url,
              signal,
              get: () => GM.getValue(data, null),
              put: (p) => GM.setValue(data, p),
              preferences,
              savedKey,
              allowed: async () => here() === url && (await enabled()),
              fetcher: (u, o, c) => gmFetch(GM_xmlhttpRequest, u, o, c),
            });
            if (signal.aborted) return;
            if (mountReader(host.request, signal) !== "ready") {
              if (explicit)
                alert(
                  "This page has no supported HTML article. Use a page with an article or main element.",
                );
              return;
            }
            await done;
          } finally {
            controller.abort();
            await host?.flushed();
            if (current === controller) current = undefined;
          }
        },
      );
    } finally {
      busy = false;
    }
  };
  menu("Enable / disable on this site", async () => {
    const on = await enabled();
    if (
      !confirm(
        on
          ? `Disable Coda on ${origin}? Saved notes stay in Tampermonkey.${occupied ? " Another tab currently owns this article." : ""}`
          : `Enable Coda on ${origin}? Highlights stay local. Saving a note with ? or ？ sends the article, quote, question and recent discussion directly to your configured model. Search is optional. Answers stay hidden until you open Discussion at the end.`,
      )
    )
      return;
    await GM.setValue(site, !on);
    if (on) stop();
    else await attach(true);
  });
  menu("Model connection…", async () => {
    const old = await preferences();
    const base = prompt(
      "Coda — API base URL (including /v1 if required). Clear this field to disconnect. No request will be sent.",
      old?.base ?? "",
    );
    if (base === null) return;
    if (!base.trim()) {
      if (confirm("Disconnect the model and erase its saved key? Notes stay saved.")) {
        await GM.deleteValue(secret);
        await GM.deleteValue(cfg);
      }
      return;
    }
    const model = prompt("Model ID at this endpoint", old?.model ?? "");
    if (model === null) return;
    const searchUrl = prompt(
      "Optional: your SearXNG /search URL. Leave blank for no search.",
      old?.searchUrl ?? "",
    );
    if (searchUrl === null) return;
    const c = connection({
      base: base.trim(),
      model,
      search: searchUrl.trim() ? "searxng" : "off",
      searchUrl: searchUrl.trim(),
    });
    if (
      !confirm(
        `Model: ${c.model}\nSend article and questions to: ${c.base}\nSend optional searches to: ${c.searchUrl || "nobody"}\n\nSave these destinations? Changing the API base URL erases the saved key.`,
      )
    )
      return;
    if ((await preferences())?.base !== c.base) await GM.deleteValue(secret);
    await GM.setValue(cfg, c);
    if (c.requiresKey && !(await savedKey(c)))
      alert(
        "Saved. Choose Coda · API key… in the Tampermonkey menu before asking a question.",
      );
  });
  menu("API key…", async () => {
    const c = await preferences();
    if (!c) throw Error("Set the model connection first.");
    // Never prefill a browser dialog with the saved secret.
    const exists = !!(await savedKey(c));
    const key = prompt(
      `Coda — API key for ${c.base} only. Input is visible. Stop screen sharing.\n\nSaved in Tampermonkey across restarts. Script storage and backups can expose the key.\n\n${exists ? "A key is saved. Enter a replacement or submit blank to erase it." : "Enter a key to save it."} Cancel keeps current settings.`,
      "",
    );
    if (key === null) return;
    if ((await preferences())?.base !== c.base)
      throw Error("Model connection changed. Open the menu again.");
    if (key.trim())
      await GM.setValue(secret, { base: c.base, key: key.trim() });
    else await GM.deleteValue(secret);
  });
  GM_addValueChangeListener(site, (_k, _o, on) => {
    if (!on) stop();
  });
  window.addEventListener("pagehide", () => {
    stopped = true;
    stop();
  });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      stopped = false;
      void attach();
    }
  });
  window.addEventListener("popstate", () => {
    if (here() !== url) stop();
  });
  await attach();
}
void start().catch(() =>
  GM_registerMenuCommand("Coda · Storage unavailable", () =>
    alert(
      "Could not initialize Coda. Check Tampermonkey permissions and storage, then reload.",
    ),
  ),
);
