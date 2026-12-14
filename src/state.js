import { colors } from "./presentation.js";
export const isQuestion = (text) => /[?？]/u.test(text);
export const fresh = (url) => ({ url, notes: [], turns: [], seq: 0 });
export function enqueue(page, note, question, body, title) {
  if (!question.trim() || question.length > 12000)
    throw Error("Enter a question of up to 12,000 characters.");
  const turn = {
    seq: ++page.seq,
    note: note.id,
    rev: note.rev,
    question,
    status: "queued",
    at: Date.now(),
  };
  page.turns.push(turn);
  if (!body || body.length > 240000)
    Object.assign(turn, {
      status: "failed",
      error:
        "Full article text unavailable or over 240,000 characters. No request sent.",
    });
  else {
    // Share identical text among waiting turns; never replace an earlier question's evidence with a later DOM snapshot.
    const snapshots = (page.snapshots ??= {});
    const existing = Object.keys(snapshots).find(
      (k) => snapshots[k].body === body && snapshots[k].title === title,
    );
    turn.snapshot = existing ?? String(turn.seq);
    if (!existing) snapshots[turn.snapshot] = { body, title };
  }
  return turn;
}
export function save(
  page,
  { id, rev, anchor, text, body, title, color = "yellow" },
) {
  if (
    typeof text !== "string" ||
    text.length > 12000 ||
    !anchor?.exact ||
    anchor.exact.length > 8000
  )
    throw Error("Selection or note is too long.");
  let note = page.notes.find((n) => n.id === id);
  if (!Object.hasOwn(colors, color)) throw Error("Unknown highlight color.");
  if (note && note.text === text && (note.color ?? "yellow") === color) return;
  if ((note?.rev ?? 0) !== rev)
    throw Error("This note changed in another tab. Reopen it before editing.");
  if (note && note.text === text) {
    note.color = color;
    return;
  } // presentation change is not a Question revision
  if (!note) {
    note = { id, anchor, rev: 0 };
    page.notes.push(note);
  }
  const obsolete = page.turns.filter(
    (t) => t.note === id && ["queued", "running"].includes(t.status),
  );
  for (const t of obsolete) t.status = "superseded";
  note.color = color;
  note.text = text;
  note.rev++;
  if (isQuestion(text)) enqueue(page, note, text, body, title);
}
export function history(page, before) {
  return page.turns
    .filter(
      (t) =>
        t.seq < before &&
        t.status === "answered" &&
        page.notes.some((n) => n.id === t.note && n.rev === t.rev),
    )
    .slice(-12)
    .map((t) => ({ question: t.question, answer: t.answer.slice(0, 4000) }));
}
export function settle(page, seq, outcome) {
  const t = page.turns.find((t) => t.seq === seq);
  if (t?.status === "running") Object.assign(t, outcome);
}
