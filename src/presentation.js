export const colors = {
  yellow: "#f5da83",
  green: "#a8dfae",
  blue: "#a9daf3",
  pink: "#f5b5cb",
  purple: "#d5bff0",
};
export function exportText(page, title) {
  const out = [`# ${title || "Article discussion"}`, page.url];
  for (const t of page.turns) {
    const n = page.notes.find((n) => n.id === t.note);
    out.push(
      `## ${t.replyTo ? "Reply" : "Question"} ${t.seq}${t.rev !== n?.rev ? " · earlier revision" : ""}`,
      `> ${(n?.anchor?.exact ?? "").replaceAll("\n", "\n> ")}`,
      t.question,
      t.status === "answered" ? t.answer : `[${t.status}] ${t.error ?? ""}`,
    );
    if (t.sources?.length)
      out.push(
        "Sources:\n" +
          t.sources.map((s, i) => `${i + 1}. ${s.title}: ${s.url}`).join("\n"),
      );
  }
  return out.join("\n\n") + "\n";
}
export function exportName(title) {
  return (
    (String(title || "Discussion")
      .normalize()
      .replace(/[^\p{Letter}\p{Number} _-]+/gu, " ")
      .trim()
      .slice(0, 80) || "Discussion") +
    " - " +
    crypto.randomUUID() +
    ".md"
  );
}
