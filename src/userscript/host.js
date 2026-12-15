import { answer } from "../answer.js";
import { checkRoute, routeId } from "../connection.js";
import { exportName, exportText } from "../presentation.js";
import { fresh, settle } from "../state.js";
import { claim, record, releaseSnapshots } from "../turns.js";

// The caller holds one Web Lock for this top-level article URL. GM storage has no
// cross-tab transaction: do not mount a second writer or give another tab its jobs.
export async function articleHost({
  url,
  get,
  put,
  preferences,
  savedKey,
  fetcher,
  allowed,
  signal,
}) {
  let page = (await get()) ?? fresh(url),
    tail = Promise.resolve(),
    active,
    draining,
    dirty,
    fault;
  function live() {
    signal.throwIfAborted();
    if (fault) throw fault;
  }
  async function authorized() {
    live();
    if (!(await allowed()))
      throw Error(
        "This site is disabled or the article changed. Reload to continue.",
      );
    live();
  }
  function change(edit) {
    const operation = tail.then(async () => {
      live();
      const next = structuredClone(page),
        result = edit(next);
      releaseSnapshots(next);
      try {
        await put(next);
      } catch {
        throw (fault = Error(
          "Could not save Coda data in Tampermonkey. No further work will start; check storage, then reload.",
        ));
      }
      page = next;
      return result;
    });
    tail = operation.catch(() => {});
    return operation;
  }
  if (page.turns.some((t) => ["queued", "running"].includes(t.status)))
    await change((p) => {
      for (const t of p.turns)
        if (["queued", "running"].includes(t.status))
          Object.assign(t, {
            status: "failed",
            error:
              "Article tab interrupted. No automatic replay; a sent request may have been billed. Retry manually if desired.",
          });
    });
  async function drain() {
    dirty = true;
    if (draining) return;
    draining = true;
    try {
      while (dirty && !signal.aborted) {
        dirty = false;
        while (page.turns.some((t) => t.status === "queued")) {
          const job = await change(claim); // durable running record BEFORE first dispatch
          if (!job) break;
          const controller = new AbortController();
          active = { ...job, controller };
          let outcome;
          try {
            await authorized();
            const c = await preferences();
            checkRoute(job.route, c);
            const key = await savedKey(c);
            if (c.requiresKey && !key)
              throw Error("Choose Coda · API key… in Tampermonkey, then retry.");
            outcome = await answer(
              job.input,
              { ...c, key },
              {
                signal: AbortSignal.any([controller.signal, signal]),
                fetcher: async (destination, opts) => {
                  await authorized();
                  checkRoute(job.route, await preferences());
                  if ((await savedKey(c)) !== key)
                    throw Error("Model credentials changed. Retry manually.");
                  opts.signal.throwIfAborted();
                  return fetcher(destination, opts, c);
                },
              },
            );
          } catch (e) {
            outcome = {
              status: "failed",
              error: String(e.message).slice(0, 450),
              trace: e.trace,
              usage: e.usage,
            };
          } finally {
            active = null;
          }
          if (signal.aborted) return;
          await change((p) => settle(p, job.seq, outcome));
        }
      }
    } finally {
      draining = false;
    }
  }
  return {
    async request(m) {
      if (m.url !== url) throw Error("Article changed.");
      await authorized();
      await tail;
      live();
      if (m.kind === "notes") return { notes: page.notes };
      if (m.kind === "discussion")
        return { notes: page.notes, turns: page.turns };
      if (m.kind === "export")
        return { name: exportName(m.title), text: exportText(page, m.title) };
      const route = routeId(await preferences());
      const seq = await change((p) => record(p, m, route));
      if (
        active &&
        page.turns.find((t) => t.seq === active.seq)?.status === "superseded"
      )
        active.controller.abort();
      if (page.turns.some((t) => t.status === "queued"))
        void drain().catch(() => {}); // write failures latch above; never replay
      return seq === undefined ? { notes: page.notes } : { seq };
    },
    flushed: () => tail,
  };
}
