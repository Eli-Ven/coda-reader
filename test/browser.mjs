import { chromium, selectors } from "playwright";
import { createServer } from "node:http";
import { mkdtemp, cp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
// Temporary test manifest grants only the localhost article in place of the user's site-enable gesture.
// Shipped JS is unchanged. No daily browser profile, UA credential, model or school search service used.
// CDP gives the test a handle to the real closed shadow. Production exposes no DOM bridge.
await selectors.register("fixturePanel", () => ({
  query: (_, s) => globalThis.fixtureReaderShadow?.querySelector(s) ?? null,
  queryAll: (_, s) => [
    ...(globalThis.fixtureReaderShadow?.querySelectorAll(s) ?? []),
  ],
}));
const tmp = await mkdtemp(path.join(tmpdir(), "webreader-test-")),
  ext = path.join(tmp, "extension");
let ctx, server;
try {
  await cp(
    process.argv.includes("--staged") ? "build/store/extension" : "dist",
    ext,
    { recursive: true },
  );
  const manifest = JSON.parse(
    await readFile(path.join(ext, "manifest.json"), "utf8"),
  );
  assert.deepEqual(
    manifest.host_permissions ?? [],
    [],
    "install must not grant a single service or article host",
  );
  assert.equal(manifest.content_scripts, undefined);
  manifest.host_permissions = ["http://127.0.0.1/*"]; // substitute only for the native host permission prompt
  await writeFile(path.join(ext, "manifest.json"), JSON.stringify(manifest));
  let modelPosts = 0,
    searchPosts = 0;
  server = createServer(async (req, res) => {
    if (req.method === "POST") {
      let body = "";
      for await (const part of req) body += part;
      assert.equal(req.headers.cookie, undefined);
      assert.equal(req.headers.referer, undefined);
      res.setHeader("Content-Type", "application/json");
      if (req.url === "/search") {
        searchPosts++;
        assert.equal(req.headers.authorization, undefined);
        assert.deepEqual(Object.fromEntries(new URLSearchParams(body)), {
          q: "public fixture",
          format: "json",
        });
        return res.end(
          JSON.stringify({
            results: [
              {
                title: "External source",
                url: "https://example.org/source",
                content: "A fixture snippet.",
              },
            ],
          }),
        );
      }
      modelPosts++;
      assert.equal(req.url, "/v1/chat/completions");
      assert.equal(req.headers.authorization, "Bearer dummy");
      const b = JSON.parse(body),
        last = b.messages.at(-1);
      assert.equal(b.model, "fixture-model");
      assert.equal(b.reasoning_effort, undefined);
      assert.equal(typeof b.messages[1].content, "string");
      const external =
        last.role === "user" &&
        JSON.parse(last.content.split("\n\n").at(-1)).question ===
          "Look this up for me";
      return res.end(
        JSON.stringify({
          choices: [
            {
              finish_reason: external ? "tool_calls" : "stop",
              message: external
                ? {
                    tool_calls: [
                      {
                        type: "function",
                        id: "call1",
                        function: {
                          name: "web_search",
                          arguments: '{"query":"public fixture"}',
                        },
                      },
                    ],
                  }
                : {
                    content:
                      last.role === "tool"
                        ? "External evidence [1]"
                        : "**Article-only answer**\n\n- Item\n\n![no image](https://example.org/img) <b>not HTML</b>" +
                          "\n\nA long discussion paragraph.".repeat(80),
                  },
            },
          ],
          usage: { prompt_tokens_details: { cached_tokens: 0 } },
        }),
      );
    }
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(
      '<title>Fixture</title><article><h1>Reading test</h1><p id="passage">Why is the sky blue?</p>' +
        Array.from(
          { length: 38 },
          (_, i) => `<p>Paragraph ${i}: relevant article evidence.</p>`,
        ).join("") +
        "</article><footer>Unrelated footer</footer>",
    );
  });
  await new Promise((ok) => server.listen(0, "127.0.0.1", ok));
  const launch = () =>
    chromium.launchPersistentContext(path.join(tmp, "profile"), {
      channel: "chromium",
      headless: true,
      viewport: { width: 1040, height: 760 },
      executablePath:
        process.env.WEBREADER_CHROMIUM || chromium.executablePath(),
      args: [
        "--window-size=1040,760",
        `--disable-extensions-except=${ext}`,
        `--load-extension=${ext}`,
        "--disable-background-networking",
        "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
      ],
    });
  ctx = await launch();
  const findWorker = async () =>
    ctx.serviceWorkers().find((w) => w.url().endsWith("/worker.js")) ??
    (await ctx.waitForEvent("serviceworker", {
      predicate: (w) => w.url().endsWith("/worker.js"),
      timeout: 10000,
    }));
  const initialWorker = await findWorker();
  ctx.setDefaultTimeout(7500);
  const settingsURL = new URL("settings.html", initialWorker.url()).href;
  let options = await ctx.newPage();
  await options.goto(settingsURL);
  await options.locator("#settings").waitFor();
  const origin = `http://127.0.0.1:${server.address().port}`;
  assert.equal(await options.locator("#base").inputValue(), "");
  assert.equal(await options.locator("#search").inputValue(), "off");
  await options.locator("#base").fill(`${origin}/v1`);
  await options.locator("#model").fill("fixture-model");
  await options.locator("#key").fill("dummy");
  await options.locator("#search").selectOption("searxng");
  await options.locator("#searchUrl").fill(`${origin}/search`);
  await options.getByRole("button", { name: "Save settings" }).click();
  await options.getByText("Settings saved.").waitFor();
  assert.equal(modelPosts + searchPosts, 0, "save sends no probe");
  await options.reload();
  await options.locator('#key[placeholder^="Saved here"]').waitFor();
  assert.equal(await options.locator("#key").inputValue(), "");
  await ctx.close();
  ctx = await launch();
  const worker = await findWorker();
  ctx.setDefaultTimeout(7000);
  await worker.evaluate(() => {
    globalThis.calls = [];
    const original = fetch.bind(globalThis);
    globalThis.fetch = (url, o) => {
      if (new URL(url).hostname !== "127.0.0.1")
        throw Error("Unexpected external destination in fixture");
      calls.push({
        url,
        b: url.endsWith("/search") ? null : JSON.parse(o.body),
      });
      return original(url, o);
    };
  });
  options = await ctx.newPage();
  await options.goto(settingsURL);
  await options.locator('#key[placeholder^="Saved here"]').waitFor();
  assert.equal(await options.locator("#key").inputValue(), "");
  // The real requests below must use the stored key, without re-entry.
  assert.deepEqual(
    await worker.evaluate(() => chrome.scripting.getRegisteredContentScripts()),
    [],
    "a service host grant is not a reading-site grant",
  );
  await worker.evaluate(() =>
    chrome.scripting.registerContentScripts([
      {
        id: "reader-fixture",
        matches: ["http://127.0.0.1/*"],
        js: ["content.js"],
        runAt: "document_idle",
      },
    ]),
  );
  const page = await ctx.newPage();
  await page.goto(`http://127.0.0.1:${server.address().port}/article`);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("DOM.enable");
  async function shadow() {
    const { root } = await cdp.send("DOM.getDocument", {
      depth: -1,
      pierce: true,
    });
    function find(n) {
      if (
        n.shadowRoots?.some((r) =>
          r.children?.some((c) => c.attributes?.includes("bar")),
        )
      )
        return n.shadowRoots[0];
      for (const c of n.children ?? []) {
        const r = find(c);
        if (r) return r;
      }
    }
    const r = find(root);
    if (!r) return;
    return (
      await cdp.send("DOM.resolveNode", { backendNodeId: r.backendNodeId })
    ).object.objectId;
  }
  async function ui(selector, text) {
    const id = await shadow();
    if (!id) return null;
    return (
      await cdp.send("Runtime.callFunctionOn", {
        objectId: id,
        functionDeclaration: `function(selector,text){const e=[...this.querySelectorAll(selector)].find(e=>e.getClientRects().length&&(!text||e.textContent===text)); if(!e)return null;const b=e.getBoundingClientRect();return {text:e.textContent,x:b.x+b.width/2,y:b.y+b.height/2};}`,
        arguments: [{ value: selector }, { value: text ?? "" }],
        returnByValue: true,
      })
    ).result.value;
  }
  const wait = async (fn, label) => {
    for (let i = 0; i < 100; i++) {
      const r = await fn();
      if (r) return r;
      await new Promise((ok) => setTimeout(ok, 50));
    }
    const id = await shadow();
    const state = id
      ? (
          await cdp.send("Runtime.callFunctionOn", {
            objectId: id,
            functionDeclaration:
              'function(){return this.querySelector(".panel")?.innerText}',
            returnByValue: true,
          })
        ).result.value
      : null;
    throw Error(
      `Timeout: ${label}; UI=${state}; synthetic calls=${await worker.evaluate(() => calls.length)}`,
    );
  };
  const click = async (sel, str) => {
    const p = await wait(() => ui(sel, str), str ?? sel);
    await page.mouse.click(p.x, p.y);
  };
  const select = (selector = "#passage") =>
    page.evaluate((selector) => {
      const r = document.createRange();
      r.selectNodeContents(document.querySelector(selector));
      const s = getSelection();
      s.removeAllRanges();
      s.addRange(r);
    }, selector);
  await page.evaluate(() => scrollTo(0, 0));
  await select();
  await click("button", "Add note");
  await click('.editor [aria-label="Highlight pink"]');
  await page.keyboard.type("A note");
  await page.keyboard.press("Meta+Enter");
  await wait(
    () => page.evaluate(() => CSS.highlights.get("webreader-pink")?.size),
    "save plain note",
  );
  assert.equal(await worker.evaluate(() => calls.length), 0);
  async function edit(text) {
    await page.evaluate(() => getSelection().removeAllRanges());
    const rect = await page.locator("#passage").evaluate((n) => {
      const r = new Range();
      r.selectNodeContents(n);
      const b = r.getBoundingClientRect();
      return { x: b.x + 6, y: b.y + b.height / 2 };
    });
    await page.mouse.click(rect.x, rect.y);
    await wait(() => ui("textarea"), "edit");
    await page.keyboard.press("Home");
    await page.keyboard.press("Shift+End");
    await page.keyboard.type(text);
    await page.mouse.click(680, 360); // outside editor saves; no second submission
  }
  await edit("Why blue?");
  await wait(() => worker.evaluate(() => calls.length === 1), "article model");
  assert.equal(await ui("button", "Discussion"), null);
  assert.equal(await ui("p", "Article-only answer"), null);
  await select("#passage + p");
  await click("button", "Add note");
  await page.keyboard.type("What about the second passage?");
  await page.keyboard.press("Meta+Enter");
  await wait(
    () => worker.evaluate(() => calls.length === 2),
    "second passage question",
  );
  const attach = async () => {
    await cdp.send("Runtime.callFunctionOn", {
      objectId: await shadow(),
      functionDeclaration: "function(){globalThis.fixtureReaderShadow=this;}",
    });
  };
  await attach();
  const panel = page.locator("fixturePanel=.panel");
  assert.equal(await panel.count(), 0);
  const bodyWidth = () =>
    page.evaluate(() => document.body.getBoundingClientRect().width);
  const before = await bodyWidth();
  await page.evaluate(() =>
    scrollTo(0, document.scrollingElement.scrollHeight),
  );
  await click("button", "Discussion");
  const passages = panel.locator("main section");
  const toggle = (n) => passages.nth(n).locator("details.passage > summary");
  async function expectFolded() {
    await toggle(1).waitFor();
    assert.deepEqual(
      await panel
        .locator("details.passage")
        .evaluateAll((gs) => gs.map((g) => g.open)),
      [false, false],
    );
    assert.equal(
      await panel.getByRole("button", { name: "Reply", exact: true }).count(),
      0,
    );
  }
  await expectFolded();
  assert.equal((await panel.boundingBox()).width, 385);
  await page.setViewportSize({ width: 1600, height: 760 });
  assert.equal(
    (await panel.boundingBox()).width,
    385,
    "wide windows retain the original overlay width",
  );
  await page.setViewportSize({ width: 1040, height: 760 });
  await toggle(0).click();
  assert.equal(
    await passages
      .nth(1)
      .locator("details.passage")
      .evaluate((g) => g.open),
    false,
  );
  await toggle(1).click();
  // Reopening the panel on the same page resets the view, not the saved turns.
  await panel.getByRole("button", { name: "Close", exact: true }).click();
  await click("button", "Discussion");
  await expectFolded();
  await toggle(0).click();
  await toggle(1).click();
  await panel
    .getByText("Article-only answer", { exact: true })
    .nth(1)
    .waitFor();
  assert.equal(await panel.locator("main li").first().textContent(), "Item");
  assert.equal(await panel.locator("main img, main b").count(), 0);
  const action = (name) => panel.getByRole("button", { name, exact: true });
  const scroller = panel.locator("main");
  const reply = (n) =>
    passages.nth(n).getByRole("button", { name: "Reply", exact: true });
  const inline = reply(0).first(),
    sticky = reply(1).first();
  const metrics = (b) =>
    b.evaluate((el) => {
      const r = el.getBoundingClientRect(),
        c = el.parentElement.parentElement.getBoundingClientRect();
      const m = el.closest("main"),
        v = m.getBoundingClientRect(),
        atEnd = Math.abs(r.bottom - c.bottom) < 2;
      return {
        atEnd,
        atEdge: !atEnd && Math.abs(r.bottom - v.bottom) < 1,
        hit:
          r.top >= v.top &&
          r.bottom <= v.bottom + 1 &&
          el
            .getRootNode()
            .elementFromPoint(r.left + r.width / 2, r.top + r.height / 2) ===
            el,
      };
    });
  // Measure what the reader sees, independent of the scroll container's CSS padding.
  const checkFlushEdges = async () => {
    await scroller.evaluate((m) => {
      m.scrollTop = 160;
    }); // inside the first long answer
    const gaps = await panel.evaluate((p) => ({
      aboveQuestion:
        p.querySelector(".passage > summary").getBoundingClientRect().top -
        p.querySelector("header").getBoundingClientRect().bottom,
      belowReply:
        p.getBoundingClientRect().bottom -
        p.querySelector(".reply-action").getBoundingClientRect().bottom,
    }));
    assert.deepEqual(gaps, { aboveQuestion: 0, belowReply: 0 });
  };
  assert.equal(await action("Reply").count(), 2);
  await checkFlushEdges();
  assert.equal(await panel.locator("footer").isVisible(), false);
  assert.deepEqual(await metrics(inline), {
    atEnd: false,
    atEdge: true,
    hit: true,
  });
  assert.equal(
    (await metrics(sticky)).hit,
    false,
    "wholly offscreen passage does not float",
  );
  assert.ok(
    await inline.evaluate(
      (b) =>
        Math.abs(b.offsetWidth - b.parentElement.parentElement.clientWidth) < 2,
    ),
    "Reply occupies the answer row",
  );
  const pinnedHeading = (n) =>
    toggle(n).evaluate((s) => {
      const m = s.closest("main"),
        r = s.getBoundingClientRect(),
        v = m.getBoundingClientRect();
      return (
        Math.abs(r.top - v.top) < 1 &&
        s.contains(
          s
            .getRootNode()
            .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2),
        )
      );
    });
  await toggle(0).click();
  assert.equal(await inline.isVisible(), false);
  assert.equal(await toggle(0).innerText(), "Why blue?");
  assert.equal(await sticky.isVisible(), true);
  await toggle(0).press("Enter");
  await inline.waitFor();
  // Show the tail of the first passage and the start of the second long answer together.
  const showBoundary = () =>
    passages.nth(1).evaluate((s) => {
      const m = s.closest("main");
      m.scrollTop +=
        s.getBoundingClientRect().top -
        m.getBoundingClientRect().top -
        m.clientHeight / 2;
    });
  await showBoundary();
  assert.equal(
    await pinnedHeading(0),
    true,
    "current question sticks to the top",
  );
  assert.equal(await pinnedHeading(1), false);
  assert.deepEqual(await metrics(inline), {
    atEnd: true,
    atEdge: false,
    hit: true,
  });
  assert.deepEqual(await metrics(sticky), {
    atEnd: false,
    atEdge: true,
    hit: true,
  });
  await scroller.evaluate((m) => (m.scrollTop = m.scrollHeight));
  assert.equal(
    await pinnedHeading(1),
    true,
    "next passage takes over the sticky header",
  );
  assert.deepEqual(await metrics(sticky), {
    atEnd: true,
    atEdge: false,
    hit: true,
  });
  for (const name of ["Export .md", "Close"])
    assert.ok(
      await action(name).evaluate((b) => {
        const r = b.getBoundingClientRect();
        return (
          b
            .getRootNode()
            .elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b
        );
      }),
    );
  const divider = panel.getByRole("separator");
  const side = await panel.boundingBox(),
    body = await page.locator("body").boundingBox();
  assert.ok(
    body.x + body.width <= side.x &&
      side.x + side.width === 1040 &&
      side.width >= 280,
  );
  const handle = await divider.boundingBox(),
    x = handle.x + handle.width / 2,
    y = handle.y + handle.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x - 95, y, { steps: 8 });
  await page.mouse.up();
  assert.ok((await panel.boundingBox()).width - side.width >= 94);
  const articleWidth = await bodyWidth();
  await page.setViewportSize({ width: 620, height: 760 });
  await wait(
    async () =>
      (await divider.getAttribute("aria-orientation")) === "horizontal",
    "stacked article",
  );
  const stacked = await panel.boundingBox(),
    upper = await page.locator("body").boundingBox();
  assert.ok(
    upper.y + upper.height <= stacked.y &&
      stacked.width === 620 &&
      stacked.height >= 140,
  );
  await checkFlushEdges();
  await divider.focus();
  await page.keyboard.press("ArrowUp");
  assert.equal((await panel.boundingBox()).height - stacked.height, 24);
  await page.setViewportSize({ width: 1040, height: 760 });
  await wait(
    async () => (await bodyWidth()) === articleWidth,
    "restore preferred width",
  );
  assert.equal(await panel.locator("footer").isVisible(), false);
  const exported = page.waitForEvent("download");
  await action("Export .md").click();
  const dl = await exported;
  assert.match(dl.suggestedFilename(), /Fixture.*\.md$/);
  const doc = await readFile(await dl.path(), "utf8");
  assert.match(doc, /Why blue\?/);
  assert.match(doc, /\*\*Article-only answer\*\*/);
  // Use an origin-private directory handle in place of the OS picker; verify the same IDB/worker write path.
  await options.evaluate(() => {
    window.showDirectoryPicker = async () => {
      const dir = await navigator.storage.getDirectory();
      return dir.getDirectoryHandle("test-exports", { create: true });
    };
  });
  await options.locator("#chooseFolder").click();
  await options.getByText("Selected: test-exports").waitFor();
  await options.getByRole("button", { name: "Save settings" }).click();
  await options.getByText("Settings saved.").waitFor();
  await options.reload();
  await options.getByText("Selected: test-exports").waitFor();
  await action("Export .md").click();
  await panel.getByRole("status").getByText("Saved to test-exports.").waitFor();
  const saved = await options.evaluate(async () => {
    const dir = await (
      await navigator.storage.getDirectory()
    ).getDirectoryHandle("test-exports");
    for await (const f of dir.values()) return (await f.getFile()).text();
  });
  assert.equal(saved, doc);
  await passages.first().getByRole("button", { name: "Go to passage" }).click();
  const passageY = await page
    .locator("#passage")
    .evaluate((n) => n.getBoundingClientRect().top);
  assert.ok(passageY >= 0 && passageY < 760);
  const heading = (name) =>
    panel.getByRole("heading", { name, level: 1, exact: true });
  await heading("Thread").waitFor();
  assert.equal(await passages.count(), 1);
  assert.equal(await toggle(0).innerText(), "Why blue?");
  await action("← All questions").click();
  await heading("Discussion").waitFor();
  await showBoundary();
  await inline.click(); // Click the earlier inline action while a later passage's Reply is pinned.
  await passages
    .first()
    .getByLabel("Reply to answer")
    .fill("Look this up for me");
  assert.equal(await heading("Discussion").isVisible(), true);
  assert.equal(
    await passages.count(),
    2,
    "inline reply leaves other passages in the channel",
  );
  await passages.nth(1).getByRole("button", { name: "Go to passage" }).click();
  await heading("Thread").waitFor();
  assert.equal(
    await panel.getByLabel("Reply to answer").count(),
    0,
    "a draft does not follow the reader into another passage",
  );
  await action("← All questions").click();
  await heading("Discussion").waitFor();
  assert.equal(
    await passages.first().getByLabel("Reply to answer").inputValue(),
    "Look this up for me",
  );
  assert.equal(
    await worker.evaluate(() => calls.length),
    2,
    "navigation and drafting do not submit a reply",
  );
  await action("Send reply").click();
  await panel.getByText("External evidence [1]", { exact: true }).waitFor();
  await panel.getByRole("link", { name: "External source" }).waitFor();
  assert.equal(await worker.evaluate(() => calls.length), 5);
  assert.equal(await passages.count(), 2);
  await passages
    .first()
    .getByText("Look this up for me", { exact: true })
    .waitFor();
  await passages.first().getByRole("button", { name: "Go to passage" }).click();
  await heading("Thread").waitFor();
  // Both answers end within the viewport; neither needs a floating duplicate.
  await scroller.evaluate((n) => (n.scrollTop = n.scrollHeight));
  const shortReply = reply(0).nth(1);
  assert.deepEqual(await metrics(shortReply), {
    atEnd: true,
    atEdge: false,
    hit: true,
  });
  assert.equal((await metrics(inline)).hit, true);
  assert.equal(await action("Reply").count(), 2);
  await shortReply.click();
  await panel.getByLabel("Reply to answer").fill("Pinned follow-up");
  await toggle(0).click();
  await panel.getByLabel("Reply to answer").waitFor({ state: "hidden" });
  await toggle(0).click();
  assert.equal(
    await panel.getByLabel("Reply to answer").inputValue(),
    "Pinned follow-up",
  );
  await scroller.evaluate((n) => (n.scrollTop = 0));
  await action("Send reply").click();
  await wait(
    () => worker.evaluate(() => calls.length === 6),
    "pinned follow-up",
  );
  // No new search; the selected turn, not the current scroll position, is in the request.
  const last = await worker.evaluate(
    () => calls.at(-1).b.messages.at(-1).content,
  );
  assert.match(
    JSON.stringify(JSON.parse(last.split("\n\n").at(-1)).replyTo),
    /External evidence/,
  );
  assert.equal(
    await heading("Thread").isVisible(),
    true,
    "Reply also stays inside an already focused thread",
  );
  await action("Close").click();
  assert.equal(await panel.count(), 0);
  assert.equal(await bodyWidth(), before);
  assert.ok(
    Math.abs((await page.locator("#passage").boundingBox()).y - passageY) < 32,
  );
  assert.equal(await ui("button", "Discussion"), null);
  await page.reload();
  await wait(
    () => page.evaluate(() => CSS.highlights.get("webreader-pink")?.size),
    "persisted pink anchor",
  );
  assert.equal(await ui("p", "External evidence [1]"), null);
  assert.equal(await worker.evaluate(() => calls.length), 6);
  // Navigating with a panel open must disconnect the previous document; no persisted unlock.
  await page.evaluate(() =>
    scrollTo(0, document.scrollingElement.scrollHeight),
  );
  await click("button", "Discussion");
  await attach();
  await expectFolded();
  await toggle(0).click();
  await toggle(1).click();
  await panel.getByText("External evidence [1]", { exact: true }).waitFor();
  // Select the second passage's sticky button. The editor must bind to its own answer.
  await showBoundary();
  assert.deepEqual(await metrics(sticky), {
    atEnd: false,
    atEdge: true,
    hit: true,
  });
  // Collapse the unrelated first passage; a Thread round trip must preserve that choice.
  await toggle(0).click();
  await sticky.click();
  await panel.getByLabel("Reply to answer").fill("Reply to the second passage");
  await scroller.evaluate((n) => (n.scrollTop = n.scrollHeight));
  await action("Send reply").click();
  await wait(
    () => worker.evaluate(() => calls.length === 7),
    "second passage sticky reply",
  );
  await panel
    .getByText("Reply to the second passage", { exact: true })
    .waitFor();
  assert.equal(await heading("Discussion").isVisible(), true);
  assert.equal(await passages.count(), 2);
  await passages.nth(1).getByRole("button", { name: "Go to passage" }).click();
  await heading("Thread").waitFor();
  assert.equal(await toggle(0).innerText(), "What about the second passage?");
  await panel
    .getByText("Reply to the second passage", { exact: true })
    .waitFor();
  await action("← All questions").click();
  await toggle(1).waitFor();
  assert.equal(await inline.isVisible(), false);
  assert.equal(await sticky.isVisible(), true);
  await page.goto(new URL("/second", page.url()).href);
  assert.equal(await ui(".panel"), null, "navigation clears old answers");
  assert.equal(await worker.evaluate(() => calls.length), 7);
  // An ordinary clean browser shutdown, not just a page reload. Read via the extension's store.
  const url = new URL("/article", page.url()).href,
    extensionURL = worker.url();
  await ctx.close();
  ctx = await launch();
  const dbPage = await ctx.newPage();
  ctx.setDefaultTimeout(7500);
  await dbPage.goto(new URL("settings.html", extensionURL).href);
  await dbPage.locator("#settings").waitFor();
  const savedTurns = await dbPage.evaluate(async (url) => {
    const r = indexedDB.open("webReader", 1);
    const db = await new Promise((ok) => {
      r.onsuccess = () => ok(r.result);
    });
    const q = db.transaction("articles").objectStore("articles").get(url);
    return new Promise((ok) => {
      q.onsuccess = () =>
        ok(q.result?.turns.map((t) => [t.status, t.answer, t.replyTo, t.seq]));
    });
  }, url);
  assert.equal(savedTurns.length, 5);
  assert.equal(modelPosts, 6);
  assert.equal(searchPosts, 1);
  async function storedCredential() {
    return dbPage.evaluate(async () => {
      const r = indexedDB.open("webReader", 1);
      const db = await new Promise((ok) => { r.onsuccess = () => ok(r.result); });
      const q = db.transaction("settings").objectStore("settings").get("credential");
      const row = await new Promise((ok) => { q.onsuccess = () => ok(q.result); });
      db.close();
      return row && [row.base, row.wrappingKey.extractable, row.ciphertext.byteLength > 16];
    });
  }
  assert.deepEqual(await storedCredential(), [origin + "/v1", false, true]);
  assert.equal(await dbPage.locator("#base").inputValue(), `${origin}/v1`);
  assert.equal(savedTurns[2][2], savedTurns[0][3], "earlier inline Reply");
  assert.equal(
    savedTurns[3][2],
    savedTurns[2][3],
    "short follow-up inline Reply",
  );
  assert.equal(
    savedTurns[4][2],
    savedTurns[1][3],
    "second passage sticky Reply",
  );
  assert.ok(savedTurns.every((t) => t[0] === "answered"));
  assert.equal(savedTurns[2][1], "External evidence [1]");
  assert.equal(
    await dbPage.evaluate(() =>
      chrome.permissions.contains({ origins: ["https://genai.arizona.edu/*"] }),
    ),
    false,
  );
  const disconnect = async () => {
    // The disposable manifest makes loopback required. Chrome cannot release
    // it like the optional grant in production, so record the attempted removal.
    await dbPage.evaluate(() => {
      globalThis.released = [];
      chrome.permissions.remove = async ({ origins }) => {
        released.push(...origins);
        return true;
      };
    });
    await dbPage.locator("#forget").click();
    await dbPage.locator("#status:not(:empty)").waitFor({timeout: 3000});
    assert.equal(await dbPage.locator("#status").innerText(), "Model disconnected. Notes are unchanged.");
    assert.ok(await dbPage.evaluate(() =>
      released.every(origin => origin === "http://127.0.0.1/*")));
    await dbPage.reload();
    assert.equal(await storedCredential(), undefined);
    assert.equal(await dbPage.locator("#base").inputValue(), "");
  };
  await disconnect();
  // Only this temp profile: simulate a pre-upgrade settings row without granting/contacting either UA host.
  await dbPage.evaluate(async () => {
    const r = indexedDB.open("webReader", 1);
    const db = await new Promise((ok) => {
      r.onsuccess = () => ok(r.result);
    });
    const tx = db.transaction("settings", "readwrite"),
      store = tx.objectStore("settings");
    store.delete("preferences");
    store.put(
      { key: "legacy-test-only", search: true, effort: "medium" },
      "ua",
    );
    await new Promise((ok) => {
      tx.oncomplete = ok;
    });
    db.close();
  });
  await dbPage.reload();
  await dbPage.locator("#legacy").waitFor();
  assert.equal(await dbPage.locator("#base").inputValue(), "");
  await dbPage.locator("#advanced summary").click();
  await dbPage.locator("#personal").click();
  assert.equal(await dbPage.locator("#key").inputValue(), "");
  assert.equal(await dbPage.locator("#effort").inputValue(), "medium");
  assert.equal(await dbPage.locator("#search").inputValue(), "ua");
  await dbPage.evaluate(() => {
    globalThis.grants = [];
    chrome.permissions.request = async ({ origins }) => {
      grants.push(origins);
      return grants.length > 1;
    };
  }); // stand-in for native denial/approval; cannot actually grant access
  await dbPage.getByRole("button", { name: "Save settings" }).click();
  await dbPage
    .getByText("Host permission not granted. No change saved.")
    .waitFor();
  assert.equal(await storedCredential(), undefined);
  await dbPage.getByRole("button", { name: "Save settings" }).click();
  await dbPage.getByText("Settings saved.").waitFor();
  assert.deepEqual(await dbPage.evaluate(() => grants[0].sort()), [
    "https://ai-assistant.responsibleai.arizona.edu/*",
    "https://genai.arizona.edu/*",
  ]);
  assert.deepEqual(await storedCredential(), [
    "https://ai-assistant.responsibleai.arizona.edu/v1", false, true,
  ]);
  assert.equal(
    await dbPage.evaluate(async () => {
      const r = indexedDB.open("webReader", 1);
      const db = await new Promise((ok) => {
        r.onsuccess = () => ok(r.result);
      });
      const q = db.transaction("settings").objectStore("settings").getAll();
      return new Promise((ok) => {
        q.onsuccess = () =>
          ok(JSON.stringify(q.result).includes("legacy-test-only"));
      });
    }),
    false,
    "no plaintext legacy key remains after explicit save",
  );
  await dbPage.locator("#base").fill("https://different.example/v1");
  await dbPage.getByRole("button", { name: "Save settings" }).click();
  await dbPage
    .getByText("Enter the key for this endpoint. No change saved.")
    .waitFor();
  assert.equal(
    await dbPage.evaluate(() => grants.length),
    2,
    "never reuse/admit the old key on another base",
  );
  await dbPage.locator("#base").fill(origin + "/different");
  await dbPage.getByRole("button", { name: "Save settings" }).click();
  await dbPage.getByText("Settings saved.").waitFor();
  assert.equal(await storedCredential(), undefined, "switch removes old key");
  assert.equal(searchPosts + modelPosts, 7);
  console.log(
    "Passed: real Chromium MV3 in-page split, drag, stacking, passage/width restoration, sticky questions and full-row Reply, inline drafts, Go to passage thread navigation, exports, quiet gate and restart. Six localhost model requests, one localhost SearXNG request, no UA or live providers.",
  );
} finally {
  await ctx?.close();
  if (server) await new Promise((ok) => server.close(ok));
  await rm(tmp, { recursive: true, force: true });
}
