# Google Sheets imports

Owners can keep one published CSV feed per project. The existing file
import and export are still available to every member. No Google account
connection, API key or new environment variable is required.

## Set up a feed

1. Create a dedicated tab with `quote,name,title,company,rating` as the five
   headers. Follow the [CSV rules](./architecture.md#moving-written-testimonials-by-csv)
   for quote length, attribution, rating and escaping. Include 1–250 rows
   and keep the published CSV at or below 2 MiB.
2. Get permission before publishing. Anyone on the web can read all the
   published cells, including names, attribution and future edits, even if
   the team never approves the quote in Testimony.io. Keep private notes,
   contact details and other tabs out of the publication.
3. In Sheets, use **File → Share → Publish to web**. Select just that tab
   and comma-separated values (CSV), publish and copy the link. Leave
   automatic republishing on. [Google’s publishing guide](https://support.google.com/docs/answer/183965?hl=en)
   covers visibility, organization restrictions and the delay of a few
   minutes before edits appear. The feed must work without signing in.
4. On **Testimonials → CSV & Sheets → Google Sheets**, paste the published
   link and choose **Check sheet**. This validates the entire file and counts
   rows including repeats. Confirm publication permission for current and
   future entries and choose **Enable sync**. The first import runs immediately.
5. Check the last result and next run here. **Sync now** brings the next
   import forward. **Disable sync** keeps existing testimonials and stops
   future imports. Disable before replacing the URL. To take the sheet off
   the web, stop publishing it in Google Sheets too.

## What gets imported

Each successful run adds unseen rows to Pending. The project and SHA-256 of
the five parsed values identify a row. Order, duplicate lines and surrounding
whitespace do not matter. Editing a value creates a new candidate for review.
Removing a row leaves the original testimonial alone. The history survives
disabling sync, replacing the URL and permanently deleting an archived quote.
Manual entries and file uploads have their own behavior and are never matched
against this history.

`sheetImports` stores the fingerprint and testimonial ID in the same mutation
as the pending insert. The private manual entry records Google Sheets and
the confirming owner. Only the owner can see the URL and run details in
`sheetSources`. No submission email or submission webhook is queued.
Only member approval can make a testimonial public in Testimony.io.

## Fetching and recovery

The accepted link is a deliberate subset of published links, for example
`https://docs.google.com/spreadsheets/d/e/PUBLICATION_ID/pub?gid=0&single=true&output=csv`.
Only HTTPS on this path with CSV output and an optional numeric tab ID
is accepted. A normal edit, share or HTML link will fail. Google documents
the publishing workflow but does not promise a stable redirect format.
`sheetFeed` follows up to three redirects manually, accepting published CSV
links or HTTPS downloads on `doc-…-sheets.googleusercontent.com/pub/`.
A single 15-second deadline covers all hops and the streamed body.

`sheets` schedules each source independently. A run reserves its slot in
a mutation. An active run blocks **Sync now** and late results must match
the current run ID. A two-minute timer recovers a lost worker. Success or
failure schedules the next run one hour later. A failed fetch or an invalid
row saves no testimonials. Fix the indicated row or publishing settings
and retry. If Google changes its download hosts, verify the new destination
before changing the allowlist.

Run `pnpm test convex/sheets.test.ts` to exercise the scheduler and feed with
fake time and mocked HTTP responses.
