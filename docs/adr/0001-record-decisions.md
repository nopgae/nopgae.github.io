# 0001. Record decisions as short files in this folder

한 줄 요약: AI와 이야기해서 정한 일은 누가 묻고, 누가 제안하고, 누가 정했는지와 함께 파일 하나로 남긴다.

- Status: accepted
- Date: 2026-12-21
- Asked for by: me. Written by: Claude Code, in the session that works on this repository.

## Problem

I decide most things about this site in conversation with Claude Code. The result ends up in a commit, but the reason, the options that were dropped and who made the call stay in a chat log that is private and gets summarised away. A week later neither of us can say why a thing is the way it is.

## Decision

Keep one Markdown file per decision in `docs/adr/`, numbered in order.

- A record is written when the decision is made, by the session that made the change.
- It states the problem, the options, the decision, what it cost and how it was checked.
- It says **who did what**: what I asked for, what Claude proposed, what was decided without asking me, and what I was told afterwards.
- Numbers come from a run that is named in the record. Nothing is filled in from memory, and old decisions are not reconstructed after the fact.
- A decision that changes later gets a new record that points at the old one. The old record is not rewritten.
- Private matters stay out: this folder is public.

## What it costs

A few minutes per decision, and the discipline to write the record before moving on. Records written by the same model that made the change can flatter the change, so each one has to name what got worse.

## Checked how

Not checked by a program. The first four records were written on the day this was decided; whether the habit holds is something only later records will show.
