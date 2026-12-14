// Reserve a scrollable lane for the existing page body. Do not reparent the site's
// nodes, reload the page in an iframe, or overwrite its inline styles.
export function splitArticle(panel, handle, article, preferred) {
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(`:root { overflow:hidden!important; } :root > body {
    position:fixed!important; width:auto!important; height:auto!important;
    min-width:0!important; min-height:0!important; max-height:none!important;
    overflow:auto!important; contain:layout paint!important; overscroll-behavior:contain;
  }`);
  const bodyRule = sheet.cssRules[1].style,
    body = document.body;
  let mounted = false,
    stacked,
    size,
    activePointer;
  const clamp = (x, lo, hi) => Math.max(lo, Math.min(x, hi));
  function bounds() {
    const b = body.getBoundingClientRect();
    return mounted
      ? { left: b.left, right: b.right, top: b.top, bottom: b.bottom }
      : { left: 0, right: innerWidth, top: 0, bottom: innerHeight };
  }
  // Track the visible text through reflow, not just a scroll offset into an article whose height changes.
  function bookmark() {
    const pane = bounds(),
      rect = article.getBoundingClientRect();
    if (
      rect.bottom > pane.top &&
      rect.bottom <= pane.bottom + 2 &&
      rect.bottom > pane.top + (pane.bottom - pane.top) * 0.35
    )
      return { node: article, end: true, delta: pane.bottom - rect.bottom };
    for (const fy of [0.25, 0.5, 0.75]) {
      const y = pane.top + (pane.bottom - pane.top) * fy;
      const x =
        (Math.max(rect.left, pane.left) + Math.min(rect.right, pane.right)) / 2;
      const range = document.caretRangeFromPoint(x, y);
      if (
        range &&
        article.contains(range.startContainer) &&
        range.getBoundingClientRect().height
      )
        return {
          node: range,
          delta: range.getBoundingClientRect().top - pane.top,
        };
    }
    return { node: article, delta: rect.top - pane.top };
  }
  function align(mark) {
    const pane = bounds(),
      rect = mark.node.getBoundingClientRect();
    const dy = mark.end
      ? rect.bottom - pane.bottom + mark.delta
      : rect.top - pane.top - mark.delta;
    if (Number.isFinite(dy))
      (mounted ? body : window).scrollBy({ top: dy, behavior: "instant" });
  }
  const reserve = bookmark();
  document.adoptedStyleSheets = [...document.adoptedStyleSheets, sheet];
  mounted = true;
  function layout(value) {
    stacked = innerWidth < 760;
    const vertical = !stacked,
      span = vertical ? innerWidth : innerHeight;
    const hi = Math.max(
      1,
      span - Math.min(vertical ? 360 : 180, Math.floor(span * 0.52)),
    );
    const lo = Math.min(hi, vertical ? 280 : 140);
    size = clamp(
      Math.round(
        value ??
          (vertical
            ? (preferred.width ?? 385)
            : (preferred.height ?? span * 0.44)),
      ),
      lo,
      hi,
    );
    bodyRule.setProperty(
      "inset",
      vertical ? `0 ${size}px 0 0` : `0 0 ${size}px 0`,
      "important",
    );
    panel.dataset.layout = stacked ? "stacked" : "side";
    panel.style.setProperty("--pane-size", `${size}px`);
    handle.setAttribute(
      "aria-orientation",
      vertical ? "vertical" : "horizontal",
    );
    handle.setAttribute("aria-valuemin", lo);
    handle.setAttribute("aria-valuemax", hi);
    handle.setAttribute("aria-valuenow", size);
  }
  layout();
  align(reserve);
  const onResize = () => {
    const mark = bookmark();
    layout();
    align(mark);
  };
  window.addEventListener("resize", onResize);
  function choose(v) {
    const mark = bookmark();
    layout(v);
    preferred[stacked ? "height" : "width"] = size;
    align(mark);
  }
  handle.onpointerdown = (e) => {
    if (!e.isTrusted || e.button !== 0 || activePointer != null) return;
    e.preventDefault();
    handle.focus();
    handle.setPointerCapture(e.pointerId);
    activePointer = e.pointerId;
  };
  handle.onpointermove = (e) => {
    if (e.pointerId === activePointer)
      choose(stacked ? innerHeight - e.clientY : innerWidth - e.clientX);
  };
  handle.onlostpointercapture = () => {
    activePointer = undefined;
  };
  handle.onkeydown = (e) => {
    const d = stacked
      ? { ArrowUp: 24, ArrowDown: -24 }
      : { ArrowLeft: 24, ArrowRight: -24 };
    if (e.isTrusted && d[e.key]) {
      e.preventDefault();
      choose(size + d[e.key]);
    }
  };
  return () => {
    const mark = bookmark();
    window.removeEventListener("resize", onResize);
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
      (s) => s !== sheet,
    );
    mounted = false;
    panel.remove();
    if (article.isConnected) align(mark);
  };
}
