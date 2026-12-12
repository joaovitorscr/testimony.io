# Project webhooks

Webhooks are off by default. In **Settings**, the project owner can save one **Webhook URL**
and use **Copy signing secret** to configure the receiver. Changing the URL
generates a new secret. To turn delivery off, clear the URL and choose
**Remove webhook**. Both operations retire the old configuration and its queued
attempts. An in-flight request can still arrive.

Only the owner can read or change the endpoint, signing secret and most recent
delivery result. They live in the `webhooks` table, separate from project data.
Webhooks work independently of submission emails and need no deployment keys.

## Version 1

Each POST carries UTF-8 JSON with `Content-Type: application/json`. For example,
an approval sends the following fields.

```json
{
  "version": 1,
  "id": "bbcb6aa0-62d4-4839-8a48-214abdb75dfe",
  "timestamp": "2026-01-02T00:00:00.000Z",
  "type": "testimonial.approved",
  "projectId": "project-id",
  "testimonial": {
    "id": "testimonial-id",
    "text": "Our first release shipped on time.",
    "name": "Ada Lovelace"
  }
}
```

`id` identifies the event across retries. `timestamp` is the event time in UTC.
Treat project and testimonial IDs as opaque strings.

| Event                     | Trigger                                                         | Fields in `testimonial` |
| ------------------------- | --------------------------------------------------------------- | ----------------------- |
| `testimonial.submitted`   | A new public form submission passes validation and spam checks. | `id`                    |
| `testimonial.approved`    | A pending or archived testimonial becomes approved.             | `id`, `text`, `name`    |
| `testimonial.unpublished` | An approval moves to pending or archived, including Undo.       | `id`                    |

Manual entries and CSV imports skip submission events. The same publication
rules apply to all sources. Tags, pins, repeated status writes and moves between
two unpublished states produce no events. Private sources, reviewer identity,
tags, avatar storage IDs and pending content never appear in the payload.

## Verify before processing

Read the request body as raw bytes. The `Testimony-Signature` header is
`v1=` followed by the lowercase hex HMAC-SHA256 of those bytes. Use the copied
secret exactly as text, without decoding it from hex. This Node.js example compares the digests in constant time.

```js
import { createHmac, timingSafeEqual } from "node:crypto"

function verify(rawBody, signature, secret) {
  if (typeof signature !== "string" || !/^v1=[0-9a-f]{64}$/.test(signature))
    return false
  const expected = createHmac("sha256", secret).update(rawBody).digest()
  return timingSafeEqual(expected, Buffer.from(signature.slice(3), "hex"))
}
```

Use the secret for the expected project. After verification, parse the JSON,
check the version and project ID, and reject stale or future timestamps outside
your tolerance. Allow for the retry window and clock skew, for example ten
minutes. Deduplicate event IDs atomically for at least that window. Return a
2xx for events already handled. Delivery order is not guaranteed, so compare
event times before updating a local copy of a testimonial.

## Delivery and failures

Use a public DNS name on HTTPS port 443. Credentials, fragments, IP literals
and URLs over 2,048 characters are unsupported. The Node action resolves IPv4
records on each attempt, rejects mixed or non-public answers and connects to
one checked address with the original hostname for TLS and HTTP. IPv6-only
hosts are unsupported. Redirects are never followed.

Collection and moderation commit without waiting for the destination.
Scheduled jobs carry identifiers and event metadata. Before each attempt,
Convex checks the configuration and project again. It skips withdrawn approvals
and superseded unpublishing events. An unpublishing event can still remove a
quote after the archived record has been deleted.

DNS uses one try with a two-second resolver timeout. The HTTPS request has a
five-second deadline. Any 2xx succeeds. Network errors, HTTP 408, 429 and 5xx
get up to two retries, after one minute and then five more minutes. All other
responses and blocked addresses stop immediately. Delivery is best effort.
Settings shows the latest attempt, its outcome and whether a retry was
scheduled. Response bodies and raw network errors are discarded.

Run `pnpm test convex/webhooks.test.ts` to exercise the flow with an in-memory
backend and fake DNS and HTTPS transports.
