# Animal Pokidesk · Final build brief

**Build for the Sunday, 29 November 2026 demo (India time).** Give this entire file to the coding agent in the existing `animal-desk` repository. The sections below form one implementation prompt, in build order.

## Assignment

Finish **Virtual Zoo**, the public name already used in Animal Pokidesk, as a classroom animal field guide. A student should be able to start at a habitat, discover an animal, inspect its photo or 3D model, save it, and find it again. A curator should be able to add the next animal, choose a credited photograph, and publish it without opening a code editor.

Deliver the working application and a short demo walkthrough. **Building the tools for entering data is in scope. Populating the catalogue is a later task.** Use existing records for browsing. Exercise changes against a disposable database copy and a separate uploads directory. Preserve the working database, uploads and uncommitted changes. The current seed script deletes existing records before repopulating them.

## Start from the actual project

Read `AGENTS.md` and the relevant guides under `node_modules/next/dist/docs/` before writing code. Read `README.md`, `PLAN.md`, `DESIGN.md` and `prisma/schema.prisma`, then check the actual routes. Some screens in the older plan are proposals. Keep Next.js App Router, TypeScript, the existing Tailwind styles, Prisma/SQLite, sessions, roles and local media storage for the demo.

| What exists in the source | What to finish |
| --- | --- |
| Searchable Dex, species pages, habitats, favorites and role dashboards | Connect discovery to a complete saved collection. The dashboard currently shows at most four favorites. |
| Habitat cards open a filtered Dex. Ecosystem cards display counts but have no link. | Let both open matching published animals. Apply the same visibility rule to counts and results. |
| Catalogue queries check `published`. Direct slug lookup and species-page metadata can read unpublished records. | Make publication consistent before introducing a draft editor. Check list, detail, metadata, public API and saved cards. |
| Cards accept a hero URL. The home feature has a separate fallback that always selects the big-cat illustration. | Share the photo and illustration selection across the home feature, cards, profile and collection. |
| Admin CSV import writes as soon as a file is selected. Unknown habitats can silently become empty. | Add single-entry editing, a preview before bulk writes, and actionable field errors. |
| Model submissions, approval queues and an interactive Three.js viewer exist. | Keep the submission and approval path working. Open the viewer on demand from a species profile. |

## One-day work plan

Time boxes are estimates for one developer familiar with the repo. Each block ends with something demonstrable.

| Order | Budget | Work | Exit check |
| --- | --- | --- | --- |
| 1 | 30 min | Start the existing app, record baseline lint/build issues and walk the student and curator routes. Set up the disposable database and media directory. | Open an existing species. Reach the admin import screen using an existing demo account. |
| 2 | 90 min | Build the curator species list, create/edit form, shared validation and public draft visibility rules. | An admin creates a draft, previews it, publishes it and edits it again at the same public URL. |
| 3 | 60 min | Add a Wikimedia Commons candidate picker, credit storage and manual photo upload. Connect the chosen photo to all public surfaces. | One approved photo survives refresh. A provider failure still permits manual upload and leaves the species readable. |
| 4 | 60 min | Split CSV preview from commit in the admin UI. Reuse the editor's validation and identity rules. | Cancel writes zero records. Importing the same accepted file twice creates no duplicates. |
| 5 | 90 min | Finish public navigation, habitat and ecosystem filtering, photo-first profiles and the full collection page. | Complete the student journey on a phone, including returning to filtered results. |
| 6 | 75 min | Exercise the release checks below, fix failures and update run and demo instructions. | Start the production build and complete both walkthroughs against persistent local storage. |

Allow another 30 minutes for integration issues. If time slips, cut animated transitions, extra gallery controls and dashboard cosmetics first. Keep manual entry, import preview, credited photos, the student journey and verification in the release.

## Pages and interactions

| Route | What the person can do |
| --- | --- |
| `/` | Lead with one featured animal drawn from the catalogue. Show its name and image beside **Explore the Dex** and **Browse habitats**. Put classroom contribution information below discovery. If the catalogue is empty, the page still offers clear navigation. |
| `/dex` | Search by common or scientific name, combine existing filters, sort, paginate and clear selections. Include ecosystem filtering. Keep search, filters and page in the URL. Changing a filter resets pagination. Browser Back restores both the results and visible controls. |
| `/dex/[slug]` | Show the name, photo and credit first. Follow with habitat, conservation label, measurements with units, taxonomy and any available facts. Show unknown values honestly. Distinguish game-style ratings from biological measurements. Offer **Save**, **View 3D** and a return to the filtered Dex. Load WebGL on request. Label a procedural model as an illustration and retain the photo if WebGL fails. |
| `/habitats` | Open a filtered Dex from either a habitat or ecosystem. Show counts of published entries and an understandable empty state for an empty region. |
| `/dashboard/collection` | Show every animal saved by the signed-in user, with an open-profile link and a remove action. Link here from the dashboard preview. A first-time user sees **Explore the Dex**. An anonymous visitor who chooses Save can sign in and return to the same animal. |
| `/dashboard/admin/species` with child routes `new` and `[id]/edit` | Give curators a searchable list with draft/published status, **Add animal**, **Edit**, **Preview**, and a link to bulk import. Use one editor for create and edit. Enforce the existing admin role on reads of drafts and all writes. |
| `/dashboard/admin/import` | Offer a downloadable CSV template, file preview, row-level errors and an explicit confirmation showing how many records will change. |
| Existing mentor, school, login, registration, contribution and review pages | Keep these routes reachable from the appropriate menus. Preserve the existing registration roles, school seat limits, mentor approvals and model moderation. |

