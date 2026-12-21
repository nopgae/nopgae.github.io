# 0004. The ontology is a graph of this page's claims, kept by hand

한 줄 요약: "온톨로지를 만들고 싶다"는 요청을, 이 페이지의 주장과 근거 파일을 타입이 있는 그래프로 묶는 것으로 먼저 구현했다. 범위는 Claude가 묻지 않고 정했다.

- Status: accepted for this repository. The wider question (an ontology over the auction data) is open.
- Date: 2026-12-21, commit `cdc154b`
- Asked for by: me ("I want to build an ontology too", with no scope). Scope chosen by: Claude Code, without asking. I was told when it was live.

## Problem

I asked for an ontology and did not say of what. The page already makes about forty checkable claims, each with a link, and the text search answers "list" questions badly: it returns passages, not the set of projects that have an eval.

## Options

1. A graph of the page's own claims: project, capability, claim, evidence.
2. A domain ontology over the vehicle auction data (vehicles, listings, agencies, rounds), with agent tools acting on those objects. Closer to what companies mean by the word.
3. Ask me which one before building anything.

## Decision

Option 1, in this repository.

- **Why this one first.** This repository is the one that session is allowed to change; the auction app belongs to another session. Claude judged that a working small thing was worth more than a question, and said so afterwards. Option 2 was passed on, not dropped.
- **JSON-LD with a small RDFS vocabulary, not OWL.** Five types and six relations do not need a reasoner. One file is both the data the page loads and a document a triple store can read.
- **"Project demonstrates capability" is derived, never written.** It follows from the claims, so it cannot say more than the claims do.
- **A claim is a sentence copied from the page.** A test fails if the sentence is no longer on the page in English or in Korean, so the graph cannot drift from what the page says.
- **Kept by hand.** 35 claims are few enough to maintain by hand, and extracting them with a model would need its own check.

## What it costs

- The retrieval eval's first-rank score went from 0.80 to 0.778 because the page gained two passages (top three stayed at 0.956). Two eval labels were updated because the MCP server now has three tools, not two.
- Filing a claim under a capability is a judgement, and every new number on the page now has to be added in two places.
- The test checks that an evidence link is well formed. It does not open it. Five of the 33 links point at a whole repository.

## Checked how

19 unit tests pass (6 new; five broken copies of the graph must each be rejected). A standard JSON-LD processor (pyld) turned the file into 595 RDF triples in one run. Every evidence link was opened once on the day. The page was exercised in a browser on desktop and mobile widths against a local copy; the live site was checked by fetching the page, the graph file and one live `query_graph` call.

## Where

`ontology/`, `test/ontology.test.mjs`, the `query_graph` tool in `api/mcp.js`, the "Ontology" tile on the page. Details: [ontology/README.md](../../ontology/README.md).
