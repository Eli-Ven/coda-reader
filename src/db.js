import { fresh } from "./state.js";
import { releaseSnapshots } from "./turns.js";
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
    releaseSnapshots(p);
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
// Only extension pages and the worker open this database. A non-extractable
// CryptoKey keeps the API key out of plaintext records. Anyone controlling the
// whole profile could still use that key, just as the worker does.
function cipher(base, iv) {
  return { name: "AES-GCM", iv, additionalData: new TextEncoder().encode(base) };
}
async function seal(base, key) {
  const wrappingKey = await crypto.subtle.generateKey(
    { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"],
  );
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ciphertext = await crypto.subtle.encrypt(
    cipher(base, iv), wrappingKey, new TextEncoder().encode(key),
  );
  return { base, iv, ciphertext, wrappingKey, id: crypto.randomUUID() };
}
export async function modelKey(prefs) {
  if (!prefs.credentialId) return "";
  const db = await open();
  const record = await request(
    db.transaction("settings").objectStore("settings").get("credential"),
  );
  const base = prefs.connection?.base;
  if (!record || record.base !== base || record.id !== prefs.credentialId)
    throw Error("Model credentials changed. Check Settings and retry.");
  try {
    const bytes = await crypto.subtle.decrypt(
      cipher(base, record.iv), record.wrappingKey, record.ciphertext,
    );
    return new TextDecoder().decode(bytes);
  } catch {
    throw Error("Could not open the saved API key. Enter it again in Settings.");
  }
}
export async function setSettings(value, key) {
  const base = value.connection?.base;
  // Finish Web Crypto before opening the transaction. Preferences and their
  // credential must commit or roll back together.
  const replacement = key ? await seal(base, key) : null;
  return change("settings", async (s) => {
    const saved = replacement ?? (await request(s.get("credential")));
    const next = { ...value };
    if (base && saved?.base === base) {
      next.credentialId = saved.id;
      if (replacement) await request(s.put(replacement, "credential"));
    } else {
      await request(s.delete("credential"));
    }
    await request(s.put(next, "preferences"));
    await request(s.delete("ua"));
    return next;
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
