# ADR-004: Deterministic rule-based free-text parser and tiered trigram matching

| Field | Value |
|-------|-------|
| Status | Accepted |
| Date | 2026-12-03 (amended the same day for D-006: accuracy bar only, decision unchanged) |
| Deciders | solution-architect |
| Related | LOG-07, LOG-08, LOG-09, LOG-11, LOG-12, LOG-13, LOG-17, FDB-03, FDB-11; NFR-04, NFR-09, NFR-11; BR-007; GOAL-01; A-01, A-09 |

## Context
The primary outcome is typing `Chapathi 2, Dal 1 cup` and getting matched foods (GOAL-01). LOG-07 lists 8 input
forms, 15 units, unicode fractions; LOG-08 fixes the tier order (personal → public → reference/external, stop at
the first tier with results); LOG-09 remembers choices. NFR-11: parser p95 ≤ 20 ms (5 items), parse + match
p95 ≤ 500 ms (≤ 5 items) and ≤ 1.5 s (≤ 30 items); ≥ 95% of typed meals parsed correctly on a ≥ 100-meal
(≥ 300-item) synthetic set, and a median of ≤ 20 s to log a meal (D-006). A meal counts as correct when every item has the right
food, quantity and unit, or is correctly flagged *Please choose* / *Not found*. Diary
text is health data (NFR-04).

## Decision Drivers
- Deterministic, testable behaviour: every REQ §6.2 example has a named test (NFR-09).
- Latency budget (NFR-11) and $0 running cost.
- No health data sent to third parties (NFR-04).
- The same parser in the browser (live item list) and on the server (authoritative).

## Considered Options
### Option A — Rule-based tokenizer + Postgres `pg_trgm` matching (chosen)
- Pros: microsecond parsing, fully unit-testable, no external calls, one batched SQL query for all items.
- Cons: new phrasings need new rules; quality depends on aliases (FDB-11) and match memory (LOG-09).

### Option B — LLM parsing (hosted model API)
- Pros: tolerant of free phrasing.
- Cons: sends diary text to a third party (NFR-04, DPDP consent), 0.5–2 s latency, per-call cost, non-deterministic tests.

### Option C — General NLP library (e.g. a quantity-extraction package)
- Pros: less custom code.
- Cons: no Indian household units (katori, bowl, glass), poor fit to the 8 required forms, extra dependency.

## Decision
**Parser** (`src/lib/parser`, pure TypeScript, no I/O):
1. Normalise: NFKC, unicode fractions (½ ¼ ¾ ⅓ ⅔) to decimals, trim, collapse spaces.
2. Split items on comma and newline (max 30, UX A-04); a comma between digits is not a separator.
3. Per item, try patterns in order: `<qty><unit?> <name>` (`2 Chapathi`), `<name>[ -]<qty>[ ]?<unit?>`
   (`Chapathi-2`, `Flax seeds 10tbsp`, `Milk 200ml`, `Rice 1.5 cup`), mixed fractions (`1 1/2`), bare name (qty 1, base serving).
4. Units come from one synonym table (`src/config/units.ts`: piece/pc/no, g/gm/gms/gram(s), kg, ml, l/litre,
   tsp, tbsp/tb, cup, bowl, katori, glass, slice, oz, lb, serving); an unknown trailing word stays in the name.
5. Output per item: `{ raw, name, normalizedName, quantity, unitKey | null, issues[] }`. Invalid amounts produce an issue, never a throw.

**Matcher** (`src/server/services/matching`, one SQL round trip for all items):
1. **Memory**: exact `(user_id, normalized_text)` hit in `match_memory` → status *Remembered* (LOG-09).
2. **Tiers** in order — personal (name + aliases) → public (v1.1, empty in v1.0) → reference (INDB, IFCT 2017;
   OFF/USDA adapters join this tier in v1.1 with a 3 s timeout and partial results) — using `pg_trgm`
   `word_similarity` and prefix match, `unnest`ed over all items with a `LATERAL` top-k per item; **stop at the
   first tier with results** (LOG-08, BR-007).
3. **Classify**: one candidate above `AUTO_MATCH_MIN` (config, start 0.9) and clearly ahead of the next
   (gap ≥ `AUTO_MATCH_GAP`, start 0.15) → *Matched*; several → *Please choose* (picker, LOG-09); none in any
   tier → *Not found* (create custom food, LOG-11). Diet preference re-ranks, never hides (UX A-05).
4. **Units**: quantity × unit converts to grams via the food's `food_serving_unit`, the user's `user_food_unit`,
   or metric units; unknown unit → *Needs grams* (asked once, remembered).
5. Thresholds live in `src/config/matching.ts`; QA tunes them against the phrase set (A-09).
6. Choosing a food in the picker or adding with "Remember my choice" upserts `match_memory`.

## Consequences
- Positive: predictable, fast, private, cheap; the same parser powers the browser item list and server validation.
- Negative / trade-offs accepted: phrasings outside the rules show as *Not found* or *Please choose* rather than
  guessed; accuracy rises through aliases and memory. If the phrase set stays below 95% of meals after the S6 tuning story, re-open this ADR (RISK-013).
- Follow-up actions: QA builds the ≥ 100-meal synthetic set before S6 (A-09); developer adds a Vitest bench.

## Verification
Named unit tests for all 8 REQ §6.2 forms and each unit synonym; Vitest bench parser p95 ≤ 20 ms (5 items);
integration test proving tier order and stop rule; server-timing assertion in e2e for parse + match ≤ 500 ms (5 items,
warm DB); phrase suite ≥ 95% of meals correct (D-006, A-01); timed walkthrough median ≤ 20 s.
