# Virtual Zoo — "A Living Library of Earth's Life"
## MVP build plan (demo-ready)

Derived from `Strategic Pitch Presentation.pdf` (MVP System Design deck).

---

## 1. What the deck promised

| Deck layer | Deck choice | MVP build choice | Why |
|---|---|---|---|
| Frontend | Vercel-hosted web UI, search + profile pages, 3D/video players | **Next.js 16 App Router + Tailwind 4** | Same thing. Deploys to Vercel unchanged. |
| Backend API | Vercel functions, auth guard → validation → service logic | **Next.js Route Handlers + server actions**, same 4-stage pipeline | Identical request flow, one codebase. |
| Auth | Supabase Auth (JWT + session) | **Own JWT session** (`jose`, httpOnly cookie) + bcrypt | No external account needed to demo. Same JWT/session shape, swappable. |
| Database | Supabase PostgreSQL, RLS + constraints | **Prisma + SQLite now, Postgres-ready schema** | `DATABASE_URL` + provider swap = Supabase. Schema avoids SQLite-only features. |
| Access control | RLS row-level policies | **Server-side guards** (`requireRole`, ownership checks) | RLS can be layered on after the Postgres move; guards are what the API actually enforces. |
| Media | Cloudinary CDN | **Local `/uploads` + route handler**, pluggable storage interface | No account needed; one adapter file to switch to Cloudinary. |
| 3D | WebGL + Three.js, "only for supported assets" | **@react-three/fiber + drei**, GLB/GLTF allowlist | Exactly as specced, incl. the supported-format gate. |
| Bulk import | Versioned CSV → validate → map → upsert | **CSV import endpoint + seed script** | Covers objective 2 data loading. |
| Redis | "optional later" | **Not built** | Deck itself defers it. Source of truth stays Postgres. |

## 2. Roles & permissions

```
ADMIN      full control; approves schools, approves mentors, moderates uploads
SCHOOL     an institution account; creates TEACHER accounts up to teacherLimit
TEACHER    created by a school; browses, uploads 3D models + media (pending review)
STUDENT    self-signup; browses, uploads 3D models (pending review)
MENTOR     applies independently of any school; needs direct ADMIN approval; public bio profile
```

Approval gates:
- `School.status` = PENDING → APPROVED/REJECTED by admin. School cannot create teachers until APPROVED.
- `MentorApplication.status` = PENDING → APPROVED/REJECTED by admin. Bio/expertise/links captured at apply time.
- `Model3D.status` + `MediaAsset.status` = PENDING → APPROVED/REJECTED (admin moderation).
- Teacher seats: `School.teacherLimit` enforced server-side on every create.

## 3. Data model (11 tables)

`User` · `School` · `MentorApplication` · `MentorProfile` · `Species` · `Habitat` ·
`Ecosystem` · `SpeciesMedia` · `Model3D` · `Favorite` · `AuditLog`

Species carries the Pokédex payload: `dexNumber`, taxonomy, conservation status,
diet/type badges, stat block (size/weight/lifespan/speed), habitat + ecosystem relations,
fun facts, media, 3D models.

## 4. API surface (maps to the deck's 4 objectives)

**Objective 1 — Authentication**
- `POST /api/auth/register` (student / school / mentor-application)
- `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`

**Objective 2 — Species catalogue**
- `GET /api/species` (search, filter by type/habitat/conservation, paginate)
- `GET /api/species/:slug`
- `GET /api/habitats`, `GET /api/ecosystems`
- `POST /api/import/species` (admin, CSV bulk upsert)

**Objective 3 — Media & education**
- `POST /api/upload` (image / GLB; type + size allowlist)
- `POST /api/species/:id/models`, `GET /api/models/:id`
- `POST /api/favorites`

**Objective 4 — Admin & moderation**
- `GET/POST /api/admin/schools/:id/approve|reject`
- `GET/POST /api/admin/mentors/:id/approve|reject`
- `GET/POST /api/admin/models/:id/approve|reject`
- `POST /api/school/teachers` (seat-limited)

Every handler runs: **route → auth guard → zod validation → service logic → data/media**.

## 5. Screens

- `/` landing — hero, live counts, featured species
- `/dex` — Pokédex grid: dex number, art, type badges, search + filters, keyboard nav
- `/dex/[slug]` — profile: stat bars, taxonomy, habitat, conservation meter, gallery, **3D tab**
- `/dex/[slug]/3d` — fullscreen 3D viewer (orbit, auto-rotate, env lighting, wireframe toggle)
- `/login`, `/register` (student / school / mentor tabs)
- `/dashboard` — role-aware home
- `/dashboard/upload` — 3D model + image submission
- `/dashboard/school` — teacher roster, seats used / limit, create teacher
- `/dashboard/admin` — approval queues (schools · mentors · models)
- `/mentors`, `/mentors/[id]` — public mentor directory + bio

## 6. Explicitly out of scope for the demo

Redis cache · Cloudinary account · real Supabase project · email verification ·
holographic hardware output · payments · teacher video hosting (links only) · mobile app.

## 7. Risk notes

- Real animal GLB assets aren't bundled (licensing/size). The viewer renders uploaded GLBs and
  falls back to a procedural stand-in so the 3D tab always demos.
- SQLite file DB is committed-friendly for a demo; move to Postgres before multi-user load.
