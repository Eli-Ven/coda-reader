import { fromRange, toRange } from "dom-anchor-text-quote";
import style from "./reader.css";
import panelStyle from "./discussion.css";
import { openDiscussion } from "./discussion.js";
import { colors } from "./presentation.js";
import { isQuestion } from "./state.js";
// Content scripts run in an isolated world. No window-message bridge, HTML injection or remote code.
function mount() {
  if (globalThis.__webReaderMounted) return "ready";
  const root =
    document.querySelector("article") ??
    document.querySelector('main,[role="main"]');
  if (!root || !CSS.highlights || typeof Highlight !== "function")
    return "unsupported";
  const articleURL = () => {
    const u = new URL(location.href);
    u.hash = "";
    return u.href;
  };
  const url = articleURL();
  let notes = [],
    ranges = new Map(),
    selection = null,
    editor = null,
    saveEditor = null,
    lastColor = "yellow",
    showing = false,
    closePanel = null,
    prepared = false,
    dead = false;
  const host = document.createElement("div");
  host.style.cssText =
    "all:initial!important;position:fixed!important;inset:0!important;z-index:2147483647!important;pointer-events:none!important;";
  const shadow = host.attachShadow({ mode: "closed" });
  document.documentElement.append(host);
  const css = document.createElement("style");
  css.textContent = style + "\n" + panelStyle;
  shadow.append(css);
  const marks = document.createElement("style");
  marks.textContent = Object.entries(colors)
    .map(
      ([c, v]) =>
        `::highlight(webreader-${c}){background-color:${v};color:#261f13}`,
    )
    .join("\n");
  document.documentElement.append(marks);
  function el(tag, text, parent) {
    const e = document.createElement(tag);
    if (text !== undefined) e.textContent = text;
    parent?.append(e);
    return e;
  }
  function button(label, fn, parent) {
    const e = el("button", label, parent);
    e.type = "button";
    e.addEventListener("click", (event) => {
      if (event.isTrusted) void fn();
    });
    return e;
  }
  const bar = el("div", undefined, shadow);
  bar.className = "bar";
  bar.hidden = true;
  function palette(parent, choose, selected) {
    const swatches = el("div", undefined, parent);
    swatches.className = "palette";
    for (const [c, v] of Object.entries(colors)) {
      const b = button("", () => choose(c), swatches);
      b.className = "swatch";
      b.setAttribute("aria-label", `Highlight ${c}`);
      b.title = c;
      b.style.setProperty("--swatch", v);
      if (selected) b.setAttribute("aria-pressed", String(c === selected));
      b.onpointerdown = (e) => e.preventDefault();
    }
    return swatches;
  }
  palette(bar, (c) => {
    const s = selection;
    if (!s) return;
    openEditor(s, null, c);
    void saveEditor();
  });
  const pick = button("Add note", () => openEditor(selection), bar);
  pick.onpointerdown = (e) => e.preventDefault();
  const end = button(
    "Discussion",
    async () => {
      if (!prepared || !atEnd() || showing) return;
      showing = true;
      bar.hidden = true;
      updateEnd();
      try {
        closePanel = openDiscussion(
          shadow,
          root,
          preferredSize,
          panelRequest,
          quiet,
        );
      } catch (e) {
        quiet();
        end.textContent = "Retry Discussion";
        end.title = e.message;
      }
    },
    shadow,
  );
  end.className = "end";
  end.hidden = true;
  const preferredSize = {};
  function quiet() {
    closePanel = null;
    showing = false;
    end.textContent = "Discussion";
    end.removeAttribute("title");
    updateEnd();
  }
  async function send(kind, fields = {}) {
    if (dead || articleURL() !== url || !root.isConnected)
      throw Error("Article changed. Reload this tab.");
    const response = await chrome.runtime.sendMessage({ kind, url, ...fields });
    if (response?.error || !response?.value)
      throw Error(response?.error ?? "Reading service unavailable.");
    return response.value;
  }
  function atEnd() {
    const r = root.getBoundingClientRect();
    return (
      root.isConnected &&
      articleURL() === url &&
      r.bottom > 0 &&
      r.bottom <= innerHeight + 1
    );
  }
  function position(box, rect) {
    box.style.left = `${Math.max(6, Math.min(innerWidth - box.offsetWidth - 6, rect.left))}px`;
    box.style.top = `${Math.max(6, Math.min(innerHeight - box.offsetHeight - 6, rect.bottom + 6))}px`;
  }
  function anchorRange(a) {
    try {
      const r = toRange(root, a);
      if (!r || r.toString() !== a.exact) return null;
      const text = root.textContent;
      if (text.indexOf(a.exact) !== text.lastIndexOf(a.exact)) {
        const actual = fromRange(root, r);
        if (
          actual.prefix !== a.prefix ||
          actual.suffix !== a.suffix ||
          text.split(a.prefix + a.exact + a.suffix).length !== 2
        )
          return null;
      }
      return r;
    } catch {
      return null;
    }
  }
  function paint() {
    ranges = new Map();
    for (const n of notes) {
      const r = anchorRange(n.anchor);
      if (r) ranges.set(n.id, r);
    }
    for (const c of Object.keys(colors))
      CSS.highlights.set(
        "webreader-" + c,
        new Highlight(
          ...notes
            .filter((n) => (n.color ?? "yellow") === c && ranges.has(n.id))
            .map((n) => ranges.get(n.id)),
        ),
      );
  }
  function evidence() {
    // Rendered article text; do not read form values, document HTML, scripts, or unrelated page regions.
    const nodes = root.querySelectorAll(
      "h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,figcaption,table,dt,dd",
    );
    const blocks = [];
    let total = 0;
    for (const n of nodes) {
      if (
        n.parentElement?.closest(
          "h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,figcaption,table,dt,dd",
        ) &&
        root.contains(
          n.parentElement.closest(
            "h1,h2,h3,h4,h5,h6,p,li,blockquote,pre,figcaption,table,dt,dd",
          ),
        )
      )
        continue;
      if (
        n.closest(
          'nav,aside,form,footer,[hidden],[contenteditable]:not([contenteditable="false"])',
        ) ||
        !n.checkVisibility({ visibilityProperty: true }) ||
        n.querySelector("input,textarea,select,[contenteditable]")
      )
        continue;
      const t = n.innerText.trim();
      if (t) {
        blocks.push(t);
        total += t.length + 2;
        if (total > 240002) return { body: "", title: document.title };
      }
    }
    return { body: blocks.join("\n\n"), title: document.title };
  }
  function dismissEditor() {
    editor?.remove();
    editor = null;
    saveEditor = null;
    selection = null;
    bar.hidden = true;
    updateEnd();
  }
  function openEditor(
    sel,
    n = null,
    color = n?.color ?? (n ? "yellow" : lastColor),
  ) {
    if (!sel) return;
    dismissEditor();
    end.hidden = true;
    editor = el("form", undefined, shadow);
    editor.className = "editor";
    let chosen = color;
    const field = el("textarea", undefined, editor);
    field.placeholder = "Write a note…";
    field.setAttribute("aria-label", "Note");
    field.maxLength = 12000;
    field.value = n?.text ?? "";
    const actions = el("div", undefined, editor);
    actions.className = "actions";
    const swatches = palette(
      actions,
      (c) => {
        chosen = c;
        for (const b of swatches.children)
          b.setAttribute("aria-pressed", String(b.title === c));
        field.focus();
      },
      chosen,
    );
    const submit = el("button", "Save note", actions);
    submit.type = "submit";
    submit.title = "Save note (⌘/Ctrl + Enter). Escape to discard.";
    const err = el("small", "", editor);
    const id = n?.id ?? crypto.randomUUID();
    editor.onsubmit = (e) => {
      e.preventDefault();
      if (e.isTrusted) void saveEditor?.();
    };
    field.onkeydown = (e) => {
      if (
        e.isTrusted &&
        !e.isComposing &&
        e.key === "Enter" &&
        (e.metaKey || e.ctrlKey)
      ) {
        e.preventDefault();
        e.stopPropagation();
        void saveEditor?.();
      }
    };
    saveEditor = async () => {
      if (submit.disabled) return;
      submit.disabled = true;
      field.readOnly = true;
      swatches.inert = true;
      try {
        const res = await send("save", {
          id,
          rev: n?.rev ?? 0,
          anchor: sel.anchor,
          text: field.value,
          color: chosen,
          ...(field.value !== n?.text && isQuestion(field.value)
            ? evidence()
            : {}),
        });
        lastColor = chosen;
        notes = res.notes;
        paint();
        dismissEditor();
      } catch (x) {
        err.textContent = x.message;
        submit.disabled = false;
        field.readOnly = false;
        swatches.inert = false;
      }
    };
    position(editor, sel.rect);
    field.focus();
  }
  async function panelRequest(kind, { note, seq, text } = {}) {
    if (!showing || dead || articleURL() !== url || !root.isConnected)
      throw Error("Article disconnected.");
    if (kind === "jump") {
      const range = ranges.get(note),
        passage = range?.startContainer.parentElement;
      if (
        !passage?.isConnected ||
        !root.contains(passage) ||
        range.collapsed ||
        range.toString() !== notes.find((n) => n.id === note)?.anchor.exact
      )
        throw Error("This passage is no longer at its saved location.");
      return passage.scrollIntoView({ block: "center" });
    }
    if (kind === "discussion")
      return { ...(await send(kind)), anchors: [...ranges.keys()] };
    if (kind === "export") return send(kind, { title: document.title });
    if (kind === "reply" || kind === "retry")
      return send(kind, { id: note, seq, text, ...evidence() });
    throw Error("Unknown Discussion action.");
  }
  const stop = new AbortController(),
    opts = { capture: true, signal: stop.signal };
  function updateEnd() {
    if (dead) return;
    if (!root.isConnected || articleURL() !== url) {
      dead = true;
      stop.abort();
      clearInterval(check);
      closePanel?.();
      host.remove();
      marks.remove();
      for (const c of Object.keys(colors))
        CSS.highlights.delete("webreader-" + c);
      globalThis.__webReaderMounted = false;
      return;
    }
    end.hidden = showing || !prepared || !!editor || !atEnd();
  }
  document.addEventListener(
    "selectionchange",
    () => {
      if (editor || showing) return;
      const s = getSelection();
      if (!s?.rangeCount || s.isCollapsed) {
        selection = null;
        bar.hidden = true;
        return;
      }
      const r = s.getRangeAt(0);
      if (
        !root.contains(r.commonAncestorContainer) ||
        r.toString().length > 8000 ||
        !r.toString().trim()
      ) {
        bar.hidden = true;
        selection = null;
        return;
      }
      selection = {
        anchor: fromRange(root, r),
        rect: r.getBoundingClientRect(),
      };
      bar.hidden = false;
      position(bar, selection.rect);
    },
    opts,
  );
  document.addEventListener(
    "pointerdown",
    (e) => {
      if (
        editor &&
        e.isTrusted &&
        e.button === 0 &&
        !e.composedPath().includes(host)
      )
        void saveEditor?.();
    },
    opts,
  );
  document.addEventListener(
    "click",
    (e) => {
      if (
        !e.isTrusted ||
        editor ||
        showing ||
        e.target === host ||
        !getSelection()?.isCollapsed
      )
        return;
      for (const n of notes) {
        const r = ranges.get(n.id);
        if (
          r &&
          [...r.getClientRects()].some(
            (b) =>
              e.clientX >= b.left &&
              e.clientX <= b.right &&
              e.clientY >= b.top &&
              e.clientY <= b.bottom,
          )
        ) {
          openEditor({ anchor: n.anchor, rect: r.getBoundingClientRect() }, n);
          break;
        }
      }
    },
    opts,
  );
  document.addEventListener(
    "keydown",
    (e) => {
      if (!e.isTrusted || e.key !== "Escape") return;
      if (editor && !editor.querySelector("textarea")?.readOnly)
        dismissEditor();
      else if (showing) closePanel?.();
      else bar.hidden = true;
    },
    opts,
  );
  document.addEventListener("scroll", updateEnd, { ...opts, passive: true });
  window.addEventListener("resize", updateEnd, opts);
  window.addEventListener(
    "pagehide",
    () => {
      closePanel?.();
    },
    opts,
  );
  const check = setInterval(updateEnd, 1000);
  globalThis.__webReaderMounted = true;
  updateEnd();
  async function prepare() {
    try {
      const p = await send("notes");
      notes = p.notes;
      paint();
      end.disabled = false;
      end.textContent = "Discussion";
      end.removeAttribute("title");
    } catch (e) {
      end.textContent = "Discussion unavailable";
      end.title = e.message;
      end.disabled = true;
    }
    prepared = true;
    updateEnd();
  }
  window.addEventListener(
    "pageshow",
    (e) => {
      if (e.persisted) void prepare();
    },
    opts,
  );
  void prepare();
  return "ready";
}
mount();
