# 0006. Redesign as a ruled ledger, light and dark

Date: 2026-12-22

## Context

The page used a dark bento layout with rounded cards and a lime accent, which is the most common look for developer portfolios. The owner asked for a new design with no need to keep the old one. The content (claims, numbers, links to evidence) did not change.

## Decision

- One sheet of ruled cells: tiles share 1px rules instead of floating as rounded cards. No radius, no glow, no shadow.
- Type carries the hierarchy: Bricolage Grotesque for the name and headings, IBM Plex Sans (and Plex Sans KR) for text, IBM Plex Mono for labels and numbers.
- Two colours with separate jobs: ultramarine for links and the active state, green only for measured numbers.
- A light palette by default and a dark one under `prefers-color-scheme: dark`. The old page was dark only.
- Only the stylesheet and the font link changed. Markup, scripts, the retrieval corpus and the claim graph are untouched, so tests and the retrieval eval run unchanged.

## Consequences

- Class names keep their old meaning (`.bento`, `.tile`), although the layout is no longer a bento.
- The cursor-following glow on tiles is gone; the script that sets `--x`/`--y` is now unused but harmless.
