// Builds rag/corpus.json from public sources only: this page's project tiles and
// the READMEs / method notes of the public repositories. Run: node rag/build-corpus.mjs
import { readFile, writeFile } from "node:fs/promises";

const DOCS = [
  ["used-car-compare", "README.md", "Vehicle auction prices — README"],
  ["used-car-compare", "docs/METHODS.md", "Vehicle auction prices — methods and limits"],
  ["used-car-compare", "docs/MCP.md", "Vehicle auction prices — MCP server and Skill design"],
  ["starbucks-parking-finder", "README.md", "Starbucks Parking Finder — README"],
  ["job-apply-agent", "README.md", "job-apply-agent — README"],
  ["job-apply-agent", "eval/RESULTS.md", "job-apply-agent — fact-checker eval"],
  ["agent-orchestration-casebook", "README.md", "Agent orchestration casebook — README"],
  ["agent-orchestration-casebook", "postmortems/01-reposted-duplicate.md", "Casebook — postmortem 01, duplicate caught before it went out"],
  ["agent-orchestration-casebook", "postmortems/02-daily-limit.md", "Casebook — postmortem 02, daily request limit used up"],
  ["agent-orchestration-casebook", "postmortems/03-autosuggest.md", "Casebook — postmortem 03, autosuggest read as an instruction"],
  ["agent-orchestration-casebook", "postmortems/04-idle-session.md", "Casebook — postmortem 04, idle browser session closed the tabs"],
  ["agent-orchestration-casebook", "postmortems/05-stale-deploy.md", "Casebook — postmortem 05, a stale run overwrote a newer deploy"],
  ["lyrics-overlay", "README.md", "Lyrics Overlay — README"],
  ["reddit-sentiment-roberta", "README.md", "Reddit sentiment — README"],
  ["feelreel-mini", "README.md", "feelreel-mini — README"],
  ["nlp-text-embedding-comparison", "README.md", "From N-grams to CLIP — README"],
];
const MAX = 700; // characters per passage

const decode = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/&#39;/g, "'");
const plain = (s) => decode(decode(s).replace(/<[^>]+>/g, " ")).replace(/[↗→]\s*$/g, "").replace(/\s+/g, " ").trim();
// GitHub's heading anchor: lowercase, drop punctuation, spaces to hyphens
const slug = (h) => h.trim().toLowerCase().replace(/[^\p{L}\p{N}\s_-]/gu, "").replace(/\s/g, "-");

function chunkMarkdown(md, title, base) {
  const out = [];
  let heading = "", buf = [], inCode = false;
  const flush = () => {
    const paras = buf.join("\n").split(/\n\s*\n/).map((p) => p.replace(/\s+/g, " ").trim()).filter((p) => p.length > 30);
    let cur = "";
    const push = () => { if (cur) out.push({ title, heading, url: heading ? `${base}#${slug(heading)}` : base, text: cur }); cur = ""; };
    for (const p of paras) {
      if (cur && cur.length + p.length > MAX) push();
      cur = cur ? cur + " " + p : p;
      while (cur.length > MAX * 1.5) { // one very long paragraph or table
        const cut = cur.lastIndexOf(" ", MAX);
        out.push({ title, heading, url: heading ? `${base}#${slug(heading)}` : base, text: cur.slice(0, cut) });
        cur = cur.slice(cut + 1);
      }
    }
    push();
    buf = [];
  };
  for (const raw of md.split("\n")) {
    if (/^\s*```/.test(raw)) { inCode = !inCode; continue; }
    if (inCode) continue;
    const h = raw.match(/^#{1,4}\s+(.*)$/);
    if (h) { flush(); heading = h[1].replace(/[*`]/g, "").trim(); continue; }
    const line = raw
      .replace(/!\[[^\]]*\]\([^)]*\)/g, "")          // images, badges
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")       // links keep their text
      .replace(/<[^>]+>/g, " ")
      .replace(/^\s*\|?[\s:|-]+\|[\s:|-]*$/, "")     // table rule
      .replace(/[*`]/g, "")
      .replace(/^\s*>\s?/, "");
    buf.push(line);
  }
  flush();
  return out;
}

// A tile is written as one unit, so it stays whole unless it is long; then it is cut at sentence ends
function pack(text) {
  if (text.length <= 1000) return [text];
  const out = [];
  let cur = "";
  for (const sentence of text.split(/(?<=[.?!])\s+/)) {
    if (cur && cur.length + sentence.length > MAX) { out.push(cur); cur = ""; }
    cur = cur ? cur + " " + sentence : sentence;
  }
  if (cur) out.push(cur);
  return out;
}

function chunkSite(html) {
  const out = [];
  for (const block of html.split(/(?=<(?:a|div) class="tile )/).slice(1)) {
    const h3 = block.match(/<h3([^>]*)>([\s\S]*?)<\/h3>/);
    if (!h3) continue;
    const id = (block.match(/^<div class="tile [^"]*" id="([^"]+)"/) || [])[1];
    const href = (block.match(/^<a class="tile [^"]*" href="([^"]+)"/) || [])[1] || `https://jonginchoi.vercel.app/#${id || "work"}`;
    const ko = (attrs) => (attrs.match(/data-ko="([^"]*)"/) || [])[1];
    // kicker (role, dates), paragraphs and the headline number ("0.974 4-class accuracy") on the tile
    const paras = [...block.matchAll(/<(?:p|div class="(?:big|lbl)"|span class="kicker")([^>]*)>([\s\S]*?)<\/(?:p|div|span)>/g)];
    const en = { title: plain(h3[2]), text: paras.map((p) => plain(p[2])).join(" ") };
    const koTitle = ko(h3[1]);
    const kr = { title: koTitle ? plain(koTitle) : en.title, text: paras.map((p) => plain(ko(p[1]) ?? p[2])).join(" ").trim() };
    if (!en.text) continue; // a tile with only a table
    for (const text of pack(en.text)) out.push({ title: en.title, heading: "Portfolio summary", url: href, text });
    if (/[가-힣]/.test(kr.text)) for (const text of pack(kr.text)) out.push({ title: kr.title, heading: "포트폴리오 요약", url: href, text });
  }
  return out;
}

const chunks = chunkSite(await readFile(new URL("../index.html", import.meta.url), "utf8"));
for (const [repo, path, title] of DOCS) {
  const res = await fetch(`https://raw.githubusercontent.com/nopgae/${repo}/HEAD/${path}`);
  if (!res.ok) throw new Error(`${repo}/${path}: ${res.status}`);
  const base = path === "README.md" ? `https://github.com/nopgae/${repo}` : `https://github.com/nopgae/${repo}/blob/HEAD/${path}`;
  chunks.push(...chunkMarkdown(await res.text(), title, base));
}
chunks.forEach((c, i) => { c.id = i; c.lang = /[가-힣]/.test(c.text.slice(0, 200)) ? "ko" : "en"; });
await writeFile(new URL("corpus.json", import.meta.url), JSON.stringify({ built: new Date().toISOString().slice(0, 10), chunks }, null, 0) + "\n");
console.log(`${chunks.length} passages, ${chunks.reduce((n, c) => n + c.text.length, 0)} chars`);
