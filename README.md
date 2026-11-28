# Virtual Zoo — a classroom animal field guide

A student starts at a habitat, finds an animal, looks at its photograph or turns its 3D model,
saves it, and finds it again. A curator adds the next animal, picks a credited photograph and
publishes it without opening a code editor.

Built on the MVP system design in `Strategic Pitch Presentation.pdf`, styled to `DESIGN.md`.
`PLAN.md` maps each layer of the pitch deck onto this build.

---

## Run it

```bash
npm install
```

**First run on an empty database** (creates the schema and loads the demo catalogue):

```bash
npx prisma migrate deploy && npm run seed
```

**An existing database** — migrate only. Never run `npm run seed` against real data: the seed
script deletes every record before repopulating:

```bash
npx prisma migrate deploy
```

```bash
npm run dev
```

Open http://localhost:3000.

### Production

```bash
npm run build
```

```bash
npm run start
```

Media is written to `uploads/` and the database to `prisma/dev.db`. Both must sit on a
persistent disk. Point them elsewhere with `UPLOADS_DIR` and `DATABASE_URL`.

### Sandbox (for development)

A disposable copy of the database and a separate media directory, on port 3100, so nothing
you try touches the working data:

```bash
npm run sandbox:refresh && npm run dev:sandbox
```

Stop any dev server before refreshing or reseeding — SQLite is one file and a running server
holds the write lock.

## Signing in

| Page | Who it is for |
|---|---|
| `/login` | **Everyone.** Student, teacher, school or curator — one form, plus Google. |
| `/register` | **Students only.** Free, instant, no approval. |
| `/for-schools` | **Schools and mentors.** Both applications live here, linked from the header. |

Teachers never sign up. An approved school creates its teacher accounts from its own
dashboard, inside its seat limit.

### Google sign-in

The button is on both `/login` and `/register`. It needs a Google Cloud OAuth client; until
one is configured it stays visible and explains itself rather than failing at the redirect.

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), create
   an **OAuth client ID** of type *Web application*.
2. Add `http://localhost:3000/api/auth/google/callback` as an authorised redirect URI (and
   your real domain for a deploy).
3. Put the two values in `.env`:

```bash
GOOGLE_CLIENT_ID="…apps.googleusercontent.com"
GOOGLE_CLIENT_SECRET="…"
```

Optionally set `GOOGLE_REDIRECT_URI` if it differs from `<origin>/api/auth/google/callback`.

A first Google sign-in creates a **student** account. If the email already exists, the Google
identity is linked to it instead, so an existing curator keeps their role. The OAuth `state`
is HMAC-signed with `AUTH_SECRET` and the post-login redirect is restricted to internal paths.

## Demo accounts

Folded behind **Show demo accounts** on the sign-in page.

| Role | Email | Password |
|---|---|---|
| Curator (admin) | `admin@virtualzoo.org` | `admin1234` |
| School | `principal@greenwood.edu` | `school1234` |
| School (pending approval) | `head@riverside.edu` | `school1234` |
| Teacher | `teacher@greenwood.edu` | `teacher1234` |
| Student | `student@greenwood.edu` | `student1234` |
| Mentor | `ayush@virtualzoo.org` | `mentor1234` |
| Mentor | `samarat@virtualzoo.org` | `mentor1234` |

## Lessons

`/videos` is the lesson library: short videos recorded by mentors, with likes and comments
underneath. A mentor, teacher or admin uploads from **Dashboard → Upload a lesson**; the
browser reads the duration and grabs a thumbnail from the file itself, so nothing has to run
ffmpeg on the server. Anyone signed in can like a lesson and ask a question; a like pressed
twice is removed, and both actions are optimistic — the count moves immediately and rolls
back if the request fails.

Uploads from a mentor, teacher or admin publish straight away, because those accounts were
vetted when they were created. Anything else lands unpublished and is visible only to its
author and a curator.

Video files are served through `/api/files` like every other upload, with **HTTP Range
support** — without a 206 response a browser has to download the whole file before it can
seek, and Safari refuses to play at all.

**The two lessons in the catalogue now are placeholders**: a 3:30 test-pattern clip generated
with ffmpeg, standing in until the real recordings exist. Replace one by uploading from the
same mentor account — `scripts/seed-mentors.ts` will never overwrite a real upload.

