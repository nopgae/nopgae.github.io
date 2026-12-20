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
