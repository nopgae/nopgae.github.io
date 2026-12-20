// Keeps only the answer sentences whose quote really appears in a retrieved passage.
// The model is asked to quote its evidence; this is the code that checks it did.
(function (root) {
  "use strict";
  const norm = (s) => String(s).toLowerCase().replace(/[\s"'“”‘’`*]+/g, " ").trim();

  // claims: [{ text, quote, source }]  passages: [{ id, text }]
  function verify(claims, passages) {
    const byId = new Map(passages.map((p) => [String(p.id), norm(p.text)]));
    const kept = [], dropped = [];
    for (const c of Array.isArray(claims) ? claims : []) {
      const quote = norm(c && c.quote), text = byId.get(String(c && c.source));
      // A quote shorter than 8 characters could match almost anything
      if (c && typeof c.text === "string" && quote.length >= 8 && text && text.includes(quote)) kept.push(c);
      else dropped.push(c);
    }
    return { kept, dropped };
  }

  // The model replies with a JSON object; tolerate a code fence or stray text around it.
  function parseClaims(reply) {
    const m = String(reply).match(/\{[\s\S]*\}/);
    if (!m) return [];
    try { const o = JSON.parse(m[0]); return Array.isArray(o.claims) ? o.claims : []; } catch { return []; }
  }

  const api = { verify, parseClaims };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.VERIFY = api;
})(typeof self !== "undefined" ? self : this);