```bash
npx tsx scripts/seed-mentors.ts   # re-create the mentor accounts, idempotent
```

## Adding data — the two paths

### One animal at a time

**Dashboard → Species → Add animal.**

Required: dex number, common name, scientific name, primary type, diet, conservation status,
summary. Everything else is grouped under habitat/ecosystem, taxonomy, measurements, dex
ratings and facts. Habitats and ecosystems are chosen from the ones that exist — a name that
does not exist is reported, never silently stored as blank.

- A new record is **always created as a draft**. Drafts are invisible to everyone but a curator:
  not in the dex, not at the public URL, not in the JSON API, not in anyone's saved collection,
  and not in page metadata.
- **Publish** makes it public. Publishing is refused with a list of what is missing if the entry
  is incomplete.
- Editing never moves the URL. A published animal keeps its slug and its status through edits.
- Values you typed stay on screen when validation fails.

### A spreadsheet

**Dashboard → Bulk import.** Download the template, then choose your file.

Choosing a file only **previews** it — nothing is written. The preview shows, per row, whether
it would create or update, which stored fields an update would change, what the publication
status would be, and the row and field name for anything rejected. Rows are matched on
`dexNumber`.

- Quoted commas, escaped quotes and newlines inside a description are all handled.
- Blank or omitted optional columns **keep** the stored value on an update. To clear a value,
  use the single-entry editor.
- `published` accepts `draft`/`published` (also yes/no, true/false). A CSV create with no value
  is a draft. An update with no value keeps the record's current status.
- **Cancel writes nothing.** Importing the same accepted file twice creates no duplicates.
- On confirmation the accepted rows are re-validated and applied in one transaction.

The endpoint is `POST /api/import/species` with `mode=preview` (default) or `mode=commit`.
Preview is the default so an older caller that posts a file cannot write by accident.

### The food chain

`/food-chain` starts where a real chain starts: at a plant. Pick **Grasses**, **Diatoms** or
**Legumes**, then open a card to ask what eats it, and keep going. Grass → Plains Zebra →
African Lion is two clicks, and the column above a lion says so explicitly — nothing in the
dex preys on it, because it sits at the top.

The ordering is what makes it readable. GloBI records grass as food for 128 different taxa,
and sorted by evidence the top of that list is thrips, leafhoppers and chloropid flies — all
real, none of them anything a student can picture. So **anything with a catalogue entry is
promoted to the top of every column and opens its own profile**, and the rest collapse into a
"not in the dex" group underneath. Ties break on dex number, which floats a hand-curated
zebra above a bulk-imported orbweaver.

The same expansion works on every animal page, where energy runs left to right: plants feed
herbivores, herbivores feed predators, and every card opens the next step in either
direction.

Each step is looked up live from GloBI, so a chain can pass through animals that are not in
the catalogue at all. Green cards are plants. Answers are cached for an hour and the process
caps itself at 40 lookups a minute.

`/food-web` keeps the bipartite overview and the trophic ladder of the whole dex.

### The food web

Open any animal and the **Food web** section shows, on one picture, who eats it and what it
eats. Predators sit on the left, prey and plant food on the right, and the arrows follow the
energy: from the eaten to the eater. Line weight is how many independent studies record that
interaction, so a well-evidenced link looks different from a single observation. Any
counterpart that is also in the catalogue is a link you can follow, which is how a reader
walks from a zebra to a lion to a buffalo.

It has its own section too:

- **`/food-web`** — a trophic ladder of the animals in the dex that are recorded eating each
  other, stacked by how far up the chain they sit, plus every animal with its link counts.
- **`/food-web/[slug]`** — the explorer. The full graph for one animal, a breadcrumb of the
  walk so far, and **Show all links** when you want everything rather than the strongest. Open
  a teal node and you step to that animal, trail intact.

