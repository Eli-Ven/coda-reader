import test from "node:test";
import assert from "node:assert/strict";
import { answer } from "../src/answer.js";
import { fresh, save, history, settle } from "../src/state.js";
const input = {
    question: "Why?",
    article: "A".repeat(15000),
    quote: "A",
    title: "Document",
    history: [],
  },
  cfg = {
    base: "https://ai-assistant.responsibleai.arizona.edu/v1",
    model: "claude-opus-5-5",
    key: "test-only",
    search: "ua",
    effort: "medium",
    checkpoint: true,
  };
const response = (data, status = 200) =>
  new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
const message = (m, u) =>
  response({
    choices: [
      { message: m, finish_reason: m.tool_calls ? "tool_calls" : "stop" },
    ],
    usage: u,
  });
const call = {
  id: "x",
  type: "function",
  function: { name: "web_search", arguments: '{"query":"RFC 9110"}' },
};
test("question and attempt IDs do not enter the reusable document prefix; missing and zero usage differ", async () => {
  const payload = [];
  const fetcher = async (u, o) => {
    payload.push(JSON.parse(o.body));
    return message(
      { content: "answer" },
      payload.length === 2
        ? { prompt_tokens: 100, prompt_tokens_details: { cached_tokens: 0 } }
        : undefined,
    );
  };
  const a = await answer(input, cfg, { fetcher });
  const b = await answer(
    {
      ...input,
      question: "What?",
      quote: "Other",
      history: [{ question: "Why?", answer: "answer" }],
      id: "LOCAL-ID",
    },
    cfg,
    { fetcher },
  );
  assert.equal(a.usage[0].cached, null);
  assert.equal(b.usage[0].cached, 0);
  const prefix = (x) => x.messages[1].content[0].text;
  assert.deepEqual(payload[0].messages[1].content[0].cache_control, {
    type: "ephemeral",
  });
  assert.equal(payload[0].reasoning_effort, "medium");
  assert.ok(prefix(payload[0]).length > 15000);
  assert.equal(prefix(payload[0]), prefix(payload[1]));
  assert.deepEqual(payload[0].tools, payload[1].tools);
  assert.ok(!JSON.stringify(payload[1]).includes("LOCAL-ID"));
});
test("search is optional, bounded, distinct credentials; source links and reported usage survive", async () => {
  const requests = [];
  const fetcher = async (u, o) => {
    requests.push([u, o]);
    if (requests.length === 1) return message({ tool_calls: [call] });
    if (requests.length === 2)
      return response({
        status: true,
        items: [
          {
            title: "RFC",
            link: "https://example.org",
            snippet: "HTTP semantics",
          },
          { link: "javascript:alert(1)" },
        ],
      });
    return message(
      { content: "RFC [1]" },
      { prompt_tokens_details: { cached_tokens: 32 } },
    );
  };
  const result = await answer(input, cfg, { fetcher });
  assert.deepEqual(result.trace, {
    effort: "medium",
    modelCalls: 2,
    searchCalls: 1,
    search: "completed",
  });
  assert.equal(result.sources.length, 1);
  assert.equal(result.usage[1].cached, 32);
  const [[model, first], [search, second], [, third]] = requests;
  assert.equal(new URL(model).host, "ai-assistant.responsibleai.arizona.edu");
  assert.equal(new URL(search).host, "genai.arizona.edu");
  assert.equal(first.credentials, "omit");
  assert.equal(second.credentials, "include");
  assert.equal(second.headers.Authorization, undefined);
  assert.equal(second.redirect, "error");
  assert.deepEqual(JSON.parse(second.body), { queries: ["RFC 9110"] });
  const x = JSON.parse(first.body),
    y = JSON.parse(third.body);
  assert.deepEqual(x.tools, y.tools);
  assert.deepEqual(y.messages.slice(0, 2), x.messages);
  assert.equal(y.tool_choice, "none");
});
test("search disabled or login denied: no automatic fallback/retry", async () => {
  for (const enabled of [false, true]) {
    let calls = 0;
    await assert.rejects(
      answer(
        input,
        { ...cfg, search: enabled ? "ua" : "off" },
        {
          fetcher: async () =>
            ++calls === 1 ? message({ tool_calls: [call] }) : response({}, 401),
        },
      ),
      /External evidence/,
    );
    assert.equal(calls, enabled ? 2 : 1);
  }
});
test("question punctuation only in reader note; duplicate saves and stale answers fenced", () => {
  const page = fresh("url");
  const fields = {
    id: "n",
    rev: 0,
    anchor: { exact: "Why?" },
    text: "note",
    body: "text",
    title: "title",
  };
  save(page, fields);
  assert.equal(page.turns.length, 0);
  save(page, { ...fields, rev: 1, text: "why？" });
  page.turns[0].status = "running";
  save(page, { ...fields, rev: 2, text: "why？" });
  save(page, { ...fields, rev: 2, text: "why？", color: "blue" });
  assert.equal(page.notes[0].color, "blue");
  assert.equal(page.turns[0].status, "running");
  assert.equal(page.turns.length, 1);
  save(page, { ...fields, rev: 2, text: "new?" });
  settle(page, 1, { status: "answered", answer: "late" });
  assert.equal(page.turns[0].status, "superseded");
  assert.equal(page.turns[1].status, "queued");
  assert.throws(
    () => save(page, { ...fields, rev: 1, text: "stale?" }),
    /another tab/,
  );
  assert.deepEqual(history(page, 3), []);
});
