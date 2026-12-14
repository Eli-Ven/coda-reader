import { fresh } from "./state.js";
let connection;
function open() {
  return (connection ??= new Promise((ok, no) => {
    const r = indexedDB.open("webReader", 1);
    r.onupgradeneeded = () => {
      const d = r.result;
      const s = d.createObjectStore("articles", { keyPath: "url" });
      s.createIndex("next", "next");
      s.createIndex("running", "running");
      d.createObjectStore("settings");
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  }));
}
function request(r) {
  return new Promise((ok, no) => {
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
}
async function change(store, work) {
  const db = await open(),
    tx = db.transaction(store, "readwrite");
  const finished = new Promise((ok, no) => {
    tx.oncomplete = ok;
    tx.onabort = () => no(tx.error ?? Error("Save interrupted"));
  });
  try {
    const value = await work(tx.objectStore(store));
    await finished;
    return value;
  } catch (e) {
    try {
      tx.abort();
    } catch {}
    await finished.catch(() => {});
    throw e;
  }
}
export async function getPage(url) {
  const db = await open();
  return (
    (await request(
      db.transaction("articles").objectStore("articles").get(url),
    )) ?? fresh(url)
  );
}
export async function updatePage(url, fn) {
  return change("articles", async (s) => {
    const p = (await request(s.get(url))) ?? fresh(url);
    const value = fn(p);
    p.next = p.turns.find((t) => t.status === "queued")?.at;
    p.running = p.turns.some((t) => t.status === "running") ? 1 : undefined;
    const pending = new Set(
      p.turns
        .filter((t) => t.status === "running" || t.status === "queued")
        .map((t) => t.snapshot),
    );
    for (const k of Object.keys(p.snapshots ?? {}))
      if (!pending.has(k)) delete p.snapshots[k];
    await request(s.put(p));
    return value;
  });
}
export async function keys(index, limit) {
  const db = await open();
  return request(
    db
      .transaction("articles")
      .objectStore("articles")
      .index(index)
      .getAllKeys(null, limit),
  );
}
// Upgrade only the preferences row. Old credentials never become generic provider keys;
// adopting a new recipient always requires an explicit save. Article/history IDs are unchanged.
export async function settings() {
  const db = await open(),
    s = db.transaction("settings").objectStore("settings");
  const saved = await request(s.get("preferences"));
  if (saved) return saved;
  const old = await request(s.get("ua"));
  return old
    ? {
        folder: old.folder,
        legacyUA: true,
        legacyEffort: old.effort,
        legacySearch: !!old.search,
      }
    : {};
}
export function setSettings(value) {
  return change("settings", async (s) => {
    await request(s.put(value, "preferences"));
    await request(s.delete("ua"));
  });
}
// Only the explicit personal preset can adopt its old, endpoint-specific secret.
export async function legacyKey() {
  const db = await open();
  return (
    (
      await request(
        db.transaction("settings").objectStore("settings").get("ua"),
      )
    )?.key || ""
  );
}
