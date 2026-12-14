import { answer } from "../src/answer.js";
import test from "node:test";
import assert from "node:assert/strict";
const input = {
    article: "public article",
    question: "why?",
    quote: "public",
    history: [],
    title: "",
  },
  cfg = {
    base: "https://model.example/v1",
    model: "reader",
    key: "test",
    search: "searxng",
    searchUrl: "https://search.example/search",
  },
  call = {
    type: "function",
    id: "x",
    function: { name: "web_search", arguments: '{"query":"test"}' },
  };
const msg = (calls) =>
  Response.json({
    choices: [{ message: { tool_calls: calls }, finish_reason: "tool_calls" }],
  });
for (const [name, steps] of Object.entries({
  http: [() => Response.json({}, { status: 429 })],
  malformed: [
    () =>
      msg([{ ...call, function: { ...call.function, arguments: "bad json" } }]),
  ],
  multiple: [() => msg([call, call])],
  repeat: [
    () => msg([call]),
    () => Response.json({ results: [{ url: "https://example.org" }] }),
    () => msg([call]),
  ],
}))
  test(`no extra request on ${name}`, async () => {
    let n = 0;
    await assert.rejects(
      answer(input, cfg, { fetcher: () => steps[n++]() }),
      (e) => e.trace.modelCalls < 3 && e.trace.searchCalls < 2,
    );
    assert.equal(n, steps.length);
  });
test("disabled search is not advertised; diagnostics distinguish disabled and not selected", async () => {
  for (const search of [false, true]) {
    const r = await answer(
      input,
      { ...cfg, search: search ? "searxng" : "off", effort: "low" },
      {
        fetcher: (_, o) => {
          const b = JSON.parse(o.body);
          assert.equal(!!b.tools, search);
          assert.equal(b.reasoning_effort, "low");
          return Response.json({
            choices: [{ finish_reason: "stop", message: { content: "OK" } }],
            usage: {
              prompt_tokens_details: {
                cached_tokens: 0,
                cache_write_tokens: 4100,
              },
            },
          });
        },
      },
    );
    assert.equal(r.trace.search, search ? "not-requested" : "disabled");
    assert.equal(r.usage[0].written, 4100);
  }
});
