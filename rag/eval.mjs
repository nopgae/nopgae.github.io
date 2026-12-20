// Retrieval evaluation: does a passage from the right project, containing the answer, show up?
// Compares four settings so each added step has to earn its place.
// Run: node rag/eval.mjs            (prints the table, writes eval-results.json)
//      node rag/eval.mjs --check    (exits 1 if the shipped setting falls below the floor)
import { readFile, writeFile } from "node:fs/promises";
import { createRequire } from "node:module";
const { buildIndex, search } = createRequire(import.meta.url)("./retrieve.js");

const load = async (f) => JSON.parse(await readFile(new URL(f, import.meta.url), "utf8"));
const { chunks, built } = await load("corpus.json");
const set = await load("eval-set.json");
const FLOOR = 0.9; // hit@3 of the shipped setting must stay at or above this

const SETTINGS = [
  ["words only", { bigrams: false, glossary: false, tuned: false }],
  ["+ Korean character pairs", { bigrams: true, glossary: false, tuned: false }],
  ["+ Korean→English glossary", { bigrams: true, glossary: true, tuned: false }],
  ["+ title counts twice, question verbs ignored (shipped)", { bigrams: true, glossary: true }],
];

const rows = [], misses = [];
for (const [name, opts] of SETTINGS) {
  const index = buildIndex(chunks, opts);
  const agg = { all: [], ko: [], en: [] };
  for (const { q, expect, answer } of set) {
    // A hit is a passage from the right project that also contains the answer text
    const re = new RegExp(expect), has = new RegExp(answer, "i");
    const rank = search(index, q, 5).findIndex((c) => re.test(c.url + " " + c.title) && has.test(c.text)) + 1; // 0 = not in top 5
    const lang = /[가-힣]/.test(q) ? "ko" : "en";
    agg.all.push(rank); agg[lang].push(rank);
    if (opts.tuned !== false && rank !== 1) misses.push({ q, rank });
  }
  const score = (r) => ({
    n: r.length,
    hit1: +(r.filter((x) => x === 1).length / r.length).toFixed(3),
    hit3: +(r.filter((x) => x >= 1 && x <= 3).length / r.length).toFixed(3),
    mrr: +(r.reduce((s, x) => s + (x ? 1 / x : 0), 0) / r.length).toFixed(3),
  });
  rows.push({ setting: name, all: score(agg.all), ko: score(agg.ko), en: score(agg.en) });
}

console.table(rows.map((r) => ({ setting: r.setting, "hit@1": r.all.hit1, "hit@3": r.all.hit3, MRR: r.all.mrr, "ko hit@3": r.ko.hit3, "en hit@3": r.en.hit3 })));
if (misses.length) console.log("not ranked first (shipped setting):", misses);
const shipped = rows.at(-1);
if (process.argv.includes("--check")) {
  if (shipped.all.hit3 < FLOOR) { console.error(`hit@3 ${shipped.all.hit3} is below the floor ${FLOOR}`); process.exit(1); }
} else {
  await writeFile(new URL("eval-results.json", import.meta.url), JSON.stringify({ corpusBuilt: built, passages: chunks.length, questions: set.length, floor: FLOOR, rows, misses }, null, 1) + "\n");
}
