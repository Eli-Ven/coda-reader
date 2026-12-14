import test from "node:test";
import assert from "node:assert/strict";
import {
  connection,
  keyFor,
  routeId,
  checkRoute,
  serviceOrigins,
  university,
} from "../src/connection.js";
import { answer } from "../src/answer.js";
const generic = { base: "https://model.example/proxy/v1/", model: "my-model" };
const input = {
  article: "public story",
  title: "fixture",
  quote: "story",
  question: "Why?",
  history: [],
};
const result = () =>
  Response.json({
    choices: [{ finish_reason: "stop", message: { content: "answer" } }],
  });

test("no implicit destination; URL policy covers both services; only explicit UA uses UA cookies", () => {
  assert.throws(() => connection({}), /base URL/);
  for (const base of [
    "file:///test",
    "http://remote.example",
    "https://*/v1",
    "https://*.example.org/v1",
    "https://id@model.example/v1",
    "https://example.test/?key=no",
    "https://example.test/#a",
    "http://localhost.not-localhost/v1",
    "https://example.test/v1/chat/completions",
  ]) {
    assert.throws(() => connection({ ...generic, base }));
  }
  assert.throws(() =>
    connection({
      ...generic,
      search: "searxng",
      searchUrl: "https://user:pass@example.org/search",
    }),
  );
  assert.throws(() =>
    connection({ ...generic, search: "ua", searchUrl: university.searchUrl }),
  );
  const c = connection({
    ...university,
    search: "ua",
    searchUrl: "https://untrusted.example",
  });
  assert.equal(c.searchUrl, university.searchUrl);
  assert.deepEqual(serviceOrigins(connection(generic)), [
    "https://model.example/*",
  ]);
});
test("keys bind to the exact model base, not just the host; queued work never moves to another recipient", () => {
  const c = connection(generic),
    other = connection({ ...generic, base: "https://model.example/other/v1" });
  const cred = { base: c.base, key: "fake-for-tests" };
  assert.equal(keyFor(c, cred), cred.key);
  assert.equal(keyFor(other, cred), "");
  assert.doesNotThrow(() => checkRoute(routeId(c), c));
  for (const x of [
    other,
    connection({
      ...generic,
      search: "searxng",
      searchUrl: "https://search.example/search",
    }),
    null,
  ])
    assert.throws(() => checkRoute(routeId(c), x), /No request sent/);
  assert.throws(() => checkRoute(undefined, c), /No request sent/); // pre-upgrade queued turn
});
test("plain OpenAI-compatible requests omit tools, custom cache blocks and reasoning by default", async () => {
  for (const base of [
    generic.base,
    "https://api.openai.com/v1",
    "http://127.0.0.1:12345/v1",
  ]) {
    const c = connection({ ...generic, base }),
      key = c.requiresKey ? "test-session-only" : "";
    const r = await answer(
      input,
      { ...c, key },
      {
        fetcher: (url, opts) => {
          assert.equal(url, `${c.base}/chat/completions`);
          assert.equal(opts.credentials, "omit");
          assert.equal(opts.redirect, "error");
          assert.equal(opts.referrerPolicy, "no-referrer");
          assert.equal(
            opts.headers.Authorization,
            key ? `Bearer ${key}` : undefined,
          );
          const b = JSON.parse(opts.body);
          assert.equal(b.model, generic.model);
          assert.equal(typeof b.messages[1].content, "string");
          assert.equal(
            b.messages[1].content.split("\n\n")[0],
            JSON.stringify({ article: input.article, title: input.title }),
          );
          assert.equal(
            b[
              base.includes("api.openai.com")
                ? "max_completion_tokens"
                : "max_tokens"
            ],
            2500,
          );
          for (const name of ["reasoning_effort", "tools", "cache_control"])
            assert.equal(b[name], undefined);
          return result();
        },
      },
    );
    assert.equal(r.trace.search, "disabled");
    assert.equal(r.trace.effort, "provider default");
  }
  await assert.rejects(
    answer(input, generic, { fetcher: assert.fail }),
    /Enter the API key/,
  );
  await assert.rejects(
    answer(
      input,
      { ...generic, base: "http://localhost:1234/v1", requiresKey: true },
      { fetcher: assert.fail },
    ),
    /Enter the API key/,
  );
});
test("model HTTP errors don't disclose upstream bodies or retry with another provider", async () => {
  let sends = 0;
  await assert.rejects(
    answer(
      input,
      { ...generic, key: "test" },
      {
        fetcher: () => {
          sends++;
          return new Response("private error echoes prompt", { status: 400 });
        },
      },
    ),
    (e) =>
      e.message.includes("HTTP 400") &&
      !e.message.includes("private") &&
      e.trace.modelCalls === 1,
  );
  assert.equal(sends, 1);
});
