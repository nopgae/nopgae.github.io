// BM25 retrieval over the portfolio corpus. One file, no dependencies:
// loaded with <script> in the browser and with require() in the Vercel function,
// so both sides rank passages the same way.
(function (root) {
  "use strict";

  const STOP = new Set(("a an and are as at be by did do does for from how i in is it its me my of on or that the this to was what when where which who why with you your").split(" "));

  // Verbs of the question itself ("which tools did you build?"); as search terms they only match build instructions
  const ASKING = new Set("build built make made use used using can could would about tell show have has".split(" "));

  // A Korean question about an English README: add the English term.
  // The other direction (English question, Korean term added) lowered the eval score, so it is not done.
  // Keys are matched as substrings of the query.
  const GLOSSARY = [
    ["주차", "parking"], ["스타벅스", "starbucks"], ["공매", "auction onbid"], ["낙찰", "winning bid sale"],
    ["중고차", "vehicle car auction"], ["가사", "lyrics"], ["감성", "sentiment"], ["감정", "emotion"],
    ["레딧", "reddit"], ["평가", "evaluation eval"], ["검증", "validation test verify"], ["테스트", "test"],
    ["배포", "deploy deployment"], ["정확도", "accuracy"], ["오차", "error"], ["임베딩", "embedding"],
    ["분류", "classification classifier"], ["구조화 출력", "structured output"], ["근거", "evidence quote"],
    ["채용 공고", "job posting"], ["자격요건", "requirement"], ["매장", "store"], ["파서", "parser"],
    ["스킬", "skill"], ["수집", "collect scrape"], ["파이프라인", "pipeline"], ["옷", "clothing"],
    ["사진", "photo image"], ["검색", "search retrieval"], ["에이전트", "agent"], ["리뷰", "review"],
    ["감사", "audit"], ["규칙", "rule"], ["한계", "limitation"], ["모델", "model"],
  ];

  function tokenize(text, opts) {
    const bigrams = !opts || opts.bigrams !== false;
    const out = [];
    const s = String(text).toLowerCase();
    for (const m of s.matchAll(/[a-z0-9]+|[가-힣]+/g)) {
      const w = m[0];
      if (/[a-z0-9]/.test(w[0])) {
        if (!STOP.has(w)) out.push(w);
      } else if (!bigrams || w.length === 1) {
        out.push(w);
      } else {
        // Korean has no spaces between a noun and its particle, so match on character pairs
        for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2));
      }
    }
    return out;
  }

  function expand(query) {
    return GLOSSARY.filter(([ko]) => query.includes(ko)).map(([, en]) => en).join(" ");
  }

  function buildIndex(chunks, opts) {
    const docs = chunks.map((c) => {
      const tf = new Map();
      const head = tokenize(c.title + " " + c.heading, opts), body = tokenize(c.text, opts);
      // A word in the title or heading counts twice (the eval's choice; 3 was no better)
      const w = opts && opts.tuned === false ? 1 : 2;
      for (const t of body) tf.set(t, (tf.get(t) || 0) + 1);
      for (const t of head) tf.set(t, (tf.get(t) || 0) + w);
      return { tf, len: head.length + body.length };
    });
    const df = new Map();
    for (const d of docs) for (const t of d.tf.keys()) df.set(t, (df.get(t) || 0) + 1);
    const avg = docs.reduce((n, d) => n + d.len, 0) / Math.max(1, docs.length);
    return { chunks, docs, df, avg, opts: opts || {} };
  }

  function search(index, query, k) {
    const { chunks, docs, df, avg, opts } = index;
    const N = docs.length, k1 = 1.2, b = 0.75;
    let text = query;
    if (opts.glossary !== false) text += " " + expand(query);
    const terms = [...new Set(tokenize(text, opts))].filter((t) => opts.tuned === false || !ASKING.has(t));
    const scored = [];
    docs.forEach((d, i) => {
      let s = 0;
      for (const t of terms) {
        const f = d.tf.get(t);
        if (!f) continue;
        const idf = Math.log(1 + (N - df.get(t) + 0.5) / (df.get(t) + 0.5));
        s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / avg));
      }
      if (s > 0) scored.push({ i, s });
    });
    scored.sort((x, y) => y.s - x.s || x.i - y.i);
    return scored.slice(0, k || 5).map(({ i, s }) => Object.assign({ score: Math.round(s * 100) / 100 }, chunks[i]));
  }

  const api = { tokenize, expand, buildIndex, search };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.RAG = api;
})(typeof self !== "undefined" ? self : this);
