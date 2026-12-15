// Optional store reviewer fixture. Node.js 20+; no npm install, secret, model, external access or saved request bodies.
// Run: node review-endpoint.mjs    Stop: Ctrl+C. Do not expose or proxy this service publicly.
import { createServer } from "node:http";
const port = 43177,
  host = "127.0.0.1",
  origin = `http://${host}:${port}`;
const paragraphs = [
  "The bakery and the library are both five hundred metres from a street corner on a map.",
  "The library is across a river. The nearest pedestrian bridge is upstream. The bakery is on the same bank as the starting point.",
  "To trace a walk, start at the same corner and follow streets and crossings to the door. Do not draw a straight line across the river.",
  "The radius of a circle measures a straight line. A ten-minute walking map measures routes along connected paths instead.",
];
const html = `<!doctype html><meta charset="utf-8"><title>Walking to the library · Coda review fixture</title><style>body{max-width:40rem;margin:3rem auto;padding:0 1rem;font:21px/1.65 Georgia,serif;color:#26382f}section{min-height:32vh}small{font:15px system-ui}</style><article><small>Prepared reviewer fixture · local data only</small><h1>Walking to the library</h1>${paragraphs.map((p, i) => `<section><h2>${["The two distances", "The river", "Tracing the route", "Which map?"][i]}</h2><p>${p}</p></section>`).join("")}<p>End of the article.</p></article>`;
const server = createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  if (req.headers.host !== `${host}:${port}` || req.headers.authorization)
    return res.writeHead(403).end("Use loopback with no key.");
  const json = (code, v) =>
    res
      .writeHead(code, { "Content-Type": "application/json" })
      .end(JSON.stringify(v));
  if (req.method === "GET" && req.url === "/article")
    return res
      .writeHead(200, { "Content-Type": "text/html; charset=utf-8" })
      .end(html);
  if (
    req.method !== "POST" ||
    !["/search", "/v1/chat/completions"].includes(req.url)
  )
    return res.writeHead(404).end();
  try {
    let body = "";
    for await (const b of req) {
      body += b;
      if (body.length > 500000) return res.writeHead(413).end();
    }
    if (req.url === "/search")
      return json(200, {
        results: [
          {
            url: origin + "/article",
            title: "Walking to the library (prepared fixture)",
            content: paragraphs[1],
          },
        ],
      });
    const payload = JSON.parse(body);
    if (payload.model !== "coda-review" || !Array.isArray(payload.messages))
      return json(400, { error: "Use model ID coda-review." });
    const message = payload.messages[1]?.content;
    const turn = JSON.parse(
      typeof message === "string"
        ? message.slice(message.lastIndexOf("\n\n") + 2)
        : message[1].text,
    );
    const useTool =
      payload.tool_choice === "auto" && /search|搜索/i.test(turn.question);
    return json(200, {
      choices: [
        {
          finish_reason: useTool ? "tool_calls" : "stop",
          message: useTool
            ? {
                role: "assistant",
                content: null,
                tool_calls: [
                  {
                    id: "walking-source",
                    type: "function",
                    function: {
                      name: "web_search",
                      arguments: JSON.stringify({
                        query: "walking map pedestrian bridge",
                      }),
                    },
                  },
                ],
              }
            : {
                role: "assistant",
                content: `**Prepared local example:** The library is across the river, so the walk detours to the bridge. The bakery is on the same bank.${payload.messages.at(-1)?.role === "tool" ? " [1]" : ""}`,
              },
        },
      ],
    });
  } catch {
    return json(400, {
      error: "Expected an OpenAI-compatible Chat Completions request.",
    });
  }
});
server.on("error", (e) => {
  console.error(
    e.code === "EADDRINUSE"
      ? "Port 43177 is already in use. Stop this fixture or choose a clean machine."
      : "Could not start the loopback fixture.",
  );
  process.exitCode = 1;
});
server.listen(port, host, () =>
  console.log(
    `Article: ${origin}/article\nAPI base: ${origin}/v1 | model: coda-review | no key\nOptional SearXNG: ${origin}/search\nPrepared answers, not a real model. Ctrl+C to stop.`,
  ),
);
