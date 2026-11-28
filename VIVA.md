# Viva reference

What the project uses and why. Every figure here was read off the running
project, not estimated.

---

## 1. Stack

| Layer | Choice | Version |
|---|---|---|
| Framework | Next.js (App Router, Turbopack) | 16.4.6 |
| UI | React | 19.3 |
| Language | TypeScript | 5 |
| Styling | Tailwind CSS | 4.3 |
| ORM | Prisma | 6.19 |
| Database | SQLite locally, PostgreSQL deployed | — |
| Validation | Zod | 4.6 |
| Auth | `jose` (JWT) + `bcryptjs` | 6.2 / 3.0 |
| 3D | `three` + `@react-three/fiber` + `@react-three/drei` | 0.187 / 9.8 / 10.7 |
| Blob storage (deployed) | `@vercel/blob` | 2.9 |

**Eleven runtime dependencies in total.** Worth saying out loud: there is no
charting library, no mapping library, no graph library and no state-management
library. Those three pieces are written by hand — see sections 3 and 4.

---

## 2. External APIs

All free. Only the last one needs a key, and the app runs fine without it.

| API | Used for | Key needed |
|---|---|---|
| **GloBI** (Global Biotic Interactions) | who eats whom — the whole food web | no |
| **iNaturalist** | species search, bulk import, photographs | no |
| **GBIF** | taxonomy matching, occurrence density map tiles | no |
| **Wikipedia REST** | lead photograph per species | no |
| **Wikimedia Commons** | licence, photographer, source page | no |
| **OpenStreetMap** | base map tiles | no |
| **Google OAuth 2.0** | "Sign in with Google" | client id + secret |
| **API Ninjas** | diet and measurements (optional enrichment) | free key |

### Things to be able to say about them

**GloBI's `eats` is not "eats".** It records a tick on a wolf and a wolf eating
a deer under overlapping terms. Asking what a grey wolf eats returned ticks,
lice and parasitic roundworms. The code uses `preysOn` / `preyedUponBy`, which
are strictly predation, and falls back to the broader `eats` only for
herbivores, where grazing records live. Parasite lineages are excluded by name.

**iNaturalist's autocomplete ignores paging.** `/v1/taxa/autocomplete` gives
much better name matching but silently returns page 1 for every request. Page 2
of any search was identical to page 1. The fix is hybrid: `autocomplete` for the
first page, `/v1/taxa?q=` for the rest, which pages properly.

**Relevance had to be ranked locally.** Sorting by observation count made
"vaquita" return ladybirds, because ladybirds are observed constantly and
vaquitas almost never. Ranking is now exact match → word prefix → substring,
with observation count only breaking ties.

---

## 3. Maps — no mapping library

`/map` is a working slippy map in about 550 lines across three files, with no
Leaflet or Mapbox.

- **Projection:** Web Mercator, computed directly — `lonToX`, `latToY`
- **Tiles:** OpenStreetMap raster tiles, attribution shown as their licence
  requires
- **Overlay:** GBIF occurrence-density tiles, so the heat layer is real
  observation data
- **Interaction:** pointer events for drag-to-pan, buttons for zoom, markers
  with hover tooltips

**Why not Leaflet:** it would have been roughly three times the JavaScript for
a map that only needs to pan, zoom and drop markers. Writing the tile maths is
about 60 lines.

**Honest limitation:** only animals with a recorded habitat appear as markers.
Most of the bulk-imported catalogue has none, so the map is sparser than the
dex.

---

## 4. The food web graph — no graph library

`/food-web` draws 635 animals and 3,664 links on an HTML canvas.

- **Layout:** force-directed, written from scratch in `src/lib/web-graph.ts`
  — repulsion between nodes, springs along edges, a weak pull to the centre,
  and a cooling factor that brings it to rest
- **Performance:** repulsion runs through a **spatial hash**, so it stays
  near-linear instead of 635² ≈ 400,000 comparisons per frame
- **Canvas, not SVG:** 3,664 edges as DOM elements makes hover unusable
- **Why the physics is outside React:** it mutates several hundred objects
  sixty times a second, which React's compiler correctly refuses to allow
  inside a component

**What it replaced and why:** the first version stacked animals into trophic
tiers. That works for a dozen animals. With 635 the longest-path tier count ran
to **93 tiers**, because food webs contain cycles — "how far up the chain" stops
meaning anything — and the picture became a column of noise.

`/food-chain` is the other view: start at a plant and grow one column at a time.
Grasses → Plains Zebra → African Lion is two clicks, each step a live GloBI
lookup.

---

## 5. Storage

**One module, `src/lib/storage.ts`, with two backends.**

- Locally: writes to `uploads/`, served back through `/api/files/[...path]`
- Deployed: uploads to **Vercel Blob** and returns its CDN URL

It picks automatically — if a blob read-write token is in the environment it
uses Blob, otherwise the local directory. Nothing above the module changes:
both paths return the same shape and the database stores whatever URL comes
back.

