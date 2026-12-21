# 0002. The public page searches but does not call a model

한 줄 요약: "포트폴리오에 물어보기"는 구절 검색만 하고, Claude가 답을 쓰는 단계는 만들어 두되 공개 사이트에서는 꺼 둔다.

- Status: accepted (the switch is mine to flip)
- Date recorded: 2026-12-21. Built in commit `ddb0878` (2026-12-21).
- Proposed and built by: Claude Code. Decided by: default, under my standing rule that anything that spends money waits for me.

## Problem

The search box could answer in sentences: `api/ask.js` can send the top passages to Claude and `rag/verify.js` keeps only the sentences whose quote is found in the passage they cite. On a public URL that means anyone who types a question spends my API budget, and the key would live in the deployment.

## Options

1. Call the model for every question.
2. Call it behind a daily cap.
3. Build and test the answer step, and leave it off on the public site.

## Decision

Option 3. The function calls the model only if `ANTHROPIC_API_KEY` is set in the deployment, and the public deployment has no key. A per-instance daily cap (`ASK_DAILY_CAP`, default 200) is in the code for the day it is switched on. The page says in plain words that the step exists, is tested and is off.

## Who did what

Claude built the answer step and left it off without asking, because turning it on costs money. On 2026-12-21 I asked what "real answers" on the site would mean; Claude explained the cost and recommended leaving it off until a monthly limit is set in the provider console. I have not asked to turn it on.

## What it costs

A visitor sees passages, not an answer. The quote check is exercised by unit tests only, never by live traffic, so its behaviour on real questions is unmeasured.

## Checked how

`test/rag.test.mjs` covers the quote check and the function with and without a key. `GET /api/ask` on the live site returns `mode: retrieval`.
