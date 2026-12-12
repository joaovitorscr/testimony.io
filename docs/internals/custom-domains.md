# Custom domains for public pages

A project owner can connect one hostname. For example, `https://reviews.example.com/`
opens the collection form and `https://reviews.example.com/wall` opens the Wall
of Love. The original `/c/<slug>` and `/wall/<slug>` links keep working.
The dashboard, sign-in, unsubscribe links, embeds and API stay on the app origin.

## Hosting setup

Leave the integration unset in development. Settings hides the control and
the app makes no provider requests. To enable it, configure the **Convex
deployment** that backs the Vercel production project.

| Variable                   | Value                                                                                                |
| -------------------------- | ---------------------------------------------------------------------------------------------------- |
| `DOMAIN_VERCEL_TOKEN`      | Server-only Vercel access token scoped to the team that manages the project's domains.               |
| `DOMAIN_VERCEL_PROJECT_ID` | The Vercel project ID (`prj_…`) for this Next.js app.                                                |
| `DOMAIN_VERCEL_TEAM_ID`    | The owning team ID (`team_…`) for team projects.                                                     |
| `SITE_URL`                 | Existing comma-separated OAuth origins, with the canonical app URL first. Keep customer domains out. |

Set `NEXT_PUBLIC_APP_URL` on Vercel to the canonical app origin. The proxy also
recognizes the exact deployment and branch hosts in `VERCEL_URL` and
`VERCEL_BRANCH_URL`. If running behind another proxy, preserve the original
Host header. Never map an unknown host to the dashboard host.

Keep the token out of the browser. It needs access to
[add](https://vercel.com/docs/rest-api/projects/add-a-domain-to-a-project),
[read](https://vercel.com/docs/rest-api/projects/get-a-project-domain),
[verify](https://vercel.com/docs/rest-api/projects/verify-project-domain) and
[remove](https://vercel.com/docs/rest-api/projects/remove-a-domain-from-a-project)
project domains and to read the
[DNS configuration](https://vercel.com/docs/rest-api/domains/get-a-domain-s-configuration).
The app does not buy domains, move them between projects or write DNS.

## Connect a hostname

1. Open **Project settings → Custom domain**. Enter an unused public hostname,
   without a scheme, port, wildcard or path. Choose **Add domain**.
2. At the DNS provider, publish the displayed TXT value at
   `_testimony.<hostname>`. Use only the relative name if the provider appends
   the zone automatically. For example, in the `example.com` zone enter
   `_testimony.reviews` for `reviews.example.com`.
3. Choose **Check verification**. Only after a matching TXT response does
   Testimony add the hostname to Vercel. Add the displayed CNAME for a
   subdomain or A record for an apex. Use the exact target shown. Publish
   the additional Vercel TXT record if one appears. Keep the ownership TXT.
4. Check again after DNS propagates. **Verified** means the project-specific
   proof matched, Vercel verified the domain and its routing check passed.
   Vercel provisions HTTPS separately. Once the certificate is ready, open
   or copy both links in Settings.

Checks run on demand. A failed recheck disables routing until verification
succeeds again. If verification keeps failing, check for conflicting records
and existing project aliases in Vercel. Testimony will not take over a
pre-existing alias. If an add request timed out, inspect the project in
Vercel before retrying because the provider may have accepted it.

Choose **Remove domain** and confirm before transferring the hostname.
Routing stops immediately. If Vercel cleanup fails, use **Retry removal**
before reusing the host. Remove obsolete DNS records at the DNS provider.
Reconnecting creates a fresh ownership challenge.

## Routing and local tests

The proxy resolves the exact host against the active binding for each page
request. Only GET and HEAD for `/` and `/wall` reach the anonymous page. The
proxy replaces incoming headers with the resolved slug and page, drops query
parameters and disables caching. Next.js static assets are shared. Customer
pages use the same public data and components as the canonical pages, with
a separate Convex client for anonymous form submissions.

Run `pnpm test convex/domains.test.ts src/proxy.test.ts` for in-memory Convex
tests with fake DNS and Vercel responses and isolated request fixtures.

For a local production-build check with an isolated backend, use
`pnpm start -H localhost -p 4342` with `NEXT_PUBLIC_APP_URL=http://localhost:4342`.
Next.js normalizes loopback IPs to `localhost` in rewrites. Binding explicitly
to `127.0.0.1` can turn the internal rewrite into a second HTTP request that
the host guard rejects. Send the test hostname in the Host header to localhost
and keep the DNS and Vercel adapters offline.