**Why Blob was necessary:** Vercel's filesystem is read-only and discarded
between requests, so every upload on the deployed site was silently failing.

### `/api/files` honours HTTP Range

Needed for video. Without a `206 Partial Content` response the browser has to
download the whole file before it can seek, and Safari refuses to play at all.

### Species photographs are not stored at all in production

603 species point directly at **Wikimedia Commons** via its `Special:FilePath`
redirect. Commons already serves them from a CDN and permits hotlinking as long
as the credit travels with the image — which it does, because licence and
photographer are stored on the same database row and rendered under every
photo.

That URL was derived **offline**, with no API calls: the database already stored
the exact Commons `File:` page for each image.

---

## 6. Database

**Prisma, SQLite locally, PostgreSQL deployed.** The schema is deliberately
portable:

- no native enums — roles and statuses are strings validated against a const
  union
- no scalar lists — join tables instead
- every timestamp UTC

So moving to Postgres was a provider change plus a fresh migration, not a
rewrite. 18 tables.

**Connection pooling matters in serverless.** Each function instance opens its
own connection and Prisma Postgres caps them low. Running queries against the
direct URL took production down with `FATAL: too many connections for role`.
Runtime now uses the pooled URL; migrations use the direct one, because they
cannot run through a pooler.

### Scale

| | |
|---|---|
| Species | 728 |
| Media rows | 1,086 |
| Food-web links | 25,168 |
| Links joining two catalogue animals | 5,155 |
| Habitats / ecosystems | 10 / 8 |

---

## 7. Authentication

- **HS256 JWT in an httpOnly cookie**, signed with `jose`
- **bcrypt** password hashes
- **The session is re-read from the database on every guarded request**

That last point is the one worth volunteering. The cookie proves *who you are*
and nothing else — role and approval state come from the database each time, so
revoking a teacher takes effect on their next click rather than at the next
token expiry. The cost is one query per guarded request, which on this scale is
microseconds.

**Google sign-in** is the standard authorization-code flow with an HMAC-signed
`state` parameter to prevent CSRF on the callback.

**Roles:** `ADMIN`, `SCHOOL`, `TEACHER`, `STUDENT`, `MENTOR`. Schools are
approved by an admin and then create teachers up to a seat limit enforced
server-side. Mentors apply independently of any school — that is the point of
the track, since an expert with no institution shouldn't need to find one.

---

## 8. 3D models

`@react-three/fiber` over three.js, GLB format. **Loaded only when a reader
presses "View 3D"** — three.js is far too heavy to ship on a catalogue page
most visitors will scroll past. Uploads are checked for type and size and
served through a route handler rather than the public directory, so
unapproved models stay private.

---

## 9. Likely questions

**"Why not use a library for the map and the graph?"**
Both needed a narrow slice of what the libraries do. The map pans, zooms and
drops markers — about 60 lines of Web Mercator maths against OSM tiles. The
graph needed a force layout on canvas with a spatial hash. Pulling in Leaflet
and d3 would have been several times the bundle for features that went unused.

**"Where does the data come from — did you type it in?"**
No. Species come from iNaturalist, interactions from GloBI, photographs from
Wikipedia and Commons, taxonomy from GBIF. All free and public. 24 animals were
curated by hand; the other 704 were imported.

**"How do you know the photos are legal to use?"**
Every image stores its photographer, licence name, licence URL and source page,
and all four are shown under the photo. Only reusable licences are accepted —
anything No-Derivatives is skipped.

**"What was the hardest bug?"**
Photo coverage was stuck at 69% and the script reported 518 animals with no
Wikipedia article. That diagnosis was wrong — the real number was 2. The script
was firing about eight requests a second, Wikipedia answered with HTTP 429, and
a catch-all error branch counted a throttle identically to a missing article.
Pacing at one request a second and counting throttles separately took coverage
to **99%**. The lesson isn't "add retries" — it's that a catch-all error branch
destroyed the evidence needed to diagnose it.

**"What would you do next?"**
Client-side uploads to Blob, so files over 4.5 MB work on the deployed site —
Vercel caps serverless request bodies there. Real occurrence coordinates for
the 704 animals with no habitat, so the map fills in. And habitat data for the
bulk imports generally.

---

## 10. Known gaps — say these before you're asked

- Most imported animals show **diet: Unknown**. It is never guessed; a wrong
  fact in a teaching tool is worse than a missing one. `npm run traits:enrich`
  fills it from API Ninjas with a free key.
- Only the **originally curated animals appear on the map**, because bulk
  imports have no habitat recorded.
- **125 of 728 species** have no Commons photo and fall back to a generated
  plate.
- Uploads over **4.5 MB** fail on the deployed site (Vercel's request-body
  limit). Locally there is no such limit.

More detail on the decisions and the bugs is in `DEVLOG.md`.
