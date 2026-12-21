import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const { tokenize, expand, buildIndex, search } = require("../rag/retrieve.js");
const { verify, parseClaims } = require("../rag/verify.js");
const handler = require("../api/ask.js");

test("Korean words become character pairs, English stop words are dropped", () => {
  assert.deepEqual(tokenize("주차는 the Parking"), ["주차", "차는", "parking"]);
});

test("glossary adds the English term to a Korean question, and nothing to an English one", () => {
  assert.match(expand("주차 되는 곳"), /parking/);
  assert.equal(expand("free parking"), "");
});

test("a Korean question finds an English passage through the glossary", () => {
  const chunks = [
    { id: 0, title: "A", heading: "", text: "Lyrics are fetched from LRCLIB and cached." },
    { id: 1, title: "B", heading: "", text: "Each store has a parking note that is parsed by rules." },
  ];
  assert.equal(search(buildIndex(chunks), "주차 안내는 어떻게 처리하나요", 1)[0].id, 1);
  assert.equal(search(buildIndex(chunks, { glossary: false }), "주차 안내는 어떻게 처리하나요", 1).length, 0);
});

test("verify keeps a sentence only when its quote is in the cited passage", () => {
  const passages = [{ id: 7, text: "The parser reached 92% on a 50-note sample." }, { id: 8, text: "Tests run in CI." }];
  const { kept, dropped } = verify([
    { text: "It reached 92%.", quote: "reached 92% on a 50-note sample", source: 7 },
    { text: "It reached 99%.", quote: "reached 99% on every note", source: 7 },     // quote not in the passage
    { text: "Tests run in CI.", quote: "Tests run in CI", source: 7 },              // right quote, wrong passage
    { text: "Too short to count.", quote: "92%", source: 7 },
  ], passages);
  assert.deepEqual(kept.map((c) => c.text), ["It reached 92%."]);
  assert.equal(dropped.length, 3);
});

test("parseClaims reads JSON inside a code fence and returns [] on junk", () => {
  assert.equal(parseClaims('```json\n{"claims":[{"text":"a","quote":"b","source":1}]}\n```').length, 1);
  assert.deepEqual(parseClaims("no json here"), []);
  assert.deepEqual(parseClaims('{"claims": "oops"}'), []);
});

const call = async (query) => {
  const res = { headers: {}, statusCode: 200, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
  await handler({ query }, res);
  return { res, json: JSON.parse(res.body) };
};

test("the function returns ranked passages and no model answer without a key", async () => {
  delete process.env.ANTHROPIC_API_KEY;
  const { res, json } = await call({ q: "How accurate is the parking note parser?" });
  assert.equal(json.mode, "retrieval");
  assert.ok(json.passages.length > 0 && json.passages.length <= 4);
  assert.match(json.passages[0].url, /starbucks-parking-finder/);
  assert.match(res.headers["cache-control"], /s-maxage/);
});

test("the function rejects an empty question and cuts a long one", async () => {
  assert.equal((await call({})).res.statusCode, 400);
  assert.equal((await call({ q: "x".repeat(500) })).json.q.length, 200);
});

test("with a key, a made-up quote from the model is dropped before it reaches the page", async () => {
  process.env.ANTHROPIC_API_KEY = "test";
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, init) => {
    const passages = JSON.parse(init.body).messages[0].content;
    const id = Number(passages.match(/\[(\d+)\]/)[1]);
    const quote = passages.split("\n")[3].slice(0, 40); // first passage: "Passages:", "", "[id] title", text
    return { ok: true, json: async () => ({ content: [{ type: "text", text: JSON.stringify({ claims: [
      { text: "grounded", quote, source: id },
      { text: "invented", quote: "words that are nowhere in the passages", source: id },
    ] }) }] }) };
  };
  try {
    const { json } = await call({ q: "parking note parser accuracy" });
    assert.equal(json.mode, "answer");
    assert.deepEqual(json.claims.map((c) => c.text), ["grounded"]);
    assert.equal(json.dropped, 1);
  } finally { globalThis.fetch = realFetch; delete process.env.ANTHROPIC_API_KEY; }
});

// ---- the portfolio as an MCP server (api/mcp.js)
const mcp = require("../api/mcp.js");
const rpc = (method, params, id = 1) => mcp.handle({ jsonrpc: "2.0", id, method, params });

test("mcp: initialize answers in a version it supports and offers tools", () => {
  assert.equal(rpc("initialize", { protocolVersion: "2025-03-26" }).result.protocolVersion, "2025-03-26");
  const r = rpc("initialize", { protocolVersion: "2099-01-01" }).result;
  assert.equal(r.protocolVersion, "2025-06-18");
  assert.ok(r.capabilities.tools);
});

test("mcp: a notification gets no reply, an unknown method gets -32601", () => {
  assert.equal(mcp.handle({ jsonrpc: "2.0", method: "notifications/initialized" }), undefined);
  assert.equal(rpc("resources/list").error.code, -32601);
});

test("mcp: search_portfolio returns passages with their source URL", () => {
  const names = rpc("tools/list").result.tools.map((t) => t.name);
  assert.deepEqual(names, ["search_portfolio", "list_projects", "query_graph"]);
  const out = rpc("tools/call", { name: "search_portfolio", arguments: { query: "스타벅스 주차 MCP 도구", limit: 2 } }).result;
  assert.ok(!out.isError);
  assert.match(out.content[0].text, /starbucks-parking-finder/);
  assert.match(out.content[0].text, /^\[1\] /);
  assert.ok(!/^\[3\] /m.test(out.content[0].text));
});

test("mcp: a missing query is a tool error the model can fix, an unknown tool is a protocol error", () => {
  const bad = rpc("tools/call", { name: "search_portfolio", arguments: {} }).result;
  assert.equal(bad.isError, true);
  assert.match(bad.content[0].text, /query is required/);
  assert.equal(rpc("tools/call", { name: "nope" }).error.code, -32602);
});

test("mcp: over HTTP, GET is 405 and a notification is 202 with no body", async () => {
  const call = async (method, body) => {
    const res = { headers: {}, statusCode: 200, setHeader(k, v) { this.headers[k] = v; }, end(b) { this.body = b; } };
    await mcp({ method, body }, res);
    return res;
  };
  assert.equal((await call("GET")).statusCode, 405);
  const note = await call("POST", JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" }));
  assert.equal(note.statusCode, 202);
  assert.equal(note.body, undefined);
  assert.equal((await call("POST", "{not json")).statusCode, 400);
  const list = JSON.parse((await call("POST", { jsonrpc: "2.0", id: 7, method: "tools/call", params: { name: "list_projects" } })).body);
  assert.equal(list.id, 7);
  assert.match(list.result.content[0].text, /job-apply-agent/);
});
