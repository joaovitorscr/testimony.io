# Deployment

| Piece    | Where                         | Notes                                                         |
| -------- | ----------------------------- | ------------------------------------------------------------- |
| Frontend | Vercel project `testimony-io` | Production at https://testimony-io.vercel.app                 |
| Backend  | Convex project `testimony-io` | Deployments `production` (prod) and a personal dev deployment |

Vercel builds with `npx convex deploy --cmd 'next build'` (`vercel.json`): it
pushes the Convex functions to production, sets `NEXT_PUBLIC_CONVEX_URL`, then
builds Next.js. The Vercel project needs `CONVEX_DEPLOY_KEY` (a production
deploy key) and `NEXT_PUBLIC_APP_URL`.

For optional Vercel aliases on the collection form and Wall of Love, see
[Custom domains](./custom-domains.md).

## Environment variables

| Where                 | Variable                                             | Purpose                                                            |
| --------------------- | ---------------------------------------------------- | ------------------------------------------------------------------ |
| Vercel                | `CONVEX_DEPLOY_KEY`                                  | Lets builds deploy the Convex backend                              |
| Vercel / `.env.local` | `NEXT_PUBLIC_APP_URL`                                | Public URL used in collection links and embed snippets             |
| `.env.local`          | `CONVEX_DEPLOYMENT`, `NEXT_PUBLIC_CONVEX_URL`        | Written by `convex dev`                                            |
| Convex                | `AUTH_GOOGLE_CLIENT_ID`, `AUTH_GOOGLE_CLIENT_SECRET` | Google OAuth app                                                   |
| Convex                | `AUTH_GITHUB_CLIENT_ID`, `AUTH_GITHUB_CLIENT_SECRET` | GitHub OAuth app                                                   |
| Convex                | `SITE_URL`                                           | Comma-separated frontend origins allowed as OAuth redirect targets |
| Convex (optional)     | `RESEND_API_KEY`, `RESEND_FROM`                      | Sending key and sender address for new testimonial emails          |
| Convex (dev only)     | `AUTH_DEV_PASSWORD`                                  | `true` turns on email + password sign-in. Never set it on prod     |

`convex/convex.config.ts` declares the Convex variables; a deploy fails while a
required one is missing.

## OAuth apps

Each provider redirects to the Convex deployment, not to Next.js. Register
these callback URLs, using the deployment's `CONVEX_SITE_URL`
(`npx convex env get CONVEX_SITE_URL`, add `--prod` for production):

- Google: `<CONVEX_SITE_URL>/oauth/google/callback`
- GitHub: `<CONVEX_SITE_URL>/oauth/github/callback`

Set `SITE_URL` to every origin the app runs on, for example
`https://testimony-io.vercel.app` on production and `http://localhost:3000` on
the dev deployment.

## Submission emails

Leave the Resend variables unset for ordinary development. Collection works
without them. `pnpm test convex/submissionEmails.test.ts` exercises delivery
with an in-memory backend and a fake transport.

To enable delivery, verify a sending domain in Resend and create a sending
key for it. Set `RESEND_API_KEY` and `RESEND_FROM` (for example,
`Testimony <notifications@example.com>`) on the Convex deployment. Put the
canonical dashboard origin first in `SITE_URL` so review and settings links
open the right site. All three values are required for email.

Once configured, owners with a verified account email receive a notification
for each new public submission by default. They can turn off **New testimonial
emails** in each project's **Settings**. Unverified development accounts
never receive mail. Removing the sending key stops new jobs from being queued.

The Convex Resend component stores queued messages and delivery history,
including the recipient address. To clear older records, run
`cleanupAbandonedEmails` under the `resend` component in the Convex dashboard.
This removes records older than 30 days by default, including their
deduplication keys.

[Email collection campaigns](./email-campaigns.md) use the same sender.
They require a separate `EMAIL_CAMPAIGNS=true` setting on Convex. Leave it
unset for ordinary development.

Owners can configure [project webhooks](./webhooks.md) in Settings for public
submissions, approvals and unpublishing, even when email is disabled.

## Local development

```bash
pnpm install
pnpm dev          # convex dev + next dev
```

The first `convex dev` asks you to log in and pick the project, then writes
`.env.local`. Set the OAuth variables on your dev deployment with
`npx convex env set`.

### Email + password

For agents and contributors without OAuth apps, development deployments can
sign in with an email and password:

```bash
npx convex env set AUTH_DEV_PASSWORD true
```

`next dev` then shows the form on `/sign-in`; a new email creates its account
on first sign-in. The email is stored unverified, so these accounts never merge
with an OAuth account. Production builds hide the form, and the backend rejects
password sign-ins on any deployment without the variable. The OAuth variables
are still required to push functions; without real OAuth apps, set them to any
placeholder value.
