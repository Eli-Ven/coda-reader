import { save, enqueue, history } from "./state.js";

// Both hosts bind the destination when a reader creates a turn, not when a model happens to be available.
export function record(p, m, route) {
  if (m.kind === "save") {
    if (!/^[a-f0-9-]{36}$/i.test(m.id)) throw Error("Invalid note ID.");
    const previous = p.seq;
    save(p, m);
    if (p.seq !== previous) p.turns.at(-1).route = route;
    return;
  }
  if (m.kind !== "reply" && m.kind !== "retry")
    throw Error("Unknown operation.");
  const note = p.notes.find((n) => n.id === m.id),
    t = p.turns.find((t) => t.seq === m.seq && t.note === m.id),
    retry = m.kind === "retry";
  if (
    !note ||
    !t ||
    t.rev !== note.rev ||
    t.status !== (retry ? "failed" : "answered")
  )
    throw Error("This answer changed. Reopen Discussion.");
  if (retry && p.turns.some((n) => n.retryOf === t.seq))
    throw Error("This attempt has already been retried.");
  const next = enqueue(p, note, retry ? t.question : m.text, m.body, m.title);
  next.route = route;
  next[retry ? "retryOf" : "replyTo"] = t.seq;
  return next.seq;
}

export function claim(p) {
  const t = p.turns.find((v) => v.status === "queued");
  if (!t) return;
  t.status = "running";
  return {
    seq: t.seq,
    id: t.note,
    rev: t.rev,
    route: t.route,
    input: {
      question: t.question,
      quote: p.notes.find((n) => n.id === t.note).anchor.exact,
      title: p.snapshots[t.snapshot].title,
      article: p.snapshots[t.snapshot].body,
      history: history(p, t.seq),
      replyTo: p.turns.find((v) => v.seq === t.replyTo)?.answer,
    },
  };
}

export function releaseSnapshots(p) {
  const pending = new Set(
    p.turns
      .filter((t) => ["running", "queued"].includes(t.status))
      .map((t) => t.snapshot),
  );
  for (const k of Object.keys(p.snapshots ?? {}))
    if (!pending.has(k)) delete p.snapshots[k];
}
