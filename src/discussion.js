import { appendMarkdown } from "./markdown.js";

import { splitArticle } from "./split.js";
export function openDiscussion(shadow, article, preferred, ask, onClose) {
  const panel = el("aside", null, shadow);
  panel.className = "panel";
  panel.setAttribute("aria-label", "Article discussion");
  const handle = el("div", null, panel);
  handle.className = "divider";
  handle.tabIndex = 0;
  handle.setAttribute("role", "separator");
  handle.setAttribute("aria-label", "Resize Discussion");
  const header = el("header", null, panel),
    title = el("h1", "Discussion", header),
    save = el("button", "Export .md", header),
    closeButton = el("button", "Close", header),
    status = el("p", null, panel),
    main = el("main", null, panel);
  status.id = "status";
  status.hidden = true;
  status.setAttribute("role", "status");
  // View state lasts for this Discussion visit, including polling and Thread navigation.
  const expanded = new Set(),
    drafts = new Map();
  let overviewTop = 0;
  const release = splitArticle(panel, handle, article, preferred);
  let generation = 0,
    showing = true,
    focused = null,
    refresh;
  function el(tag, text, parent) {
    const node = document.createElement(tag);
    if (text != null) node.textContent = text;
    parent.append(node);
    return node;
  }
  function notice(message) {
    status.textContent = message;
    status.hidden = !message;
  }
  function button(label, parent, action) {
    const b = el("button", label, parent);
    b.onclick = (e) =>
      e.isTrusted &&
      showing &&
      Promise.resolve()
        .then(action)
        .catch((e) => notice(e.message));
    return b;
  }
  function close() {
    if (!showing) return;
    showing = false;
    generation++;
    clearTimeout(refresh);
    release();
    onClose();
  }
  closeButton.onclick = (e) => {
    if (e.isTrusted) close();
  };
  save.onclick = async (e) => {
    if (!e.isTrusted || !showing) return;
    save.disabled = true;
    try {
      const result = await ask("export");
      if (!showing) return;
      if (result.text !== undefined) {
        const blob = URL.createObjectURL(
          new Blob([result.text], { type: "text/markdown;charset=utf-8" }),
        );
        const a = el("a", null, panel);
        a.href = blob;
        a.download = result.name;
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(blob), 60000);
        notice("Markdown download requested.");
      } else notice(`Saved to ${result.folder}.`);
    } catch (e) {
      if (showing) notice(e.message);
    } finally {
      save.disabled = !showing;
    }
  };
  function replyRow(card, target) {
    const row = el("div", null, card);
    row.className = "turn-actions";
    const { seq } = target;
    function display(editing = false) {
      row.replaceChildren();
      const draft = drafts.get(seq);
      if (!draft) {
        button("Reply", row, () => {
          clearTimeout(refresh);
          generation++; // Do not replace an editor with an in-flight poll.
          drafts.set(seq, { text: "", sending: false });
          display(true);
        }).className = "reply-action";
        return;
      }
      const field = el("textarea", null, row);
      field.setAttribute("aria-label", "Reply to answer");
      field.placeholder = "Reply to this answer…";
      field.maxLength = 12000;
      field.value = draft.text;
      field.oninput = () => {
        draft.text = field.value;
      };
      const submit = button("Send reply", row, async () => {
        if (!draft.text.trim() || draft.sending) return;
        const view = focused;
        draft.sending = true;
        busy();
        try {
          const { seq: added } = await ask("reply", {
            ...target,
            text: draft.text,
          });
          drafts.delete(seq);
          await render({ reveal: focused === view ? added : undefined });
        } finally {
          draft.sending = false;
          busy();
          // Navigation may have remounted this draft while its send was pending.
          if (!row.isConnected && drafts.has(seq)) await render();
        }
      });
      const cancel = button("Cancel", row, () => {
        drafts.delete(seq);
        return render();
      });
      function busy() {
        submit.disabled = cancel.disabled = field.readOnly = draft.sending;
      }
      busy();
      if (editing) field.focus({ preventScroll: true });
    }
    display();
  }
  async function render({ top, reveal } = {}) {
    if (!showing) return;
    clearTimeout(refresh);
    const turn = ++generation;
    let data;
    try {
      data = await ask("discussion");
    } catch (e) {
      if (turn === generation) notice(e.message);
      return;
    }
    if (turn !== generation) return;
    top ??= main.scrollTop;
    for (const group of main.querySelectorAll("details.passage")) {
      if (group.open) expanded.add(group.dataset.note);
      else expanded.delete(group.dataset.note);
    }
    main.replaceChildren();
    let added;
    title.textContent = focused ? "Thread" : "Discussion";
    if (focused)
      button("← All questions", main, () => {
        focused = null;
        return render({ top: overviewTop });
      });
    const relevant = data.notes.filter(
      (n) =>
        (!focused || focused === n.id) &&
        data.turns.some((t) => t.note === n.id && t.rev === n.rev),
    );
    if (!relevant.length)
      el(
        "p",
        "No questions yet. A question mark in a saved note starts a discussion.",
        main,
      );
    for (const n of relevant) {
      const group = el("details", null, el("section", null, main));
      group.className = "passage";
      group.dataset.note = n.id;
      group.open = expanded.has(n.id);
      const summary = el("summary", null, group);
      summary.title = "Expand or collapse this conversation";
      el("h2", n.text, summary);
      const first = el("div", null, group);
      if (data.anchors.includes(n.id))
        button("Go to passage", first, async () => {
          await ask("jump", { note: n.id });
          if (!showing || focused === n.id) return;
          overviewTop = main.scrollTop;
          focused = n.id;
          await render({ top: 0 });
        });
      el("blockquote", n.anchor.exact, first);
      let firstTurn = true;
      for (const t of data.turns.filter(
        (t) => t.note === n.id && t.rev === n.rev,
      )) {
        const card = firstTurn ? first : el("div", null, group);
        firstTurn = false;
        const target = { note: n.id, seq: t.seq };
        if (reveal === t.seq && group.open) added = { card, summary };
        if (t.replyTo) el("strong", t.question, card);
        if (t.status === "answered")
          appendMarkdown(el("div", null, card), t.answer);
        else
          el(
            "p",
            t.status === "failed"
              ? t.error
              : t.status === "running"
                ? "Answering…"
                : "Queued",
            card,
          );
        if (t.sources?.length) {
          const ol = el("ol", null, card);
          for (const s of t.sources) {
            const a = el("a", s.title, el("li", null, ol));
            a.href = s.url;
            a.target = "_blank";
            a.rel = "noopener noreferrer";
          }
        }
        if (t.usage?.length || t.trace) {
          const d = el("details", null, card);
          el("summary", "Request details", d);
          if (t.trace)
            el(
              "small",
              `Model requests: ${t.trace.modelCalls} · effort: ${t.trace.effort}\nSearch: ${{ disabled: "off in Settings", offered: "offered; no decision recorded", "not-requested": "offered; model did not request it", requested: "requested; not executed", attempted: "attempted; no usable results", completed: "completed" }[t.trace.search]}`,
              d,
            );
          for (const [i, u] of (t.usage ?? []).entries())
            el(
              "small",
              `Request ${i + 1}: ${u.cached ?? "not reported"} cache read · ${u.written ?? "not reported"} cache write (tokens)`,
              d,
            );
        }
        if (t.status === "answered") replyRow(card, target);
        if (
          t.status === "failed" &&
          !data.turns.some((v) => v.retryOf === t.seq)
        )
          button("Retry", card, async () => {
            await ask("retry", target);
            await render();
          });
      }
    }
    main.scrollTop = top;
    if (added) {
      const y = added.card.getBoundingClientRect().top,
        v = main.getBoundingClientRect();
      const start = v.top + added.summary.offsetHeight;
      if (y < start || y > v.bottom - 48) main.scrollTop += y - start;
    }
    if (
      !main.querySelector(".turn-actions textarea") &&
      data.turns.some((t) => ["queued", "running"].includes(t.status))
    ) {
      refresh = setTimeout(() => void render(), 900);
    }
  }
  closeButton.focus({ preventScroll: true });
  void render();
  return close;
}
