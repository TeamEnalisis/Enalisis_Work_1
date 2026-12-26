# GitHub Actions configuration

GitHub Environment secrets are entered in the GitHub UI. Do not upload this document or a `.env` file as a source of secret values. Automatic production deploy jobs run only for pushes to `main` and use the GitHub Environment named `production`. Pull requests and `develop` run CI only.

Open **Repository → Settings → Environments → production** and add these two GitHub secrets:

| Secret name | Required now? | Purpose |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Yes | Account-scoped token with Workers Scripts Edit, Cloudflare Pages Edit, D1 Edit, and R2 read permissions. Used for deploy, D1 backup/migration, and existing D1/R2 resource checks. |
| `CLOUDFLARE_ACCOUNT_ID` | Yes | Selects the Cloudflare account. |
| `TURNSTILE_SECRET` | Yes | Turnstile server-side validation secret. The production Worker deploy job pipes it to `wrangler secret put`; it is never written to the repository or logs. |

`CLOUDFLARE_API_TOKEN` and `TURNSTILE_SECRET` are passed only to the production Worker deployment step and are masked by GitHub Actions. The Turnstile secret is installed as a Worker runtime secret through Wrangler stdin; the value is not written to logs.

The Worker configuration defines Worker name `enalisis-api`, D1 `enalisis-db`, R2 `enalisis-assests`, KV binding `CACHE`, production origins, and the API origin `https://enalisis-api.enalisis.workers.dev`. The frontend custom domain `website.enalisis.online` belongs to the Cloudflare Pages project `enalisis-frontend`; do not attach that hostname to the Worker. Do not add object contents or application secrets to CI output; R2 checks are limited to configured resource/object metadata checks.

## Resend email

Do not add `RESEND_API_KEY` yet. Email delivery is optional: the Worker skips sending email when that key is absent. Newsletter and application API requests can still succeed, but notification and confirmation emails will not be sent.

## Other keys

`JWT_SECRET` and `ARGON2_PEPPER` are required for authentication and password verification and must already exist as Worker secrets. `TURNSTILE_SECRET` is installed from the production GitHub Environment during every Worker deploy; the frontend and forms require valid Turnstile tokens. `RESEND_API_KEY` is optional. `CSRF_SECRET` is not currently read by an active request path.

Worker runtime variables and production resource bindings are read from `enalisis/backend/wrangler.toml`. The frontend is a static Cloudflare Pages build and has no secret runtime variables; its public API URL is in `enalisis/js/api.js`.

The `.dev.vars.example` file is only for local Wrangler development and is not a GitHub Actions configuration file.
