# Architecture

Testimony.io collects customer testimonials through one shareable link per
project, lets the team approve them, and displays matching approvals in an
embeddable widget, on a public Wall of Love or through a public JSON API.

## Stack

- **Next.js 16** (App Router, React Compiler, typed routes) renders the
  dashboard, the public collection page, the wall and the embed.
- **Convex** is the backend: database, queries, mutations, and file storage.
  Every dashboard query is a live subscription, so the UI updates without
  refetching.
- **Convex Auth 2** signs users in with Google or GitHub. Development
  deployments can also turn on email + password (see
  [deployment.md](./deployment.md#local-development)). Sessions use the SSR
  setup: the refresh token lives in an `httpOnly` cookie set by the route
  handlers under `src/app/auth/`, and `src/proxy.ts` refreshes the access
  token before rendering. Cookie-free visits to the public form and the
  prerendered sign-in page skip session refresh.
- **Convex Rate Limiter** (`@convex-dev/rate-limiter`, registered in
  `convex/convex.config.ts`) throttles the public collection form.
- **Vercel** hosts Next.js and its CDN caches the wall, embed and public API;
  **Convex Cloud** hosts the backend. See [deployment.md](./deployment.md).

At the 100-session limit, the pnpm patch for Convex Auth checks the oldest
session first. If its last refresh predates the creation of the second
session, it can be evicted immediately. Otherwise it batches the remaining
lookups to find the least recently refreshed session.

The app's query and mutation modules opt in to Convex's experimental
context reuse. The session, username, password and rate limiter modules
opt in through pnpm patches. This saves repeated module initialization.
Keep request data and identity inside handlers. Session, membership and
rate limit checks still run against the current data in Convex.

Development password hashing uses the SIMD build from `@phi-ag/argon2`.
The pnpm patches let Convex reuse the WebAssembly instance and clear the
temporary input and output buffers before freeing them. Every sign-in
still runs a full password verification. The Argon2id v19 format stays
compatible with Convex Auth 2.0.0 (16 MiB, three passes, one lane, a fresh
16-byte salt and a 32-byte digest). Recheck compatibility in both directions
when upgrading these packages.

The deployment flag selects the password handlers when Convex loads the
module. Disabled deployments reject requests before looking up accounts.
Development password sign-ins leave profile updates to `fillDevProfile`.
Updating the same user during an immediate sign-in would cause Convex to
retry the password check. For these accounts, `lastSignedInAt` records the
initial sign-up. OAuth sign-ins update it on each login.

## Data model

Defined in `convex/schema.ts`.

| Table             | Purpose                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------- |
| `users`           | Profile from the OAuth provider and the user's active project.                                            |
| `projects`        | A product or site. `slug` is unique and fixed at creation; `isCollecting` and `prompt` drive `/c/<slug>`. |
| `domains`         | Optional unique hostname, ownership challenge and Vercel verification state for a project.                |
| `members`         | Who can access a project, with a role (`owner` or `member`).                                              |
| `testimonials`    | A submission: text, optional rating, customer details, avatar in file storage, and `status`.              |
| `testimonialTags` | Private tag assignments indexed by testimonial and by project, tag, status, priority and submission time. |
| `widgets`         | Named project widgets with independent settings, tag filters and public IDs for embeds and API calls.     |
| `widgetViews`     | One aggregate per viewed widget, with a total, up to 180 UTC days and a per-minute write cap.             |

A testimonial's `status` is `pending` until a member reviews it, then
`approved` (eligible for display) or `archived` (kept, shown nowhere). The
dashboard approves and archives. Undo restores the previous status. Only
archived testimonials can be deleted. Members can feature or unfeature an
approved testimonial. Archiving it or moving it back to pending clears the
pin, even if the team later approves it again.

Creating a project also creates the owner membership and first widget, and makes
the project active for its creator. Renaming a project never changes its slug,
so shared links keep working.

## Access control

Every function that reads or changes project data calls `requireMember`
(`convex/lib/access.ts`) with the project id, and throws "Project not found"
for anyone outside the project. Functions that receive a document id (a
testimonial or a widget) load the document first and check membership on its
`projectId`. The client never decides access.

Public functions are limited to what anonymous visitors need:

- `domains.resolve` returns the public slug for an active hostname only.
  Domain management requires owner membership. See [custom domains](./custom-domains.md).
- `collect.getForm`, `collect.generateAvatarUploadUrl`, and `collect.submit`,
  keyed by the project slug and refused while the project is paused.
- `permissionRequests.get` and `permissionRequests.respond`, limited to one
  open request identified by its private token.
- `widgets.getPublic`, which returns only approved testimonials and display
  settings. It excludes widget names, tag names and the filter. Any site may embed a widget
  or call the public API, with no key or domain list. The widget id identifies a
  widget; it is not a secret.
- `widgets.getWall` looks up the project by slug and adds only the project
  name to the same public widget data.
- `testimonials.getPublic` returns one approved quote and the project name.
  It uses the same public fields as the widget and never reads tag assignments.

The canonical wall, embed and `/api/v1/` skip session handling in `src/proxy.ts`
so the CDN can cache them. Custom hostnames bypass auth and caching entirely.

## Dashboard

Each project has a private workspace at `/projects/<slug>`. The URL selects
the project from the user's memberships. Unknown and inaccessible slugs show
the same unavailable screen. Opening another project in a second tab leaves
the first tab on its own project. Renaming keeps both the private workspace
URL and the public collection link stable.

| Page         | Route                           | What it does                                                                |
| ------------ | ------------------------------- | --------------------------------------------------------------------------- |
| Dashboard    | `/projects/<slug>`              | Project metrics, inline pending review, collection link and widget preview. |
| Testimonials | `/projects/<slug>/testimonials` | Add, import, export and review written testimonials.                        |
| Collect      | `/projects/<slug>/collect`      | Share the form, pause submissions or change the question.                   |
| Display      | `/projects/<slug>/display`      | Manage widgets, open the public wall and copy each embed or API URL.        |
| Settings     | `/projects/<slug>/settings`     | Owners can rename the project and manage email, domains and webhooks.       |
| Account      | `/projects/<slug>/account`      | Edit the user's profile across projects while keeping the workspace open.   |

In **Collect → Email campaigns**, owners can [request testimonials by
email](./email-campaigns.md). The `campaigns` table holds the queue and
counts. The `campaignRecipients` table stores project-scoped opt-outs.
Only `campaigns.unsubscribe` is public to recipients with a private token.

In **Collect → Branding**, any project member can preview a logo and accent
color, then save or reset them. The collection form uses the same branding
when embedded. Without `projects.branding` it keeps the theme defaults.
Widgets and the wall use their own settings.

The browser converts a PNG, JPEG or WebP up to 2 MB into a static PNG at most
320 pixels on either side. `branding.save` accepts image bytes, checks the PNG
header, dimensions and size, and stores a new file in Convex. It deletes the
old logo on replacement or removal. Logos cannot be reused as testimonial
avatars. Only an open form returns branding from `collect.getForm`, limited to
the resolved logo URL and six-digit hex color.

The shared projects layout fetches memberships with the request's Convex token
for the first render. The live membership query takes over when it resolves.
The project switcher links directly to each dashboard. Switching also saves
the default project for future visits to `/` and old bookmarks such as
`/testimonials?status=approved`. These redirects preserve the query and
fragment. The proxy resolves direct document requests before the app loads.
Client navigations use the live current project. Sign-in carries a requested
workspace path and query through `/sign-in?next=…`. The public form remains
at `/c/<slug>`.

The main layout follows the device color scheme by default. The header menu
stores the user's Light, Dark or System choice in browser storage under
`testimony-theme`. It applies across projects, sign-in, onboarding and public
forms in that browser. Embedded widgets use their own theme. Auto widgets
and their previews follow the viewing device.

Signed-in users with no project at `/` go to `/onboarding`. Creating a project
opens its own dashboard. Widget
settings are `layout` (grid, list, carousel, single, masonry or badge),
`order` (newest or oldest), `theme` (light, dark, auto), `accentColor`,
`showRating` and `showAvatar`. Settings save automatically and the preview
shows them before they save.

The dashboard shows the newest four pending submissions and the newest three
approvals. The average covers rated testimonials among the newest 100 approvals.
The widget snapshot requests the first two quotes in public display order
separately. Carousel and badge snapshots use the full widget selection so the
slide count and rating match the embed. Tags and pins leave the dashboard
metrics and recent approvals unchanged.
Desktop sidebar state persists in the `sidebar_state` cookie and is read by the
private layout.

In development, the dashboard dataset switcher selects read-only examples with
`?data=demo`, `worst`, `empty`, `one` or `caught-up`. Live removes the parameter.
The examples only replace the overview. Navigation stays in the project named in the URL.

## Flows

### Collecting a testimonial

Members can enable [optional video testimonials](./video-testimonials.md) in Collect.

1. A member shares the project's link, `/c/<slug>`, from the Collect page (or
   the first-run state of the Testimonials page). It takes any number of
   submissions. **Embed form** beside the link shows copyable HTML for
   the same page at `/c/<slug>?embed=1`. It drops the full-page spacing and
   minimum height so the iframe can shrink after submission. Forms and display
   widgets share `public/embed.js`, which checks the origin and sending
   window before resizing. With the script omitted, the iframe scrolls at
   its initial height. The form itself needs JavaScript to submit.
2. `src/app/(main)/(public)/c/[slug]/page.tsx` loads `collect.getForm`: the
   project name and the question to ask, or a "not found" or "paused" page.
   On Collect, members can turn on **Guided questions** below the main
   question. They can edit or reset the three starter prompts and save one
   to three distinct, single-line questions of up to 100 characters each.
   Saving with the switch off clears `projects.guidedQuestions`, the default
   for new and existing projects. Only open forms show these optional hints
   above the single testimonial field. The headline and submission format
   stay the same.
3. An optional cropped avatar goes to Convex file storage through an upload
   URL from `collect.generateAvatarUploadUrl`.
4. `collect.submit` validates the fields (limits shared with the form in
   `convex/lib/collect.ts`) and stores the testimonial as pending. A hidden
   honeypot field drops naive bots, and the Convex rate limiter caps
   submissions and uploads per project; review before publishing is the real
   defence.
5. When [email is configured](./deployment.md#submission-emails), the insert
   schedules `submissionEmails.notifyOwner` unless the owner has opted out.
   The job rechecks that the testimonial is pending and the project still
   allows emails. It sends only to the current owner's verified address.
   The Convex Resend component handles delivery and retries, deduplicating
   by testimonial ID. A delivery failure leaves the submission intact.
   The email links to pending reviews and project settings and omits customer
   details. Only the owner can read or change `projects.submissionEmails`,
   which defaults to on for existing and new projects.
6. After the insert, `collect.submit` returns the project's optional
   `thankYou` settings. Members preview and save them on Collect. A blank
   heading keeps the personal greeting. A message adds plain text above
   the review notice. An optional labeled HTTPS link opens in a new tab
   only when clicked, including from an embedded form. The submission preview
   and review notice remain visible. Saving empty fields removes the settings
   and restores the original confirmation. The default and honeypot responses
   are both `null`. Failed submissions leave the form open.

Known trade-offs, accepted for now:

- Convex sees no IP address, so the rate limit is per project. A determined
  bot can use it up and briefly block real customers; pausing collection and
  archiving the spam is the recovery.
- A photo uploaded by someone who then leaves the page stays in file storage
  unreferenced. Uploads are rate limited, which bounds this.

### Adding existing feedback

On Testimonials, a project member can add written feedback even when the
public form is paused. `testimonials.addManual` requires confirmation that the
customer allows publication. It stores the member's user id and an optional
private source reference (up to 500 characters) in `manualEntry`. The
testimonial's creation time records when permission was confirmed.

Both paths use `pendingSubmission` for validation and start in Pending.
Only public submissions trigger owner emails.
Members can see the source on the review card. The public widget, wall,
individual links and API receive only the fields selected by
`publicTestimonial`, even after approval.

### Asking for permission to use existing feedback

On Testimonials, **Permission requests** lets a member prepare a quote,
attribution and optional rating, then copy a link to send personally. Anyone
with that link can respond once. It establishes possession of the link and
doesn't verify identity. No email is sent. Members can see the status and
cancel an open request, even when the public collection form is paused.

The non-indexed `/permission` page reads the random token from the URL
fragment so it stays out of HTTP requests to Next.js. Only the quote, project
name, website-use terms and expiry reach the recipient. The name and terms
are fixed when the link is created. A scheduled mutation retires the token
after seven days and refreshes open pages. Reads and responses check expiry
independently. Canceling or answering retires the token immediately.

The `permissionRequests` table keeps proposals out of testimonials, CSV
exports and public displays.
Acceptance closes the request and creates one pending testimonial in the
same transaction. Its `customerConsent` records the request ID, acceptance
time and optional private source separately from a member's `manualEntry`.
Only ordinary member approval makes the quote public. Permanently deleting
an archived testimonial removes its linked request too.

### Moving written testimonials by CSV

Members open **CSV** in the Testimonials header. Owners see **CSV & Sheets**
and can set up [hourly Google Sheets imports](./google-sheets.md).
The template and export use
UTF-8 with the following comma-separated header and column order.

```csv
quote,name,title,company,rating
"The team said ""yes"", and we shipped.",Renée Li,Designer,"Oak, Inc.",5
"An easy first week.
I could start on day one.",Sam Lee,,,
```

Keep all five columns. Use double quotes around commas, line breaks or double
quotes and double each embedded quote. Outer whitespace is trimmed. A quote
takes 10–5,000 characters and a name takes 1–100. Title and company are
optional with up to 100 characters each. Leave rating blank or use an integer
from 1 through 5. Error messages count CSV records starting with the header
as row 1, so a multiline quote counts as one row.

The browser checks the file (up to 250 testimonials and 2 MiB) and shows a
count before asking for publication permission for every row. Split larger
files into batches with the same header. `testimonials.importCsv` checks
membership, permission and each row again. One mutation adds the entire
batch as pending manual entries or saves nothing. Each import creates new
records, even for previously imported quotes. No owner email is scheduled.

`testimonials.exportPage` checks membership on every page and reads the
project's creation-time index newest first, across all statuses regardless
of the selected tab or search. It returns only the five fields above. The
browser follows the cursors to the end and downloads a UTF-8 file with a BOM.
To keep spreadsheet formulas as text, export prefixes formula-like text
(including leading `=`, `+`, `-` or `@`) and literal leading apostrophes
with an apostrophe. Import reverses that escape. Double a leading apostrophe
in a hand-written file if it would otherwise escape a formula or apostrophe.

### Reviewing

The Testimonials page has a tab per status with counts. Pending comes first.
Every move shows a toast with Undo. Search matches quote, name, title and
company within the selected tab. The queue requests counts and the first 12
records together. It fetches the next page near the end of the visible results
and continues paging when the filtered results fit on screen. It only reports no
matches after exhausting the tab.

Members can edit up to 10 comma-separated tags per testimonial in any tab.
Tags are lowercased, trimmed, limited to 32 characters and deduplicated after
collapsing whitespace. Each assignment stores submission time, status
and featured priority. Changes to the quote and its tag assignments happen
in the same transaction. The member-only tag picker skips duplicates by
seeking past each distinct tag in the project index.

### Downloading a social image

Members can open **Create image** on an approved card in Testimonials.
The collection form covers website use. Download requires a separate
confirmation of social sharing permission each time the editor opens.
The confirmation is local to the dialog.

The browser exports the preview canvas as a square (1080 × 1080), portrait
(1080 × 1350) or landscape (1200 × 630) PNG. It draws the quote, customer
name, role and company, optional photo and a local logo or the project name.
An unreadable logo falls back to the name. An unavailable photo is omitted.
The renderer wraps and scales the full text and blocks download if it still
cannot fit. Tags, private sources and other review data stay off the canvas.
No logo or generated image is uploaded, stored or posted by the app.

### Embedding the widget

Members can create, rename and switch widgets on Display. The first row in
the project's `by_project` index is always the original widget because the
index orders by creation time. It powers the wall and dashboard and cannot
be deleted. Display opens on that widget and falls back to it if the selected
widget disappears. The picker shows “Main widget” for an unnamed row, so
existing projects need no migration. Names are private and unique within a
project, ignoring case and extra whitespace.

Each widget keeps its own ID through renames. Deleting an additional widget
retires its embed and API URL after caches refresh. Testimonials are untouched.
The selected ID keys the form, live preview and install snippets. Pending
autosaves flush to the widget that was edited when switching. The preview uses
the embed renderer (`src/components/widgets/`). The snippet pairs an iframe of
`/embed/<widgetId>` with `public/embed.js`.

New widgets start with all approvals. Selecting one tag saves `widgets.tagFilter`
separately from appearance settings. A tag with no matches returns no quotes
until an approval matches or a member clears the filter.

The wall, embed, both previews and JSON API share `listPublic`. It selects
approvals matching the saved tag, reads featured quotes first, and fills the
remaining slots with other matches. Each group uses the widget's newest-first
or oldest-first order. The tag and testimonial indexes both include status
and featured priority before submission time, so a matching pin outside the
first 100 enters the widget without scanning the project.

- `/embed/<widgetId>` is a Server Component under the `(embed)` route group
  with its own minimal root layout. It is statically cached per widget and
  revalidated in the background every 60 seconds, so a change reaches sites on
  a page load about a minute later. An open page doesn't update live.
- Inside the iframe, `embed-resize.tsx` posts the content height to the parent
  window on load and on every size change.
- `embed.js` resizes every widget iframe on the page from those messages,
  checking the sender's origin and window. Without the script the iframe keeps
  the height in its style attribute and scrolls.
- The renderer receives up to 100 matching approvals. Cards share a stylesheet
  scoped to `.tm-root`, with the theme and accent as CSS variables. Grid wraps
  across rows, list stacks cards and masonry flows down responsive columns.
- Single quote shows the first match. Carousel starts there and changes only
  on a button press or a left or right arrow key with a control focused.
  One quote needs no controls.
- The rating badge averages only rated matches and shows the number of
  ratings. With no ratings or with ratings hidden, it shows the number of
  matching testimonials. An empty selection leaves the embed empty.

#### Widget views

Display subscribes to `widgets.getViews` for the selected widget and, optionally,
one other widget from the same project. Each subscription checks membership
and reads one aggregate by widget ID. The charts share a scale. Renaming a
widget preserves its history. Deleting it removes the aggregate.

Members can choose 7, 30 or 90 UTC calendar days, including today so far.
Display compares the selected range with the preceding range of equal length
only when both have full coverage. A zero baseline shows the change in words
without a percentage. **Daily counts** lists both widgets by date. Each widget
has its own CSV download (`date_utc,views`) for the selected range. Unavailable
counts are blank in the file and marked unavailable in the table.

The first day returned by `widgets.getViews` marks the start of known history.
New counters begin with the first view. Existing counters keep their saved
week and lifetime total without a migration. If the saved days account for
every lifetime view, the query skips any leading zeros the old counter
added before its first view. Dates before coverage are unknown. Gaps
after it count as zero. On a new day the next view trims the array to the
last 180 days, keeping a zero at the boundary if needed to preserve coverage.
The lifetime total never rolls off.

The cached iframe watches the rendered widget with `IntersectionObserver`.
Once it enters the viewport in a visible tab, the iframe sends one
best-effort POST to `/embed/<widgetId>/view`, omitting credentials and
referrer. Existing snippets work without changes. Empty widgets, standalone
pages, previews, the wall and public API reads do not send views.

`widgets.recordView` accepts only the public widget ID, checks it still
exists and increments the aggregate using server time. It stores no events,
visitor IDs, cookies, IP addresses or referrers. Counts are approximate
views. Reloads count again, blocked requests can be missed and anyone with
the ID can submit a view. Each widget accepts at most 300 increments per
UTC minute, so bursts or spam can crowd out legitimate views.

### Sharing the Wall of Love

Display links to `/wall/<slug>`, a standalone page with the project name and
the same selection, appearance and 60-second revalidation as the embed.
Carousel, single quote and badge use a grid on the wall so visitors can read
every matching quote. The wall shows an empty message when no approvals match.
Unknown slugs return 404. Renaming the project keeps the link stable, and
pausing collection leaves the wall up.

### Sharing a single testimonial

Members can copy `/t/<testimonialId>` from an approved card. The ID stays
stable through project renames. Pausing collection or filtering the widget
doesn't change access to the link.

The standalone page bypasses the auth proxy and checks approval on every
request without caching the response. Archiving or moving a quote back to
pending makes the next request return the same 404 as a malformed link or
missing quote. Approving it again restores the original link.

### Public API (v1)

For developers who render testimonials with their own markup. Fetched on
their server, the quotes are part of their page's HTML, which an iframe can't
offer. The Display page shows the URL and a fetch example under the embed
snippet.

`GET /api/v1/widgets/<widgetId>` (`src/app/api/v1/widgets/[widgetId]/route.ts`)
reads `widgets.getPublic` uncached and maps it in `src/lib/public-api.ts`:

```json
{
  "testimonials": [
    {
      "id": "…",
      "text": "…",
      "name": "Ada Lovelace",
      "title": "Founder",
      "company": null,
      "rating": 5,
      "avatarUrl": null,
      "videoUrl": null,
      "createdAt": "2026-01-02T00:00:00.000Z"
    }
  ]
}
```

- Approved testimonials only, at most 100, featured first and in the widget's
  order within each group. The saved tag applies before the limit. There are no
  caller-supplied filters or pagination. An empty array means no approvals match.
- Optional fields are always present and `null` when blank. `avatarUrl` is an
  opaque Convex storage URL: it can change, and stops working once the
  testimonial is deleted, so don't copy it into another store. An optional
  `videoUrl` checks approval on every playback request.
- An unknown or malformed id is `404 {"error":{"code":"widget_not_found"}}`. A
  backend failure is `500 {"error":{"code":"internal_error"}}`, never cached.
- `Access-Control-Allow-Origin: *` on every response. It is a plain `GET`, so
  browsers send no preflight.
- Caching is only the CDN, from the response's `Cache-Control`: 200s are fresh
  for 60 seconds and then served stale for up to 60 more while one request
  refreshes them, so a change shows within about two minutes. 404s are cached
  for 60 seconds.
- The contract is `v1`: fields may be added, but never renamed, removed, or
  given a new meaning. The mapping is the only place that knows both shapes,
  and `src/lib/public-api.test.ts` pins it.
- Out of scope until someone needs it: keys, pagination, an SDK or React
  package, writes. A secret key becomes worth it only for non-public data,
  such as reading pending testimonials or submitting from your own form.

## Decisions

Choices made on purpose, with the reason, so they aren't undone by accident.
Revisit one only with a concrete user need.

- **One reusable link for open collection.** One link per customer made
  owners create and track a link for every person, and nothing could be
  shared in an email footer or an app. Review before publishing makes an open
  link safe. A private link is only needed to review a specific existing quote.
- **The slug never changes.** It is the collection link, so a rename that
  changed it would break every link already sent.
- **Moderation and display order are separate.** `status` controls whether a
  quote is eligible. Tags narrow the selection and pins set priority. The
  review queue stays chronological so a pin leaves the card in place.
- **No domain allow-list, no publishable key.** Approved testimonials are
  public by design. Referer and Origin checks only bind browsers, broke
  localhost, previews, and `no-referrer` sites, and made a new widget show
  nothing until configured. The widget id identifies a widget and is not a
  secret. Load is the CDN's job.
- **An iframe first, the API second.** The iframe needs no code and isolates
  styles; `embed.js` fixes its sizing. The API serves developers who want the
  quotes in their own HTML, for SEO and their own design. A web component or
  an npm package would be a second renderer to maintain.
- **Cached, not live, on customer sites.** The embed and the API refresh about
  every minute instead of holding a live subscription on every visitor's
  page. The dashboard stays live.

## Code layout

```
convex/                 Backend functions, schema, auth setup
  lib/access.ts         Auth and membership checks
  lib/slug.ts, collect.ts Pure helpers, also imported by the client
  *.test.ts             Function tests (see tooling.md)
src/
  app/(main)/           App root layout
    (private)/          Legacy bookmarks and signed-in workspace components
      projects/[slug]/  Private project dashboard and its sections
    (public)/           Sign-in and the collection page
    onboarding/         Dedicated first-project screen, behind sign-in
  app/(embed)/          Root layout and page of the embeddable widget
  app/hosted/           Anonymous form and wall for verified custom domains
  app/wall/             Standalone public Wall of Love, keyed by project slug
  app/t/                Uncached public page for one approved testimonial
  app/api/v1/           Public read API (lib/public-api.ts holds its contract)
  app/auth/             Convex Auth sign-in, refresh, and sign-out handlers
  components/           App components; components/ui is vendored shadcn
  hooks/, lib/          Client hooks and setup
  proxy.ts              Host routing, sign-in redirects and token refresh
public/embed.js         Resizes widget and collection iframes on the embedding site
scripts/                CI helpers
```

Rules worth knowing:

- Logic that both Convex and the client need (slugs, form limits) lives in pure
  modules under `convex/lib/` with no server imports, so the client can import
  it without pulling in backend code.
- Read runtime configuration through `src/env.ts`. The dashboard uses the
  compile-time `process.env.NODE_ENV` flag at its lazy import so Next.js
  can omit development fixtures from the production bundle.
- `src/components/ui/` is managed by `shadcn add`; do not edit it by hand.
- `DESIGN.md` is the visual spec. Its tokens live in `src/styles/globals.css`
  alongside the Cursory typography and product preview styles. Dashboard
  pages open with `PageHeading`.
