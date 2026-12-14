import MarkdownIt from "markdown-it";
const md = new MarkdownIt({ html: false, linkify: false });
md.validateLink = (url) => {
  try {
    const u = new URL(url);
    return (
      ["http:", "https:"].includes(u.protocol) && !u.username && !u.password
    );
  } catch {
    return false;
  }
};
// Render parser tokens into DOM, not page-trusted HTML. Never load model-supplied images.
export function appendMarkdown(parent, text) {
  const stack = [parent],
    doc = parent.ownerDocument;
  function pushTokens(tokens) {
    for (const t of tokens) {
      const top = stack.at(-1);
      if (t.type === "inline") {
        pushTokens(t.children);
        continue;
      }
      if (t.nesting < 0) {
        stack.pop();
        continue;
      }
      if (t.type === "softbreak") {
        top.append("\n");
        continue;
      }
      if (t.type === "fence" || t.type === "code_block") {
        const pre = doc.createElement("pre"),
          code = doc.createElement("code");
        code.textContent = t.content;
        pre.append(code);
        top.append(pre);
        continue;
      }
      if (t.type === "image" || t.type === "text") {
        top.append(t.content);
        continue;
      }
      if (
        ![
          "a",
          "blockquote",
          "br",
          "code",
          "em",
          "h1",
          "h2",
          "h3",
          "h4",
          "h5",
          "h6",
          "hr",
          "li",
          "ol",
          "p",
          "s",
          "strong",
          "table",
          "tbody",
          "td",
          "th",
          "thead",
          "tr",
          "ul",
        ].includes(t.tag)
      ) {
        if (t.nesting > 0) stack.push(top);
        continue;
      }
      const e = doc.createElement(t.tag);
      top.append(e);
      if (t.tag === "a") {
        const href = t.attrGet("href");
        if (md.validateLink(href)) {
          e.href = href;
          e.target = "_blank";
          e.rel = "noopener noreferrer";
        }
      }
      if (t.tag === "ol" && t.attrGet("start"))
        e.start = Number(t.attrGet("start"));
      if (t.type === "code_inline") e.textContent = t.content;
      if (t.nesting > 0) stack.push(e);
    }
  }
  pushTokens(md.parse(text, {}));
}
