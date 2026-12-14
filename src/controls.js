import { legacyKey, settings, setSettings } from "./db.js";
import {
  connection,
  hostPattern,
  keyFor,
  serviceOrigins,
  university,
} from "./connection.js";
const $ = (id) => document.getElementById(id);
const status = (text) => {
  $("status").textContent = text;
};
async function releaseUnused(previous, next) {
  const keep = new Set([
    ...serviceOrigins(next),
    ...(await chrome.scripting.getRegisteredContentScripts()).flatMap(
      (r) => r.matches || [],
    ),
  ]);
  const origins = previous.filter((p) => !keep.has(p));
  if (origins.length) await chrome.permissions.remove({ origins });
}
async function setupSettings() {
  let conf = await settings(),
    folder = conf.folder,
    adopt = false;
  let { credential } = await chrome.storage.session.get("credential");
  const previousOrigins = () =>
    conf.legacyUA
      ? serviceOrigins({
          base: university.base,
          searchUrl: university.searchUrl,
        })
      : serviceOrigins(conf.connection);
  const showFolder = () => {
    $("folder").textContent = folder
      ? `Selected: ${folder.name}`
      : "Browser Downloads (default)";
  };
  const base = () => $("base").value.trim().replace(/\/+$/, "");
  function showChoices() {
    const ua = base() === university.base;
    $("search").querySelector('[value="ua"]').hidden = !ua;
    if (!ua && $("search").value === "ua") $("search").value = "off";
    $("searchFields").hidden = $("search").value !== "searxng";
    $("uaSearchInfo").hidden = $("search").value !== "ua";
    $("key").placeholder = keyFor({ base: base() }, credential)
      ? "Key set for this endpoint — leave blank to keep"
      : adopt && ua
        ? "Use previous UA key"
        : "Enter key";
  }
  function show() {
    const c = conf.connection;
    $("base").value = c?.base || "";
    $("model").value = c?.model || "";
    $("key").value = "";
    $("search").value = c?.search || "off";
    $("searchUrl").value = c?.search === "searxng" ? c.searchUrl : "";
    $("checkpoint").checked = !!c?.checkpoint;
    $("effort").value = c?.effort || "";
    $("legacy").hidden = !conf.legacyUA;
    adopt = false;
    showChoices();
    showFolder();
  }
  show();
  // A pasted key belongs to the currently visible endpoint. Never carry it across an edit or preset switch.
  $("base").oninput = () => {
    $("key").value = "";
    adopt = false;
    showChoices();
  };
  $("search").onchange = showChoices;
  $("personal").onclick = () => {
    $("base").value = university.base;
    $("model").value = university.model;
    $("key").value = "";
    $("effort").value = conf.legacyEffort || "medium";
    $("checkpoint").checked = true;
    $("search").value = conf.legacyUA && conf.legacySearch ? "ua" : "off";
    adopt = !!conf.legacyUA;
    showChoices();
    status("Review the preset, then save to allow these services.");
  };
  $("downloads").onclick = () => {
    folder = undefined;
    showFolder();
    status("Save settings to apply.");
  };
  $("chooseFolder").onclick = async () => {
    try {
      folder = await window.showDirectoryPicker({
        id: "webReader-exports",
        mode: "readwrite",
      });
      showFolder();
      status("Save settings to apply.");
    } catch (e) {
      if (e.name !== "AbortError")
        status(
          "Could not access that folder. Choose another or use Downloads.",
        );
    }
  };
  async function persist(c, key) {
    const old = previousOrigins();
    const next = { connection: c, folder };
    // Credentials in trusted extension-session storage only; exact base binding also protects interrupted saves.
    const nextCredential = key ? { base: c.base, key } : null;
    if (nextCredential)
      await chrome.storage.session.set({ credential: nextCredential });
    else await chrome.storage.session.remove("credential");
    await setSettings(next);
    conf = next;
    credential = nextCredential;
    show();
    await releaseUnused(old, c);
  }
  $("settings").onsubmit = async (e) => {
    e.preventDefault();
    status("");
    try {
      if (
        !base() &&
        !$("model").value &&
        !$("key").value &&
        $("search").value === "off" &&
        !conf.connection &&
        !conf.legacyUA
      ) {
        await persist(null, "");
        status("Settings saved.");
        return;
      }
      const c = connection({
        base: base(),
        model: $("model").value,
        effort: $("effort").value,
        checkpoint: $("checkpoint").checked,
        search: $("search").value,
        searchUrl: $("searchUrl").value.trim(),
      });
      let key = $("key").value.trim() || keyFor(c, credential);
      const fromLegacy = adopt && c.base === university.base;
      const sameBase = conf.connection?.base === c.base;
      c.requiresKey ||= sameBase && conf.connection.requiresKey;
      if (c.requiresKey && !key && !fromLegacy && !sameBase)
        throw Error("Enter the key for this endpoint. No change saved.");
      // Request synchronously from the Save gesture. No fetch or model probe on setup.
      if (!(await chrome.permissions.request({ origins: serviceOrigins(c) })))
        throw Error("Host permission not granted. No change saved.");
      if (!key && fromLegacy) key = await legacyKey();
      if (fromLegacy && !key) throw Error("Enter the key for this endpoint.");
      c.requiresKey ||= !!key;
      await persist(c, key);
      status(
        c.requiresKey && !key
          ? "Preferences saved. Enter the key for this browser session before asking a question."
          : "Settings saved.",
      );
    } catch (e) {
      status(e.message || "Could not save. Your input is still here.");
    }
  };
  $("forget").onclick = async () => {
    try {
      await persist(null, "");
      status("Model disconnected. Notes are unchanged.");
    } catch (e) {
      status(e.message || "Could not disconnect.");
    }
  };
}
async function setup() {
  if ($("settings")) return setupSettings();
  $("options").onclick = () => chrome.runtime.openOptionsPage();
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const url = new URL(tab.url);
  if (!["http:", "https:"].includes(url.protocol)) {
    $("description").textContent =
      "Open a regular web article to enable notes.";
    return;
  }
  const match = hostPattern(url),
    scripts = await chrome.scripting.getRegisteredContentScripts();
  const existing = scripts.find((s) => s.matches?.includes(match));
  const button = $("site");
  button.disabled = false;
  $("description").textContent = existing
    ? `Reading enabled on ${url.hostname}. Select text inside an article.`
    : `Enable annotations on ${url.hostname}? A question mark in your saved note sends the article and recent discussion to your chosen model. Opening an article alone sends nothing.`;
  if (existing) button.textContent = "Disable on this site";
  button.onclick = async () => {
    try {
      button.disabled = true;
      if (existing) {
        await chrome.scripting.unregisterContentScripts({ ids: [existing.id] });
        await releaseUnused([match], (await settings()).connection);
        status("Disabled. Reload open pages to remove the controls.");
        return;
      }
      if (!(await chrome.permissions.request({ origins: [match] }))) {
        button.disabled = false;
        return;
      }
      await chrome.scripting.registerContentScripts([
        {
          id: "reader-" + crypto.randomUUID(),
          matches: [match],
          js: ["content.js"],
          runAt: "document_idle",
        },
      ]);
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        files: ["content.js"],
      });
      const [{ result }] = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: () => !!globalThis.__webReaderMounted,
      });
      status(
        result
          ? "Ready. Select a passage to add a note."
          : "Enabled. This page has no supported article body.",
      );
    } catch (e) {
      button.disabled = false;
      status(e.message);
    }
  };
}
setup().catch((e) => status(e.message));
