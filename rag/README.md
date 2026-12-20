# Search over the portfolio ("Ask this portfolio")

The search box on the page sends the question to `api/ask.js`. The function ranks passages from
`corpus.json` with BM25 and returns the top four with their sources. Nothing is embedded and no
model is called, so a search costs nothing.

| File | What it does |
| --- | --- |
| `build-corpus.mjs` | Builds `corpus.json` from public text only: the project tiles on the page and the READMEs and method notes of the public repositories. |
| `retrieve.js` | Tokenizer and BM25. The same file runs in the function and, on the GitHub Pages copy that has no server, in the browser. |
| `eval-set.json` | 45 questions (23 Korean, 22 English), each with the project it should find and a pattern the passage must contain. Every suggested question on the page is in the set. |
| `eval.mjs` | Scores three settings on those questions and writes `eval-results.json`. `--check` fails when the shipped setting falls below the floor; CI runs it on every push. |
| `verify.js` | For the optional answer step: keeps a model's sentence only if its quote appears in the passage it cites. |

```bash
node rag/build-corpus.mjs   # rebuild the corpus
node rag/eval.mjs           # score it; the page reads eval-results.json at load
node --test test/           # tokenizer, glossary, quote check, the function with and without a key
node dev-server.mjs         # page + function on http://127.0.0.1:8740
```

## What the eval decided

- **Korean character pairs** stayed: Korean attaches particles to nouns, so whole-word matching misses them.
- **A Korean→English glossary** stayed: several READMEs are in English, and Korean questions about them found nothing without it.
- **English→Korean glossary expansion** was removed: it pulled in Korean passages that did not contain the answer and lowered the score for English questions.
- **Counting title words twice and ignoring the question's own verbs ("build", "use")** was added and then removed: it moved two questions up on one version of the corpus, and after three documents were added the gain was gone (one question ranked lower). A change that only helps one snapshot is not kept.
- **English suffix stripping** was tried and left out: the scores did not change.
- **Three more documents were tried and left out** (2026-12-21). Adding the plugin marketplace README took hit@3 from 0.956 to 0.911 on the same 45 questions, and to 0.894, under the floor, once two questions about installing it were added: its short intro outranked better passages for unrelated questions, and the install commands sit in a code block that the corpus drops. Adding the auction app's two eval write-ups on top lowered hit@1 further (0.844 → 0.822): they are tables of test questions, and they came up first for questions they do not answer. That project excludes one of them from its own doc search for the same reason. Keeping code blocks (all, or only short ones) and indexing the page's proof table row by row were each measured and none recovered the loss, so the corpus is unchanged and plugin questions are a known gap.

The current numbers are in `eval-results.json`, not here, so this file cannot go stale.

## Limits

- I wrote both the questions and the labels, and the same 45 questions were used to choose the setting. Read the score as a regression check, not as a benchmark.
- The score moves when the source documents change. With no change to the search, hit@1 went from 0.867 to 0.80 over one night in which several of the READMEs it indexes were rewritten (hit@3 stayed at 0.956).
- BM25 matches words, not meaning. A question that shares no term with the passage (and is not in the glossary) will miss.
- The answer step (`ANTHROPIC_API_KEY` set on the server) is tested with a stubbed model reply; it has not been run against the live API on the public site, where it is switched off.
