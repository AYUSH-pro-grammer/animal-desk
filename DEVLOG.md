# Development log

Notes written while building Virtual Zoo: the decisions that were not obvious,
the things that broke, and why the code looks the way it does. Kept because the
reasoning is worth more than the diff.

---

## Why a custom auth layer and not a library

The brief needs four roles (student, teacher, school owner, admin), an approval
gate in front of two of them, and a mentor track that bypasses schools
entirely. Most drop-in auth libraries model "a user is signed in" well and
"this user is signed in *and* their school was approved last Tuesday" badly.

So: a signed JWT in an httpOnly cookie, and **the session is re-read from the
database on every guarded request**. The cookie proves who you are; it never
carries what you are allowed to do. Revoking a teacher takes effect on their
next click, not at the next token expiry.

The cost is a database round trip per guarded request. On SQLite that is
microseconds, and correctness here is worth more than the saving.

## SQLite now, Postgres later

The schema deliberately avoids anything SQLite supports and Postgres does
differently, and anything Postgres supports that SQLite lacks:

- no native enums — roles and statuses are `String` with the valid set in
  `src/lib/constants.ts`
- no scalar lists — join tables instead
- every timestamp UTC

Result: `provider = "postgresql"` is a one-line change when this needs to go
somewhere real. Nothing in the application code knows which database it is on.

## The food web is harder than it looks

### GloBI's `eats` is not "eats"

[Global Biotic Interactions](https://www.globalbioticinteractions.org) is the
only free, open, citeable source of who-eats-whom at this scale, and it is
excellent. But it records a tick on a wolf and a wolf eating a deer under
overlapping interaction terms.

Asking `eats` for a grey wolf returned ticks, lice and parasitic roundworms,
which is technically a feeding relationship and completely wrong for a
classroom. The fix is in `src/lib/services/globi.ts`:

- prefer `preysOn` / `preyedUponBy`, which are strictly predation
- fall back to `eats` only when predation returns almost nothing, which is what
  happens for herbivores — grazing records live under the broader term
- exclude parasite lineages by name (Nematoda, Ixodida, Cestoda, …)

### Grass is spelled several ways

After the parasite fix, a zebra ate nothing. GloBI aggregates hundreds of
datasets and each one classifies plants under whatever lineage its authors
used — `Magnoliopsida`, `Liliopsida`, `Plantae`, `Viridiplantae`,
`Tracheophyta`, `Poaceae`. Matching only the first two threw away almost every
plant record. Widening the list took the zebra from 1 plant in 10 results to 10
in 10.

### Ordering matters more than filtering

GloBI records grass as food for 128 different taxa. Sorted by evidence, the top
of that list is thrips, leafhoppers and chloropid flies — all real, none of
them anything a student can picture.

`src/lib/services/chain.ts` promotes anything with a catalogue entry to the top
of every column and pushes the rest into a collapsed "not in the dex" group.
Ties break on dex number, which quietly floats a hand-curated zebra above a
bulk-imported orbweaver. That one sort is the difference between a food chain
page that reads *grass → zebra → lion* and one that reads *grass → unidentified
thrips → nothing*.

A column with no catalogue matches says so explicitly, because an apex predator
and a failed fetch should not look the same.

## The image backfill, and a wrong diagnosis

Photo coverage sat at 69%. The script reported 518 animals as "no image found",
and I concluded that most obscure species simply have no English Wikipedia
article.

**That was wrong.** The real number is 2.

The script was firing roughly eight requests per second at Wikipedia. Wikipedia
answers that with HTTP 429, and the error handling treated a 429 exactly like a
404 — both landed in the same `catch` and both got counted as "no image". A
throttle was indistinguishable from a missing article.

`scripts/backfill-images.ts` now:

- paces at one request per second (`BACKFILL_PACE_MS`)
- honours `Retry-After` and backs off up to four times
- counts throttles **separately** from misses, so the two can never be confused
  again
- requests a 960px thumbnail rather than the 4000px original

Coverage went 69% → **99%** (721 of 728) in a single run, with 112 back-offs
recorded. The lesson is not "add retries" — it is that a catch-all error branch
destroyed the evidence needed to diagnose it.

## iNaturalist paging silently lies

`/v1/taxa/autocomplete` gives far better name matching than `/v1/taxa?q=`. It
also **ignores the `page` parameter entirely** and returns page 1 every time —
no error, no warning. Page 2 of any search was identical to page 1.

`src/lib/services/taxa.ts` now uses `autocomplete` for the first page and
`/v1/taxa?q=` for every page after it, which does page properly.

## Searching for "dog" returned almost nothing

Two separate bugs wearing one coat.

1. `order_by=observations_count` was clobbering relevance. Searching "vaquita"
   returned ladybirds, because ladybirds are observed constantly and vaquitas
   almost never. Removed, then re-ranked locally: exact match, word-prefix,
   substring, other — ties broken by observation count.
2. Non-species ranks were being filtered out. For "dog", "bear" or "fish" the
   *correct* answer is a family or a class — Canids, Bears, Ray-finned Fishes.
   The filter was discarding exactly the results a person wanted. Now all ranks
   are kept and the ones that cannot be imported as a single species are
   flagged `isGroup` instead of hidden.

## Things deliberately not done

- **Guessing diet.** Bulk-imported animals show `Unknown` rather than an
  inferred value. `npm run traits:enrich` fills it from API Ninjas with a free
  key; until then, unknown is the honest answer.
- **Importing every animal.** It is technically possible — roughly 0.7s and
  100KB per animal — but 24 well-made entries demo better than 400,000 thin
  ones, and most of the catalogue beyond the curated set exists to make search,
  paging and the food web look real.
- **Non-commercial images where avoidable.** The Commons backfill prefers
  CC BY / CC BY-SA over iNaturalist's CC BY-NC, and skips ND entirely. Every
  photo carries creator, licence and source page.

## Working safely against live data

The seed script deletes before it repopulates. Everything exploratory ran
against `prisma/sandbox.db` with a separate `uploads-sandbox/` directory
(`npm run dev:sandbox`), and every migration against the real database was
preceded by a timestamped backup. `npm run seed` was never run against
`prisma/dev.db` after it held real imported data.
