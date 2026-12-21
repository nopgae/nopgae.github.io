# jonginchoi.vercel.app

[![ci](https://github.com/nopgae/nopgae.github.io/actions/workflows/ci.yml/badge.svg)](https://github.com/nopgae/nopgae.github.io/actions/workflows/ci.yml)

My portfolio: one hand-written `index.html` (no framework, no build step), two serverless functions, a small retrieval system with its own eval, and a typed graph of the page's claims and the files behind them. Both are also a remote MCP server, so an agent can query the portfolio the way the page does. Served by Vercel at [jonginchoi.vercel.app](https://jonginchoi.vercel.app); GitHub Pages serves a copy at [nopgae.github.io](https://nopgae.github.io).

## What is in here

| Path | What it does |
| --- | --- |
| `index.html` | The page, in English and Korean. Status chips read the GitHub API and the auction site's data at load. |
| `api/ask.js` | `GET /api/ask?q=…` returns the passages that best match a question. No model call by default. |
| `api/mcp.js` | The same search as a remote MCP server (Streamable HTTP, stateless, three read-only tools). Written against the protocol without an SDK. |
| `rag/` | Corpus builder, BM25 ranking, the labelled questions and the eval. Details: [rag/README.md](rag/README.md). |
| `ontology/` | The page's claims as a typed graph (JSON-LD): projects, capabilities, claims, evidence links. Details: [ontology/README.md](ontology/README.md). |
| `docs/adr/` | Decision records: what was asked, what was proposed (often by Claude Code), what was decided and what it cost. Start at [docs/adr/README.md](docs/adr/README.md). |
| `test/` | Unit tests for the tokenizer, the glossary, the quote check, both functions and the graph. |
| `.github/workflows/ci.yml` | Runs the tests and fails the push if the retrieval score drops below the floor, the published numbers do not match the corpus, or a claim in the graph is no longer on the page. |
| `dev-server.mjs` | Local preview of the page and the function. |

## How the search works

1. `rag/build-corpus.mjs` cuts the public write-ups (this page, the READMEs and method notes of my public repositories) into passages.
2. `api/ask.js` ranks them with BM25 (`rag/retrieve.js`) and returns the top four with links to the source.
3. The GitHub Pages copy has no server, so the browser loads the same `rag/retrieve.js` and ranks there.
4. Optional, off on the public site: with `ANTHROPIC_API_KEY` set, the function asks Claude for an answer in which every sentence quotes a passage, and `rag/verify.js` drops any sentence whose quote is not in that passage.

The eval numbers shown on the page are read from `rag/eval-results.json`, which `rag/eval.mjs` writes and CI re-checks.

## Use it from an agent

```bash
claude mcp add --transport http jongin-portfolio https://jonginchoi.vercel.app/api/mcp
```

Tools: `search_portfolio(query, limit?)` returns passages with their source URLs; `list_projects()` lists what is covered; `query_graph(subject?, predicate?, object?, type?)` answers list questions from the claim graph (added later, covered by unit tests only). The server keeps no session and calls no model. It was checked with the client from the official TypeScript SDK (`@modelcontextprotocol/sdk`): connect, list tools, call both tools, and a call with a missing argument, which comes back as a tool error the model can read. Claude Code, pointed at the server with `--mcp-config`, answered a question about the projects from the returned passages and cited their URLs (one run, 2026-12-21).

## Run it

```bash
node dev-server.mjs          # page, /api/ask and /api/mcp on http://127.0.0.1:8740
node --test test/*.test.mjs
node rag/eval.mjs
```

Node 22 or later. No dependencies to install.

Written with Claude Code. I run the tests and check each change in the browser before it is pushed.
