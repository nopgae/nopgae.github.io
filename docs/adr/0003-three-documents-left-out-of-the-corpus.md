# 0003. Three documents were measured and left out of the search corpus

한 줄 요약: 새 문서 3개를 검색 말뭉치에 넣어 봤더니 평가 점수가 내려가서 넣지 않았고, 플러그인 질문은 알려진 빈틈으로 남겼다.

- Status: accepted
- Date: 2026-12-21
- Proposed, measured and decided by: Claude Code, under the rule already in `rag/README.md` that a change which lowers the eval is not kept. I was told in the morning report.

## Problem

Three new write-ups existed that night: the plugin marketplace README and the auction app's two eval reports. The page now talked about all three, so the search should arguably find them.

## What was measured

Same 45 labelled questions, shipped search settings, before: hit@1 0.844, hit@3 0.956.

| Change | hit@1 | hit@3 |
| --- | --- | --- |
| + plugin marketplace README | 0.844 | 0.911 |
| + that README and two questions about installing it (47 questions) | 0.830 | 0.894 (under the 0.90 floor) |
| + the two eval reports as well | 0.822 | 0.911 |
| same 47 questions, keep code blocks in the corpus | 0.787 | 0.894 |
| same 47 questions, keep only short code blocks | 0.809 | 0.894 |
| same 47 questions, index the page's proof table row by row | 0.745 | 0.894 |

The marketplace README has a short introduction that outranked better passages for unrelated questions, and its install commands sit in a code block that the corpus builder drops. The eval reports are tables of test questions, so they came up first for questions they do not answer.

## Decision

Leave all three out. The corpus builder is unchanged, and questions about installing the plugins are a known gap, written down in `rag/README.md`.

## What it costs

A visitor who asks how to install the plugins gets passages that do not answer. The alternative was a search that is worse for the other 45 questions and a failing build.

## Checked how

`node rag/build-corpus.mjs && node rag/eval.mjs` for each row above, then `git checkout rag/build-corpus.mjs` and a final run to confirm the numbers were back.
