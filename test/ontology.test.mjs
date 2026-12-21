// Checks on the claim graph (ontology/): the instances fit the vocabulary, the claims are still on the page,
// the two derived facts hold, and the MCP tool answers from it.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const GRAPH = require("../ontology/graph.js");
const doc = require("../ontology/graph.json");
const mcp = require("../api/mcp.js");
const page = readFileSync(new URL("../index.html", import.meta.url), "utf8");

const g = GRAPH.load(doc);
const copy = () => structuredClone(doc);
const node = (d, id) => d["@graph"].find((n) => n.id === id);
const subjects = (q) => GRAPH.match(g, q).map((t) => t.s);

test("graph: every node fits the vocabulary", () => {
  assert.deepEqual(GRAPH.validate(doc), []);
});

test("graph: the validator catches a wrong type, a missing node, a missing field and a loop", () => {
  let d = copy();
  node(d, "claim/uc-mcp").about = "cap/mcp-server";
  assert.match(GRAPH.validate(d).join("\n"), /claim\/uc-mcp: about must point at a Project/);
  d = copy();
  node(d, "claim/uc-mcp").supportedBy = "ev/nowhere";
  assert.match(GRAPH.validate(d).join("\n"), /ev\/nowhere, which does not exist/);
  d = copy();
  delete node(d, "claim/uc-mcp").supportedBy;
  assert.match(GRAPH.validate(d).join("\n"), /claim\/uc-mcp: Claim needs supportedBy/);
  d = copy();
  node(d, "cap/evaluation").broader = "cap/agent-eval";
  assert.match(GRAPH.validate(d).join("\n"), /broader loops back to itself/);
  d = copy();
  node(d, "project/lyrics-overlay").shows = "cap/testing";
  assert.match(GRAPH.validate(d).join("\n"), /shows is not a property of Project/);
});

test("graph: each claim is a sentence that is on the page, in both languages", () => {
  // The Korean copy sits in data-ko attributes, so the raw file holds both
  for (const n of g.nodes.values()) {
    if (n.type !== "Claim") continue;
    assert.ok(page.includes(n.text.en), `${n.id}: English sentence is not on the page`);
    assert.ok(page.includes(n.text.ko), `${n.id}: Korean sentence is not on the page`);
  }
});

test("graph: a project demonstrates what its claims show, and the broader capability too", () => {
  assert.ok(subjects({ p: "demonstrates", o: "cap/agent-eval" }).includes("project/used-car-compare"));
  assert.ok(subjects({ p: "demonstrates", o: "cap/evaluation" }).includes("project/used-car-compare"));
  // No claim says the casebook has an eval, so it must not appear
  assert.ok(!subjects({ p: "demonstrates", o: "cap/evaluation" }).includes("project/agent-orchestration-casebook"));
  // Each project once, even when several of its claims show the capability
  const withEval = subjects({ p: "demonstrates", o: "cap/evaluation" });
  assert.equal(new Set(withEval).size, withEval.length);
});

test("graph: asking for a broad capability returns the claims filed under the narrow ones", () => {
  const broad = subjects({ p: "shows", o: "cap/agent-tooling" });
  for (const id of ["claim/uc-mcp", "claim/skills", "claim/cp-validate"]) assert.ok(broad.includes(id), id);
  assert.deepEqual(subjects({ p: "shows", o: "cap/plugin-packaging" }), ["claim/cp-validate"]);
});

test("mcp: query_graph lists the graph, answers a pattern, and says how to fix a bad id", () => {
  const call = (args) => mcp.handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name: "query_graph", arguments: args } }).result;
  assert.match(call({}).content[0].text, /11 projects, .*cap\/evaluation: cap\/agent-eval/s);
  const out = call({ predicate: "shows", object: "cap/mcp-server" });
  assert.ok(!out.isError);
  assert.match(out.content[0].text, /claim\/sb-mcp .*mcp\/server\.py/);
  assert.match(out.content[0].text, /\(3 of 3 triples\)/);
  assert.equal(call({ object: "cap/nope" }).isError, true);
  assert.equal(call({ predicate: "likes" }).isError, true);
});
