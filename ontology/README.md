# The claim graph

The portfolio page makes claims ("more than 80 Vitest tests", "passed 10 of 10"). This folder keeps those claims as a small typed graph, so the question "where can I check that?" has an answer a program can follow, and so does "which projects have an eval?".

| File | What it is |
| --- | --- |
| `graph.json` | The vocabulary and the instances in one JSON-LD document. |
| `graph.js` | Loads the document, derives one relation, answers triple patterns and validates. No dependencies; the page, the Vercel function and the tests load the same file. |
| `../test/ontology.test.mjs` | The checks below. They run in CI on every push. |

## Vocabulary

Five types and six relations, declared in `graph.json` with RDFS (`rdfs:Class`, `rdfs:domain`, `rdfs:range`) and `skos:broader`.

| Type | Meaning |
| --- | --- |
| `Project` | Something I built that has a public repository. |
| `Capability` | A kind of work, from broad (`cap/evaluation`) to narrow (`cap/agent-eval`). |
| `Claim` | One sentence or number on the page, copied word for word, in English and Korean. |
| `Evidence` | A public file or page where the claim can be checked. |
| `Tech` | A language, framework or tool. |

| Relation | From → to | Written or derived |
| --- | --- | --- |
| `about` | Claim → Project | written |
| `shows` | Claim → Capability | written |
| `supportedBy` | Claim → Evidence | written |
| `uses` | Project → Tech | written |
| `broader` | Capability → Capability | written |
| `demonstrates` | Project → Capability | derived |

## The two rules

1. **A project demonstrates what its claims show.** `demonstrates` is never written by hand. If no claim with an evidence link says a project has an eval, the project does not show up under evaluation.
2. **A narrow capability counts for the broader one.** A claim filed under `cap/agent-eval` is returned when someone asks for `cap/evaluation`.

That is all the inference there is, about twenty lines in `graph.js`.

## What the test checks

- Every node has a known type, every property is in the vocabulary and is used on the type it belongs to.
- Every relation points at a node that exists and has the type the relation expects.
- Every claim has a project, a capability and at least one evidence link; every project has at least one claim; nothing floats free.
- `broader` has no loops.
- **Every claim's sentence is still on the page**, in both languages. If the page changes a number and the graph does not, the push fails.
- The validator itself is tested: five deliberately broken copies of the graph must each be rejected with the right message.

## Use it

On the page: the "Ontology" tile lists, for a capability, the projects that demonstrate it, each claim and its evidence link.

From an agent, through the portfolio's MCP server:

```bash
claude mcp add --transport http jongin-portfolio https://jonginchoi.vercel.app/api/mcp
```

`query_graph` takes any of `subject`, `predicate`, `object` and `type`; with no arguments it lists the ids. For example `{"predicate": "shows", "object": "cap/evaluation"}` returns every claim about an eval with the project it is about and the link to check it.

## Limits

- It is small and kept by hand: 11 projects, 29 capabilities, 35 claims, 33 evidence links. Filing a claim under a capability is my judgement.
- The test proves a claim is on the page and that its evidence link is well formed. It does not open the link or read the file. I opened every link once when the graph was written (2026-12-21).
- Five of the 33 evidence links are a whole repository, not a file (`kind: repo`); that is the weakest kind and the page labels it.
- Projects with no public repository (course work, lab research) are on the page but not in the graph, because they have no evidence link to give.
- No OWL reasoner and no SPARQL. The document is JSON-LD: a standard processor (pyld) turned it into 595 RDF triples in one run, so it can be loaded into a triple store, but nothing here does that.
