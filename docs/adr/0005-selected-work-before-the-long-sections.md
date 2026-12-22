# 0005 — Selected work before the long sections

Date: 2026-12-22

## Context

The page was 10,063 px tall and the first project tile started at 5,932 px; the agents section alone was 4,688 px. There was one image on the whole page. The user asked for a design pass using other ML and AI engineers' sites as reference.

Eight sites were opened and measured (karpathy.ai, brittanychiang.com, eugeneyan.com, hamel.dev, huyenchip.com, sh-reya.com, jxnl.co, leerob.com). They run from about 1,000 to 7,200 px, and the work is visible on the first or second screen: a short list of titles with one line each, or a thumbnail per entry.

## Decision

- A "Selected work" block directly under the hero: one card with a real screenshot (a saved agent run on the auction site) and a five-row index, each row a title, one line and one number already stated elsewhere on the page. Rows jump to the full tile.
- The evidence table shows six rows and the claim graph results are clipped, each with a "show all" button. Nothing was removed from the HTML.
- A tile for two merged open-source pull requests was added and removed the same day: on 2026-12-11 the user had decided to leave them out until there are more contributions, and Claude had not checked that decision before adding it.

Who: the user asked for the design pass; Claude chose the changes without asking and reported them after.

## Result

Projects are reachable from 613 px. Agents section 4,688 → 3,649 px. Retrieval eval: see rag/eval-results.json for the current numbers.

## What got worse

The block is not in the search corpus on purpose (it repeats tile text), so it is one more place to keep numbers in step by hand. The clipped lists hide evidence behind a click.