Use the existing teal, white surfaces, typography and square cards. Give photographs room and keep names readable on narrow screens. Use a short credit beneath the profile image and an accessible credit link wherever the image is reused. Fix the header breakpoint where desktop links and the mobile menu are both hidden. Replace the MVP footer and inaccurate PostgreSQL label with useful navigation. Support keyboard focus, visible form labels, reduced motion, and feedback when saving, filtering or retrying fails.

## How curators will add data

**One animal.** Start from **Dashboard → Species → Add animal**. Reuse the existing rules for Dex number, common name, scientific name, primary type, diet, conservation and summary. Group optional fields under habitat/ecosystem, taxonomy, measurements, facts and media. Use selectors for known habitats and ecosystems, and label measurement units in the form. Keep entered values after validation errors. New records from the editor begin as drafts. An explicit Publish action makes a complete entry public. Existing published records keep their status and URL through edits. A photo is optional.

**A spreadsheet.** Selecting a CSV previews creates, updates and rejected rows without writing. Match by unique Dex number. Show duplicate numbers, conflicting slugs, malformed fields and unknown habitat/ecosystem references with row and field names. Support quoted commas, quotes and multiline descriptions. Show which fields an update will change. Omitted or blank optional CSV values preserve existing values on update. Make intentional clearing available in the editor. On confirmation, revalidate the accepted rows, apply the displayed changes together and return actual counts. Preserve the existing import endpoint contract for other callers where possible. Make publication status explicit in the import preview. Keep existing records' status on update.

**A photo.** Add **Find photo** beside the image field. Search Wikimedia Commons from the server using the scientific name first. Show up to five raster-image candidates with a thumbnail, title, creator, license and original file page. The curator checks species identity and selects one. Keep manual upload with the same credit fields available when there is no usable match. Use the existing upload and storage abstractions.

For lookup, use the Commons Action API at `https://commons.wikimedia.org/w/api.php` with `action=query`, `generator=search`, `gsrnamespace=6`, `gsrsearch=<scientific name>`, `gsrlimit=5`, `prop=imageinfo`, `iiprop=url|mime|extmetadata`, `iiurlwidth=640` and `format=json`. Send an identifying User-Agent and handle empty results, timeouts and rate limits. Use plain text for provider-supplied credit metadata. Offer only candidates with a verifiable reuse basis. For the first release, support CC0, documented public domain and CC BY licenses whose conditions the UI can display. Record the creator, work title, source page, license/version and link where applicable, plus any modification note.

Store the selected image in persistent media storage with its credit. Reuse `SpeciesMedia` and the existing hero-image path, adding only the missing metadata or relation. Keep older hero URLs and records readable. Public pages read the saved choice. An unavailable image falls back once to the species illustration. Lookup runs only when a curator asks. Building and testing the picker does not require a catalogue-wide photo import.

### Provider references

These references document the search and metadata parameters. The planning environment could not reach the live Commons endpoint. During the photo-picker block, run one lookup for an existing scientific name from the intended demo machine and verify that the file page, thumbnail and credit agree before connecting the UI.

[MediaWiki search](https://www.mediawiki.org/wiki/API:Search) · [Image information and thumbnails](https://www.mediawiki.org/wiki/API:Imageinfo) · [Commons metadata fields](https://www.mediawiki.org/wiki/Extension:CommonsMetadata) · [Commons reuse and attribution](https://commons.wikimedia.org/wiki/Commons:Reusing_content_outside_Wikimedia) · [API etiquette](https://www.mediawiki.org/wiki/API:Etiquette).

## Release checks and handoff

1. **Student walkthrough.** Home → Habitats → filtered Dex → species → Save → sign in if prompted → save → Collection. Refresh, reopen the profile, inspect its model and return to the filtered results. Remove a favorite and verify the change survives refresh.
2. **Curator walkthrough.** On the disposable copy, create one test draft. Confirm its URL and public API are unavailable while signed out. Preview it as admin, select or upload a credited photo, publish, edit the common name and reopen the original URL. Verify the photo and credit from the home feature when selected, Dex, profile and collection. Confirm a non-admin cannot publish.
3. **Bulk import.** Preview one new row, one update and one invalid row. Cancel and compare record counts. Then confirm the valid changes, inspect row errors, and repeat the import. Confirm that the updated record kept its photo, optional values, slug and publication status unless the preview showed an intentional change.
4. **Failure and layout checks.** Exercise zero search results, an empty collection, provider timeout, missing image, missing model and unavailable WebGL. Check navigation at 390, 700 and 1280 pixels, keyboard-only use, and pending/approved model visibility. Smoke-test school and mentor dashboards.
5. **Run it like the presenter.** Run `npm run lint`, `npx tsc --noEmit`, and `npm run build`. Start the built app with `npm run start`. Verify the test record, selected photo and favorite survive a server restart. Document the exact migration and startup steps for an existing database. Keep any first-time demo seed instructions explicitly scoped to an empty/disposable database.
6. **Deliver.** Update the README with exact run commands, the two data-entry paths, photo-credit instructions, and a three-minute demo script. Report what passed, any remaining blocker and the hosting assumption. The deadline target is a working local or persistent-disk Node demo. A public hosting migration is a separate decision.
