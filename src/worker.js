import { getPage, keys, modelKey, settings, updatePage } from "./db.js";
import { answer } from "./answer.js";
import {
  checkRoute,
  connection,
  hostPattern,
  routeId,
} from "./connection.js";
import { exportText, exportName } from "./presentation.js";
import { settle } from "./state.js";
import { claim, record } from "./turns.js";
// A restarted MV3 worker cannot know whether an in-flight request arrived. Never replay it.
const ready = (async () => {
  for (const url of await keys("running"))
    await updatePage(url, (p) => {
      for (const t of p.turns)
        if (t.status === "running")
          Object.assign(t, {
            status: "failed",
            error:
              "Interrupted. The upstream outcome is unknown; retry manually if desired.",
          });
    });
})();
async function readingEnabled(url) {
  const site = hostPattern(url);
  return (
    (await chrome.permissions.contains({ origins: [site] })) &&
    (await chrome.scripting.getRegisteredContentScripts()).some(
      (r) => r.id.startsWith("reader-") && r.matches?.includes(site),
    )
  );
}
let draining = false,
  dirty = false,
  active;
async function wake() {
  dirty = true;
  if (draining) return;
  draining = true;
  try {
    await ready;
    while (dirty) {
      dirty = false;
      let url;
      while ((url = (await keys("next", 1))[0])) {
        const job = await updatePage(url, claim);
        if (!job) continue;
        const controller = new AbortController();
        active = { url, ...job, controller };
        try {
          const prefs = await settings();
          const c = prefs.connection && connection(prefs.connection);
          checkRoute(job.route, c);
          const result = await answer(
            job.input,
            { ...c, key: await modelKey(prefs) },
            {
              signal: controller.signal,
              fetcher: async (destination, opts) => {
                if (!(await readingEnabled(url)))
                  throw Error(
                    "Reading was disabled for this site. No further request sent.",
                  );
                if (
                  !(await chrome.permissions.contains({
                    origins: [hostPattern(destination)],
                  }))
                )
                  throw Error(
                    "Service host permission is missing. Save the connection in Settings, then retry.",
                  );
                const latest = await settings();
                checkRoute(job.route, latest.connection);
                if (latest.credentialId !== prefs.credentialId)
                  throw Error("Model credentials changed. Retry manually.");
                return fetch(destination, opts);
              },
            },
          );
          await updatePage(url, (p) => settle(p, job.seq, result));
        } catch (e) {
          await updatePage(url, (p) =>
            settle(p, job.seq, {
              status: "failed",
              error: String(e.message).slice(0, 450),
              trace: e.trace,
              usage: e.usage,
            }),
          );
        } finally {
          active = null;
        }
      }
    }
  } finally {
    draining = false;
  }
}
chrome.alarms.onAlarm.addListener((a) => {
  if (a.name === "queue") void wake();
});
chrome.runtime.onStartup.addListener(() => void wake());
async function startWork() {
  await chrome.alarms.create("queue", { delayInMinutes: 1 });
  void wake();
}
chrome.runtime.onMessage.addListener((m, s, respond) => {
  (async () => {
    const u = new URL(s.url);
    u.hash = "";
    if (
      !["https:", "http:"].includes(u.protocol) ||
      s.frameId !== 0 ||
      s.id !== chrome.runtime.id ||
      m.url !== u.href
    )
      throw Error("This article changed; reload to continue.");
    await ready;
    // Service host grants do not enable page reading, even when the two hosts coincide.
    if (!(await readingEnabled(u)))
      throw Error("Enable reading on this site first.");
    const url = u.href;
    if (m.kind === "notes" || m.kind === "discussion") {
      const p = await getPage(url);
      return {
        notes: p.notes,
        ...(m.kind === "discussion"
          ? { turns: p.turns.map(({ route, ...turn }) => turn) }
          : {}),
      };
    }
    if (m.kind === "export") {
      const page = await getPage(url),
        text = exportText(page, m.title),
        name = exportName(m.title),
        { folder } = await settings();
      if (!folder) return { text, name }; // native download; no permission to see the user's downloads
      if ((await folder.queryPermission({ mode: "readwrite" })) !== "granted")
        throw Error(
          "Folder access expired. Choose the folder again in Settings.",
        );
      const file = await folder.getFileHandle(name, { create: true }),
        out = await file.createWritable();
      try {
        await out.write(text);
        await out.close();
      } catch (e) {
        await out.abort().catch(() => {});
        throw e;
      }
      return { folder: folder.name };
    }
    const ticket = routeId((await settings()).connection);
    const seq = await updatePage(url, (p) => record(p, m, ticket));
    if (m.kind === "save") {
      const current = active;
      if (
        current?.url === url &&
        current.id === m.id &&
        (await getPage(url)).notes.find((n) => n.id === m.id)?.rev !==
          current.rev
      )
        current.controller.abort();
    }
    await startWork();
    return seq === undefined ? { notes: (await getPage(url)).notes } : { seq };
  })().then(
    (value) => respond({ value }),
    (e) => respond({ error: String(e.message) }),
  );
  return true;
});
void wake();