Data comes from **[Global Biotic Interactions](https://www.globalbioticinteractions.org)**
(GloBI), which compiles interactions from published field studies. No key is needed.

- A curator pulls it per animal from the editor's **Food web** panel, or for the whole
  catalogue with `npm run foodweb:pull`.
- `preyedUponBy` is used for predators, not `eatenBy`: GloBI counts parasitism as eating, and
  a classroom food web should not list lice as predators of a zebra.
- For the diet side `preysOn` comes first; if an animal hunts nothing it falls back to `eats`,
  which is where a herbivore's browse lives — a giant panda's bamboo, a giraffe's acacia.
- Parasite lineages (ticks, fleas, lice, nematodes, flukes, viruses) are excluded by lineage,
  so a wolf's dinner is wild boar and deer rather than the ticks living on it.
- A named species outranks a bare family when the evidence is equal, so the strongest links
  are also the most specific.
- Genus-level noise is collapsed: with *Papio ursinus* on the list, a bare *Papio* is dropped.
- Nothing is fetched on a public page load. The graph reads what a curator already stored.

### Finding an animal to add

**Dashboard → Species → Find an animal.** Search any animal by common or scientific name.
Every species iNaturalist knows — about **777,000** — is reachable; scroll and the next page
loads. Nothing is stored until you press **Add as draft**.

- **iNaturalist** (`/v1/taxa/autocomplete`) supplies the common name, the group and the IUCN
  status. Results are re-ranked so an exact name match wins — searching "vaquita" gives you
  *Phocoena sinus*, not the ladybirds that share the name in Spanish.
- **GBIF** (`/v1/species/match`) supplies the taxonomy backbone: kingdom down to family.
- Non-animals are filtered out, and anything already in the catalogue is marked as such.
- **Add as draft** creates a normal draft with those fields prefilled; you still write the
  summary, pick the photo and publish.

### Reaching every animal without importing them

The catalogue holds the animals a curator has written up. Everything else is **reached**, not
stored, which is why the dex can answer for 777,000 species while holding a few hundred.

- **On `/dex`**, a search with no local match (or few) shows a **Not in the dex yet** section
  with names, photos and conservation status from iNaturalist, clearly marked as uncurated and
  stored nowhere. It is a server component behind `Suspense`, so the local results render and
  stream first and the browser makes no extra request.
- **In the curator finder**, results page as you scroll.

Importing all 777,000 is not a goal and would not be kind: at ~5 provider calls each it is
about 3.9 million requests, 45 days of continuous traffic against three nonprofit-run
services, and ~155 GB of photos — for a catalogue where most entries would have no common
name, no photo and no food web. Reach beats import.

**How the provider is protected**

| Guard | What it does |
|---|---|
| TTL cache (15 min) | Thirty students searching "tiger" cost one request. |
| Single-flight | Thirty *simultaneous* searches also cost one, not thirty. |
| Global throttle | At most 60 provider calls a minute from this process, whoever asks. Past it the public fall-through shows nothing rather than queueing traffic. |
| Lazy taxonomy | GBIF is called once when an animal is **added**, not for every row displayed — one call instead of sixteen per page. |

Two provider quirks worth knowing, both measured rather than assumed:
`/taxa/autocomplete` ranks names best but **silently ignores `page`**, while `/taxa?q=` pages
properly and ranks worse. So page 1 comes from autocomplete and deeper pages from `/taxa`,
deduped by taxon id. And on `/taxa`, `iconic_taxa` is ignored — the ancestor filter is
`taxon_id`.

### A photograph

In the editor's **Photograph** panel, press **Find photo**. The server searches Wikimedia
Commons by scientific name and offers up to five raster candidates, each with a thumbnail,
title, creator, licence and a link to the file page. **Check the photo really shows the
animal** before choosing it — a name search can return the wrong species.

- Only licences whose terms the UI can display are offered: CC0, documented public domain, and
  CC BY / CC BY-SA. Non-commercial and no-derivatives files are filtered out.
- The chosen image is **downloaded into your own media storage** with its creator, work title,
  licence, licence link, source page and a modification note. Nothing hotlinks to Commons.
- Lookup only ever runs when a curator asks. No catalogue-wide import happens.
- If Commons is slow, rate-limiting or unreachable, the panel says so and **manual upload stays
  available**; the species page is unaffected.
- Manual upload requires a photographer and a licence before it will save.

Credits appear under the profile photograph with links to the file page and the licence, and
the same credit travels with the image to the home feature, dex cards and saved collection.

---

## Three-minute demo script

**Student (90s)**

1. Home — the featured animal is a real record with its photograph and credit.
2. **Browse habitats** → open **Savanna** → the dex opens filtered to that habitat.
3. Open **African Lion** — photograph first, then the credit, the field notes, measurements
   with units, and dex ratings labelled as scores rather than measurements.
4. Press **View 3D** — WebGL starts only now. Rotate it, then close it. (African Lion is the
   animal with an approved model; the rest show the upload prompt instead.)
5. Scroll to the **Food web** — predators left, prey right, arrows following the energy.
   Hover a link to trace it.
6. Open **Food chain** in the header: start at **Grasses**, open **Plains Zebra**, then open
   **African Lion** — grass to apex predator in two clicks, every card a live GloBI lookup,
   every catalogue animal a link into its profile.
7. Open **Food web** in the header: the trophic ladder of the whole dex. Click Snow Leopard,
   then follow Grey Wolf from its web — the breadcrumb records the walk.
8. Open **Lessons** → play one → leave a like and a comment as the student.
9. Press **Save** → sign in as the student → you land back on the same animal. Save it.
10. **Dashboard → Collection** — the whole collection, with a Remove on each card.
11. Press **Back to results** — the filtered dex returns exactly as you left it.

**Curator (90s)**

1. Sign in as `admin@virtualzoo.org` → **Species** → **Find an animal**. Search a name,
   press **Add as draft** — taxonomy and status arrive prefilled.
2. In the editor, press **Fetch from GloBI** to pull its food web.
3. **Add animal** — fill the identity fields, create the draft. Open its public URL in a private
   window: not found.
4. **Find photo**, pick a credited candidate, then **Publish**. Reload the private window — the
   animal and its credit are there.
5. Change the common name, save, and reopen the original URL — same URL, new name.
6. **Bulk import** — choose a CSV with one new row, one update and one bad row. Read the
   preview, press **Cancel**: nothing changed. Choose it again and confirm.

---

## What was verified

Run against a disposable copy of the database and a separate uploads directory.

- `npm run lint`, `npx tsc --noEmit`, `npm run build` — all clean.
- `npm run start` — the test record, its chosen photo and a saved favourite all survive a
  server restart.
- Drafts: 404 for a signed-out visitor on the page and the API, absent from list, metadata and
  saved cards; visible to a curator with a draft banner.
- A non-admin cannot create, edit or publish (403).
- Unknown habitat and duplicate dex number are reported as field errors, not stored silently.
- Import: preview changes nothing; cancel writes zero records; the same file imported twice
  creates no duplicates; an updated record kept its photo, optional values, slug and status.
- Commons: one live lookup confirmed the file page, thumbnail and credit agree. With the
  provider unreachable, search degrades with a message, the species page still loads, and
  manual upload still works.
- A missing image file falls back to the generated illustration.
- GloBI, iNaturalist and GBIF each confirmed live from this machine. 742 links pulled across
  the 24 seeded animals, 10 of them joining two catalogue entries.
- Name search re-ranking checked against ambiguous common names (vaquita, axolotl, narwhal,
  giant panda). Importing the same animal twice is refused with a link to the existing entry.
- Food web: the ten stored rows between catalogue animals collapse to the seven real edges
  (each pair is stored from both sides), and the trophic ladder puts the snow leopard above
  the grey wolf above its prey.
- Google sign-in with no credentials configured leaves the button visible, explains itself,
  and redirects the start route back to `/login` with a readable message instead of erroring.
- Search fall-through: `/dex?q=pangolin` finds nothing locally and offers four real pangolins.
  First load 1.9s, repeat 0.04s from cache.
- Curator paging: one scroll took "shark" from 11 to 322 of 450 results, deduped across the
  autocomplete/`taxa` boundary, with a **Load more** button as the keyboard fallback.
- Zero search results, an empty region, an empty collection, a missing model and a browser
  without WebGL all have their own readable state.
- Layout checked at 390, 700 and 1280 px. The header gap between 640 and 768 px, where neither
  the links nor the menu button appeared, is fixed.
- School seat limits, mentor approval and 3D model moderation still work; pending models stay
  hidden from the public profile.

## Maps

Two free, key-free raster tile services, drawn over OpenStreetMap by a small slippy map
written here rather than pulled in as a dependency.

- **On every species page** — *Where it lives*. Toggle between **museum records** (GBIF
  occurrence density: specimens and surveys) and **citizen sightings** (iNaturalist
  observation heatmap). Real records, resolved per species; an empty map says so honestly
  rather than pretending the animal is absent.
- **`/map`** — the whole dex on one world map. Dots mark the region each animal is filed
  under, fanned out on a golden-angle spiral so none hides another. Underneath, a **global
  occurrence-density layer** for the selected group, straight from GBIF, covering every
  species in that class worldwide rather than only the catalogued ones.

Tiles are fetched by the viewer's browser, so no map traffic passes through this server. The
only server-side call is resolving a scientific name to its GBIF and iNaturalist ids, cached
for a day.

## Community photos

A student or teacher who has seen an animal can post their own photograph on its page —
*"I've seen this one too"*. Deliberately separate from the catalogue's reference imagery:

- Stored as `Sighting`, not `SpeciesMedia`, so a classroom snapshot is never mistaken for a
  credited reference photo.
- Goes to the curator queue first and appears only once approved. A curator's own post is
  live immediately.
- Capped at ten posts an hour per person.
- Free-text place only — never coordinates. This is a school project and children use it.

## Loading real animals

`npm run import:animals <count>` fills the catalogue from iNaturalist, ordered by how often
each species is actually observed, so it loads animals a classroom recognises rather than a
taxonomic dump. Balanced across groups — roughly a quarter mammals, a quarter birds, then
reptiles, amphibians, fish, insects, arachnids and molluscs.

It is honest about what it does not know:

- **Diet is recorded as "Unknown"**, never guessed. `npm run foodweb:pull` fills in real diet
  from GloBI afterwards.
- A species with no Wikipedia extract gets a summary that says a curator has not written one
  yet, rather than inventing prose.
- Habitat is left blank, which is why a freshly imported animal does not appear on the world
  map until a curator files it under a region.

### Photographs

Two routes, used for different things:

```bash
npm run images:backfill --            # animals with no photo
npm run images:backfill -- --upgrade  # also replace non-commercial ones
```

It paces itself at roughly one request a second. **Wikipedia rate-limits anonymous clients
hard**, and a 429 is indistinguishable from a missing article unless you check for it — going
faster silently halves your coverage. Override with `BACKFILL_PACE_MS` if you must.

**Wikipedia → Commons is the better route and the default.** Wikipedia resolves a scientific
name to the right article (`Panthera leo` → Lion) and its lead image is a curated,
representative photograph; Commons then gives the real creator and licence. Coverage is far
higher than iNaturalist's, and the licences are usually CC BY-SA — commercially reusable.
Only CC0, public domain, CC BY and CC BY-SA are accepted; NoDerivatives and
all-rights-reserved are skipped. Images are fetched at 960px rather than the 4000px original.

**On iNaturalist photographs:** they carry per-photo licences, and most are **CC BY-NC**.
The import accepts CC0, CC BY, CC BY-SA, CC BY-NC and CC BY-NC-SA, and skips NoDerivatives
and all-rights-reserved. Every licence is displayed with the image. That gives roughly
two thirds photo coverage — but it also means **the catalogue as loaded is non-commercial**.
If this ever needs a commercial licence, re-source those images through the Wikimedia Commons
picker, which only offers CC0, public domain and CC BY.

### Keeping photographs a sane size

The first import pulled iNaturalist originals — some 3840px wide, a few PNGs over 40 MB —
into pages that display them a few hundred pixels across.

```bash
npm run images:shrink          # resize anything over 1600px, in place
npx tsx scripts/shrink-images.ts --dry   # report first, change nothing
```

On this catalogue that took **643 MB down to 248 MB** across 198 files with no visible
difference. Each file is resized into a temporary copy, checked that it still decodes and is
genuinely smaller, and only then moved over the original, so a failure leaves the original
untouched. Formats are preserved — writing JPEG bytes into a `.png` would make the file route
serve the wrong content type. Nothing in the database changes.

## Optional: diet and measurements

Bulk-imported animals record their diet as **"Unknown"** rather than a guess. To fill that
in, plus weight, lifespan and top speed:

```bash
npm run traits:enrich
```

It needs a **free** key from [api-ninjas.com](https://api-ninjas.com) — no card, no paid
plan. Without one the script prints the three setup steps and exits; nothing else changes.

```bash
ANIMALS_API_KEY="your-key"
```

Their values are free text ("8 - 14 years", "50mph", "up to 250kg"), so each is parsed
defensively and anything unreadable is skipped rather than stored wrong. Units are converted
to kg and km/h. If the free quota runs out the script stops cleanly and tells you how far it
got, so you can re-run the next day.

> I could not test this one end to end — it needs a key I cannot create for you. The parsing
> is written defensively and fails safe, but treat the first run as a check.

## External data sources

All four are public and need no API key. Each is called only from the server, only when a
curator asks, with a generic User-Agent that identifies the software and nothing about the
person running it.

| Source | Used for | Endpoint |
|---|---|---|
| Wikipedia | lead photograph + description | `en.wikipedia.org/api/rest_v1/page/summary` |
| Wikimedia Commons | photograph credit and licence | `commons.wikimedia.org/w/api.php` |
| GBIF maps | occurrence density tiles | `api.gbif.org/v2/map/occurrence/density` |
| iNaturalist maps | observation heatmap tiles | `api.inaturalist.org/v1/heatmap` |
| OpenStreetMap | base map tiles | `tile.openstreetmap.org` |
| API Ninjas *(optional, free key)* | diet, weight, lifespan, speed | `api.api-ninjas.com/v1/animals` |
| GloBI | predator / prey / diet links | `api.globalbioticinteractions.org` |
| iNaturalist | name search, group, IUCN status | `api.inaturalist.org/v1/taxa/autocomplete` |
| GBIF | taxonomy backbone | `api.gbif.org/v1/species/match` |

None of them needs an API key, and none is paid. Each has a timeout and degrades on its own: if a provider is slow or down, the curator is told
and the manual path stays open. Override any endpoint for testing with `COMMONS_ENDPOINT`,
`GLOBI_ENDPOINT`, `INAT_ENDPOINT` or `GBIF_ENDPOINT`.

## Architecture

```
Browser ──► Next.js App Router (RSC pages + client islands)
              ├─ Route handlers:  route → auth guard → zod validation → service → data/media
              ├─ Session:  HS256 JWT in an httpOnly cookie, re-checked against the user row
              ├─ Data:     Prisma → SQLite (schema is Postgres-clean)
              └─ Media:    uploads/ served by /api/files/[...path]  (storage adapter)
```

One species schema (`src/lib/validation.ts`) backs both the editor and the CSV import.
One visibility rule (`src/lib/services/species.ts`) backs every public read.
One image resolver (`src/lib/species-image.ts`) decides what every surface shows.

### Roles

```
ADMIN    approves schools, mentors and uploads; adds, edits and publishes species; bulk import
SCHOOL   institution account; creates TEACHER accounts up to teacherLimit
TEACHER  created by a school; browses, saves, uploads models
STUDENT  self-signup; browses, saves, uploads models
MENTOR   applies directly to an admin, independent of any school; public bio profile
```

### Moving to the deck's production stack

| From | To | Change |
|---|---|---|
| SQLite | Supabase PostgreSQL | `provider = "postgresql"`, new `DATABASE_URL`, `prisma migrate deploy` |
| Local `uploads/` | Cloudinary | replace `put()`/`putBytes()` in `src/lib/storage.ts` |
| Own JWT | Supabase Auth | replace `src/lib/session.ts`; `getCurrentUser()` is the single read point |
| Server guards | + Postgres RLS | guards stay; RLS becomes defence in depth |

## Hosting assumption

The target for the demo is a **local or persistent-disk Node server** — `npm run build` then
`npm run start`, with `prisma/dev.db` and `uploads/` on a disk that survives restarts. A
serverless deploy would need the Postgres and object-storage swaps above first, because both
the SQLite file and the uploads directory are written at runtime. That migration is a separate
decision.

## Notes

- Species without a photograph show a generated square "specimen plate" built from the slug, so
  the grid is never broken and needs no image host.
- `sample-models/specimen-cube.glb` is a small valid GLB for exercising the upload path.
- Real animal GLBs are not bundled; the 3D tab falls back to a labelled illustration of the
  body shape, which the UI never calls a scan of a real animal.
