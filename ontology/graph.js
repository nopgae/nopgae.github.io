// The portfolio as a small typed graph: projects, the capabilities they show, the claims on the page
// and the files behind each claim. One file, no dependencies: loaded with <script> in the browser and
// with require() in the Vercel function and the tests, so all three read the graph the same way.
(function (root) {
  "use strict";

  const local = (id) => String(id).replace(/^pf:/, "");
  const list = (v) => (v === undefined ? [] : Array.isArray(v) ? v : [v]);

  // Split the JSON-LD document into its vocabulary (classes, properties) and its instances
  function parts(doc) {
    const classes = new Map(), props = new Map(), nodes = new Map();
    for (const n of doc["@graph"] || []) {
      if (n.type === "rdfs:Class") classes.set(local(n.id), { requires: list(n.requires) });
      else if (n.type === "rdf:Property") props.set(local(n.id), { domain: list(n.domain).map(local), range: local(n.range) });
      else nodes.set(n.id, n);
    }
    return { classes, props, nodes };
  }

  // Every class above a capability, nearest first. A capability counts for each of them.
  function ancestors(nodes, id, seen = new Set()) {
    for (const up of list(nodes.get(id)?.broader)) {
      if (seen.has(up)) continue;
      seen.add(up);
      ancestors(nodes, up, seen);
    }
    return [...seen];
  }

  function load(doc) {
    const { classes, props, nodes } = parts(doc);
    const triples = [];
    for (const n of nodes.values())
      for (const [p, def] of props)
        if (classes.has(def.range)) for (const o of list(n[p])) triples.push({ s: n.id, p, o });
    // The one derived relation: a project demonstrates what its claims show, and every broader capability.
    // It is never written by hand, so it cannot disagree with the claims.
    const seen = new Set();
    for (const c of nodes.values()) {
      if (c.type !== "Claim") continue;
      for (const project of list(c.about))
        for (const shown of list(c.shows))
          for (const cap of [shown, ...ancestors(nodes, shown)]) {
            const key = project + " " + cap;
            if (!seen.has(key) && seen.add(key)) triples.push({ s: project, p: "demonstrates", o: cap, inferred: true });
          }
    }
    return { classes, props, nodes, triples };
  }

  // Triple pattern: any of subject, predicate, object, and the subject's type.
  // An object that is a capability also matches the narrower capabilities under it
  // (derived triples already carry every broader capability, so they match exactly).
  function match(g, { s, p, o, type } = {}) {
    return g.triples.filter((t) =>
      (!s || t.s === s) &&
      (!p || t.p === p) &&
      (!type || g.nodes.get(t.s)?.type === type) &&
      (!o || t.o === o || (t.p !== "broader" && !t.inferred && ancestors(g.nodes, t.o).includes(o))));
  }

  const label = (node, lang) => (node && (typeof node.name === "string" ? node.name : node.name?.[lang] || node.name?.en)) || "";

  // Returns a list of problems; an empty list means the instances fit the vocabulary.
  function validate(doc) {
    const { classes, props, nodes } = parts(doc);
    const errors = [], used = new Set(), ids = new Set();
    const text = (v) => typeof v === "string" || (v && typeof v === "object" && !Array.isArray(v) && Object.values(v).every((x) => typeof x === "string"));
    for (const n of doc["@graph"] || []) {
      if (!n.id) errors.push("a node has no id");
      else if (ids.has(n.id)) errors.push(`${n.id}: id used twice`);
      ids.add(n.id);
    }
    for (const n of nodes.values()) {
      const cls = classes.get(n.type);
      if (!cls) { errors.push(`${n.id}: unknown type ${n.type}`); continue; }
      for (const need of cls.requires) if (!list(n[need]).length) errors.push(`${n.id}: ${n.type} needs ${need}`);
      for (const [key, value] of Object.entries(n)) {
        if (key === "id" || key === "type") continue;
        const def = props.get(key);
        if (!def) { errors.push(`${n.id}: ${key} is not in the vocabulary`); continue; }
        if (def.domain.length && !def.domain.includes(n.type)) errors.push(`${n.id}: ${key} is not a property of ${n.type}`);
        for (const v of list(value)) {
          if (classes.has(def.range)) {
            used.add(v);
            const target = nodes.get(v);
            if (!target) errors.push(`${n.id}: ${key} points at ${v}, which does not exist`);
            else if (target.type !== def.range) errors.push(`${n.id}: ${key} must point at a ${def.range}, ${v} is a ${target.type}`);
          } else if (key === "url" ? !/^https:\/\/\S+$/.test(v) : !text(v)) errors.push(`${n.id}: ${key} has a bad value`);
        }
      }
      if (n.type === "Claim" && !(n.text?.en && n.text?.ko)) errors.push(`${n.id}: text needs en and ko`);
      if (ancestors(nodes, n.id).includes(n.id)) errors.push(`${n.id}: broader loops back to itself`);
    }
    // Nothing floats free: every capability, evidence file and technology is reached from somewhere, every project has a claim
    for (const n of nodes.values()) {
      if (!classes.has(n.type)) continue;
      if (n.type === "Project" ? ![...nodes.values()].some((c) => c.type === "Claim" && list(c.about).includes(n.id)) : n.type !== "Claim" && !used.has(n.id))
        errors.push(`${n.id}: nothing refers to it`);
    }
    return errors;
  }

  const api = { load, match, validate, ancestors, label, list };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.GRAPH = api;
})(typeof self !== "undefined" ? self : this);
