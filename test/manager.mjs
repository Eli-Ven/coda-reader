// Optional acceptance against a locally supplied, unmodified Tampermonkey 5.5.1 package.
// New disposable profile; no other user scripts, providers, keys, or real browsing data.
import { chromium } from "playwright";
import { createServer } from "node:http";
import { cp, mkdtemp, readFile, rm } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import assert from "node:assert/strict";
if (!process.env.CODA_TM)
  throw Error(
    "Set CODA_TM to an extracted Tampermonkey extension; this test never downloads or installs into your normal browser.",
  );
process.env.PW_CHROMIUM_ATTACH_TO_OTHER = "1";
const temp = await mkdtemp(path.join(os.tmpdir(), "coda-manager-test-")),
  pkg = path.join(temp, "manager");
let ctx,
  server,
  held,
  calls = 0,
  redirected = 0;
const attempts = [];
const later = (ms) => new Promise((r) => setTimeout(r, ms));
async function until(fn, label) {
  for (let i = 0; i < 100; i++) {
    const v = await fn();
    if (v) return v;
    await later(70);
  }
  throw Error(`Timed out: ${label}`);
}
try {
  await cp(process.env.CODA_TM, pkg, {
    recursive: true,
    filter: (p) => !p.endsWith("/_metadata"),
  });
  server = createServer(async (req, res) => {
    if (req.url === "/coda-reader.user.js") {
      res.writeHead(200, {"Content-Type": "application/javascript; charset=utf-8"});
      return res.end(await readFile("build/userscript/coda-reader.user.js"));
    }
    if (req.url === "/install") {
      res.writeHead(200, { "Content-Type": "text/html" });
      return res.end('<a href="/coda-reader.user.js">Install Coda</a>');
    }
    if (req.url === "/redirect-target") {
      redirected++;
      return res.writeHead(400).end();
    }
    if (req.method === "POST") {
      let body = "";
      for await (const part of req) body += part;
      calls++;
      assert.equal(req.headers.cookie, undefined);
      assert.equal(req.headers.referer, undefined);
      attempts.push({ url: req.url, auth: req.headers.authorization });
      const reply = (x) =>
        res
          .writeHead(200, { "Content-Type": "application/json" })
          .end(JSON.stringify(x));
      if (req.url === "/search") {
        assert.equal(req.headers.authorization, undefined);
        return reply({
          results: [
            {
              title: "Fixture source",
              url: "https://example.org/walk",
              content: "The bridge is upstream.",
            },
          ],
        });
      }
      if (req.url !== "/v1/chat/completions") return res.writeHead(404).end();
      const b = JSON.parse(body);
      assert.equal(b.model, "fixture");
      const text = JSON.parse(
        b.messages[1].content.split("\n\n").at(-1),
      ).question;
      if (text.includes("redirect"))
        return res.writeHead(307, { Location: "/redirect-target" }).end();
      if (text.includes("pending")) {
        held = res;
        return;
      } // close the article after a real POST, before any result
      const tool = text.includes("search") && b.tool_choice === "auto";
      return reply({
        choices: [
          tool
            ? {
                finish_reason: "tool_calls",
                message: {
                  role: "assistant",
                  content: null,
                  tool_calls: [
                    {
                      id: "local-call",
                      type: "function",
                      function: {
                        name: "web_search",
                        arguments: '{"query":"walking map"}',
                      },
                    },
                  ],
                },
              }
            : {
                finish_reason: "stop",
                message: {
                  role: "assistant",
                  content: "**Local manager answer.**",
                },
              },
        ],
      });
    }
    res
      .writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Set-Cookie": "article_fixture=local; SameSite=Lax",
      })
      .end(
        '<title>Coda test</title><article><h1>Review</h1><p id="note">First sentence?</p><p id="q">Second sentence.</p><p id="r">Third sentence.</p><p id="pending">Last sentence.</p>' +
          "<p>The bridge is upstream.</p>".repeat(80) +
          "</article>",
      );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const origin = `http://127.0.0.1:${server.address().port}`;
  const launch = () => chromium.launchPersistentContext(path.join(temp, "profile"), {
    channel: "chromium",
    headless: true,
    viewport: { width: 1040, height: 700 },
    args: [
      `--load-extension=${pkg}`,
      `--disable-extensions-except=${pkg}`,
      "--disable-background-networking",
      "--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1",
    ],
  });
  ctx = await launch();
  ctx.setDefaultTimeout(6500);
  let w =
    ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  const id = new URL(w.url()).host;
  const settings = await ctx.newPage();
  await settings.goto(`chrome://extensions/?id=${id}`);
  const allow = settings.locator("#allow-user-scripts cr-toggle").last();
  if (!(await allow.evaluate((x) => x.checked))) await allow.click();
  const dash = await ctx.newPage();
  await dash.goto(`chrome-extension://${id}/options.html#nav=utils`);
  const download = await ctx.newPage();
  await download.goto(origin + "/install");
  await later(1500);
  await download.getByText("Install Coda").click({ noWaitAfter: true });
  const install = await until(
    () => ctx.pages().find((p) => p.url().includes("/ask.html?")),
    "manager install confirmation",
  );
  await install.locator("input[value=Install]").click();
  let art = await ctx.newPage();
  await art.goto(origin + "/article");
  async function menu(label, dialogs) {
    await later(250);
    await art.bringToFront();
    const tabId = await w.evaluate(
      async () =>
        (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0]
          .id,
    );
    await w.evaluate(() => chrome.action.openPopup());
    const pop = await until(
      () => ctx.pages().find((p) => p.url().endsWith("action.html#" + tabId)),
      "manager popup",
    );
    const sequence = [...dialogs],
      seen = [];
    let err;
    const handler = async (d) => {
      const expected = sequence.shift();
      seen.push(d.message());
      try {
        assert.ok(expected, "unexpected dialog");
        assert.match(d.message(), expected[0]);
        if (expected[1] === null) await d.dismiss();
        else await d.accept(expected[1] ?? "");
      } catch (e) {
        err = e;
        await d.dismiss().catch(() => {});
      }
    };
    art.on("dialog", handler);
    try {
      const action = pop.getByText(`Coda · ${label}`, { exact: true });
      await action.waitFor();
      await action.click().catch((e) => {
        if (!pop.isClosed()) throw e;
      });
      await until(
        () => err || seen.length === dialogs.length,
        "menu callbacks: " + label,
      );
      if (err) throw err;
    } finally {
      art.off("dialog", handler);
      if (!pop.isClosed()) await pop.close();
    }
  }
  await menu("Setup required", [[/5\.5\.1 \/ raw/]]);
  assert.equal(calls, 0);
  console.log("Default raw mode refused.");
  await dash.goto(`chrome-extension://${id}/options.html#nav=settings`);
  const config = dash.locator('select:has(option:text-is("Advanced"))');
  await config.selectOption({ label: "Advanced" });
  const sandbox = dash.locator('select:has(option:text-is("Force DOM"))');
  await sandbox.selectOption({ label: "All" });
  const save = dash
    .locator('input[value="Save"]:enabled, button:text-is("Save"):enabled')
    .filter({ visible: true });
  if (await save.count()) await save.first().click();
  await later(450);
  await art.reload();
  await later(450);
  await menu("Enable / disable on this site", [[/Enable Coda on/]]);
  await menu("Model connection…", [
    [/API base URL/, origin + "/v1"],
    [/Model ID/, "fixture"],
    [/SearXNG/, origin + "/search"],
    [/Save these destinations/],
  ]);
  await menu("API key…", [[/Input is visible/, "synthetic-key"]]);
  await later(250);
  await art.reload();
  await menu("API key…", [[/A key is saved/, null]]);
  await later(400);
  await ctx.close();
  ctx = await launch();
  ctx.setDefaultTimeout(7000);
  w = ctx.serviceWorkers()[0] ?? (await ctx.waitForEvent("serviceworker"));
  assert.equal(new URL(w.url()).host, id);
  const dashboard = await ctx.newPage();
  await dashboard.goto(`chrome-extension://${id}/options.html#nav=dashboard`);
  const row = dashboard.locator("tr").filter({hasText:"Coda · Discuss after reading"}).last();
  await row.waitFor();
  if (await row.locator(".enabler_warning").count()) {
    // Chromium can report --load-extension as a fresh manager install on
    // restart. Reconfirm this same script via the normal installer in place.
    console.log("Manager requested an origin review after reloading unpacked Tampermonkey.");
    const review = await ctx.newPage();
    await review.goto(origin + "/install");
    await review.getByText("Install Coda").click({noWaitAfter: true});
    const prompt = await until(
      () => ctx.pages().find((p) => p.url().includes("/ask.html?")),
      "manager origin review",
    );
    await prompt.getByText("Coda · Discuss after reading", {exact:false}).first().waitFor();
    assert.ok((await prompt.locator("body").innerText()).includes(origin + "/coda-reader.user.js"));
    await prompt.locator('input[value="Reinstall"]').click();
    await later(600);
  }
  art = await ctx.newPage();
  await art.goto(origin + "/article");
  await later(550);
  await art.reload();
  await later(550);
  await menu("API key…", [[/A key is saved/, null]]);
  assert.equal(calls, 0);
  const cdp = await ctx.newCDPSession(art);
  await cdp.send("DOM.enable");
  const find = (n) =>
    n.shadowRoots?.find((r) =>
      r.children?.some((c) => c.attributes?.includes("bar")),
    ) ?? (n.children ?? []).map(find).find(Boolean);
  async function element(selector) {
    const node = find(
      (await cdp.send("DOM.getDocument", { depth: -1, pierce: true })).root,
    );
    if (!node) return;
    const { object } = await cdp.send("DOM.resolveNode", {
      backendNodeId: node.backendNodeId,
    });
    return (
      await cdp.send("Runtime.callFunctionOn", {
        objectId: object.objectId,
        functionDeclaration:
          "function(s){const e=this.querySelector(s);if(!e||!e.getClientRects().length)return null;const b=e.getBoundingClientRect();return {x:b.x+b.width/2,y:b.y+b.height/2,text:e.textContent}}",
        arguments: [{ value: selector }],
        returnByValue: true,
      })
    ).result.value;
  }
  async function click(sel) {
    const p = await until(() => element(sel), sel);
    await art.mouse.click(p.x, p.y);
  }
  async function note(sel, text) {
    await art.locator(sel).scrollIntoViewIfNeeded();
    await art.evaluate((s) => {
      const r = new Range();
      r.selectNodeContents(document.querySelector(s));
      getSelection().removeAllRanges();
      getSelection().addRange(r);
    }, sel);
    await click(".bar > button");
    await art.keyboard.insertText(text);
    await art.keyboard.press("Control+Enter");
    await until(async () => !(await element(".editor")), "note saved");
  }
  await note("#note", "Plain note");
  assert.equal(calls, 0);
  await note("#q", "Can you search?");
  await until(() => calls === 3, "two model requests plus search");
  assert.deepEqual(attempts, [
    { url: "/v1/chat/completions", auth: "Bearer synthetic-key" },
    { url: "/search", auth: undefined },
    { url: "/v1/chat/completions", auth: "Bearer synthetic-key" },
  ]);
  assert.ok(!(await element(".panel")), "no premature answer");
  const other = await ctx.newPage();
  await other.goto(art.url());
  await later(400);
  const second = await ctx.newCDPSession(other);
  await second.send("DOM.enable");
  assert.equal(
    find(
      (await second.send("DOM.getDocument", { depth: -1, pierce: true })).root,
    ),
    undefined,
    "second writer excluded",
  );
  await other.close();
  await note("#r", "Please redirect?");
  await until(() => calls === 4, "one rejected redirect");
  await note("#pending", "Leave this pending?");
  await until(() => held, "dispatched attempt");
  const old = art.url();
  await art.goto(origin + "/other");
  held.end();
  await art.goto(old);
  await art.evaluate(() => scrollTo(0, document.scrollingElement.scrollHeight));
  await click(".end");
  await click("details.passage > summary");
  await until(
    async () => (await element(".turn-actions button"))?.text === "Reply",
    "answer restored",
  );
  await click("section:nth-of-type(3) summary");
  await until(
    async () =>
      (await element("section:nth-of-type(3) details > div p"))?.text.includes(
        "interrupted",
      ),
    "interruption remains a manual retry",
  );
  assert.equal(calls, 5);
  assert.equal(redirected, 0, "never deliver the redirected request");
  await art.goto(origin + "/clear");
  await menu("API key…", [[/A key is saved/, ""]]);
  await later(200);
  await art.reload();
  await menu("API key…", [[/Enter a key to save/, null]]);
  await note("#note", "Keyless local request?");
  await until(() => calls === 6, "keyless request after erase");
  assert.equal(attempts.at(-1).auth, undefined);
  await menu("API key…", [[/Enter a key to save/, "replacement-fixture"]]);
  await menu("Model connection…", [
    [/API base URL/, origin + "/other-base"],
    [/Model ID/, "fixture"],
    [/SearXNG/, ""],
    [/Save these destinations/],
  ]);
  await menu("API key…", [[/Enter a key to save/, null]]);
  await menu("API key…", [[/Enter a key to save/, "other-fixture"]]);
  await menu("Model connection…", [
    [/API base URL/, origin + "/v1"],
    [/Model ID/, "fixture"],
    [/SearXNG/, ""],
    [/Save these destinations/],
  ]);
  await menu("API key…", [[/Enter a key to save/, null]]);
  await menu("API key…", [[/Enter a key to save/, "disconnect-fixture"]]);
  await menu("Model connection…", [[/API base URL/, ""], [/Disconnect the model/]]);
  await art.reload();
  await menu("API key…", [[/Set the model connection first/]]);
  assert.equal(calls, 6);
  console.log(
    "Passed real Tampermonkey import, sandbox refusal/opt-in, menu settings, note vs question, optional cookie-free search, isolated key, duplicate tab, stopped redirect, interrupted-tab no replay and persisted discussion. Key survived reload and restart, then erased on clear, switch and disconnect. Six localhost requests.",
  );
} finally {
  await ctx?.close();
  if (server) await new Promise((r) => server.close(r));
  await rm(temp, { recursive: true, force: true });
}
