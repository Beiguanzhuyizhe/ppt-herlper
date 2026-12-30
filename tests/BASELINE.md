# Regression checklist for 350e1d0

The former package builds with Vite but fails three type checks. Use synthetic decks from fixtures.ts, fresh storage and a controlled model. Never point these tests at an existing desktop profile.

| Case | Input | Required outcome |
| --- | --- | --- |
| D1–D4 | Ordinary, reordered 3/1/2, 201 pages, symbols and line breaks | Canvas, labels, title and model context identify the same page |
| D5 | Both configuration prompts | Reach Settings and return |
| L1–L2 | Resolve Beta before Alpha, or replace the deck during the wait | Only the current answer can appear and earn XP |
| L3–L4 | Learn two words, turn the page, learn a third, revisit | Per-page increments of 2 and 1, cache hits count as reviews |
| L5–L6 | Add the old fixture again, then vary course and case | Keep ID, 7/2 counters, dates and existing XP |
| Q1–Q2 | A wrong answer, then JSON without options | A linked mistake, a recoverable generation failure |
| E1–E3 | Toggle from two places, OCR collection, late clipboard reply | One runtime state, preserved source and no stale popup |
| E4–E5 | Stop during recognition, simulate HTTP 429 | Zero late events and an explicit failure |
