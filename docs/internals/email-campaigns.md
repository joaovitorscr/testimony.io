# Email collection campaigns

On **Collect → Email campaigns**, the project owner can paste up to 50
distinct addresses, preview the plain-text invitation, confirm permission
to contact everyone and send now or schedule once within the next year.
The picker uses the browser’s time zone. Commas, whitespace and semicolons
separate addresses. Validation rejects the whole list on an invalid entry.
Duplicates ignore case. Each recipient gets a separate message with the
same public collection link and a personal unsubscribe link.

## Setup

Leave `EMAIL_CAMPAIGNS` unset for development. To enable campaigns, configure
[Resend](./deployment.md#submission-emails) on Convex and set
`EMAIL_CAMPAIGNS=true`. Put the canonical app origin first in `SITE_URL`,
matching `NEXT_PUBLIC_APP_URL`. Use a verified sender and leave open and
click tracking off in Resend. The project’s new submission email preference
affects only the owner’s notifications.

Run `pnpm test convex/campaigns.test.ts` to exercise the real component
against an in-memory backend, fake clock and fake HTTP transport. No Resend
account or deployment is needed.

## Delivery and privacy

Each project can have one active campaign. Collect shows the latest campaign.
Every five seconds while sending, a scheduled mutation checks the current
owner, collection availability, mail configuration and component statuses.
It keeps up to five messages outstanding. Each enqueue has a key derived
from the campaign and recipient IDs. The component handles retries.

**Queued** includes scheduled recipients and component retries. **Accepted**
means Resend accepted the message for processing. Inbox delivery, opens and
clicks aren’t measured. Permanent failures and exhausted retries count as
failed. Opted-out recipients count as skipped. Canceling or pausing collection
cancels outstanding work, including messages still queued in the component.
If mail is disabled when a batch runs or the campaign reaches 360 processing
steps, the worker cancels the rest. A request already in transit can’t be
recalled.

The application drops the raw address from the queue when it is handed off,
skipped or canceled. The Resend component retains its own [delivery
history](./deployment.md#submission-emails). A project-specific address hash,
random token and opt-out flag keep previous links working across campaigns.
Treat these records as private. Only counts and scheduling details reach
the owner's dashboard after submission.

At `/api/v1/unsubscribe` the browser reads the token from the URL fragment
when the recipient confirms. Opening the page alone has no effect. The
mutation requires no login, returns only success or failure and works even
while campaigns are disabled. It suppresses future requests for this
project and cancels matching queued component work. It leaves other
projects and submission notifications alone.
