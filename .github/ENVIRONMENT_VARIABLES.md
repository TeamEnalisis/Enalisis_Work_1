# GitHub Actions configuration

GitHub Environment secrets are entered in the GitHub UI. Do not upload this document or a `.env` file as a source of secret values. Automatic production deploy jobs run only for pushes to `main` and use the GitHub Environment named `production`. Pull requests and `develop` run CI only.

Open **Repository → Settings → Environments → production** and add these two GitHub secrets:

| Secret name | Required now? | Purpose |
| --- | --- | --- |
| `CLOUDFLARE_API_TOKEN` | Yes | Account-scoped token with Workers Scripts Edit, Cloudflare Pages Edit, D1 Edit, and R2 read permissions. Used for deploy, D1 backup/migration, and existing D1/R2 resource checks. |
| `CLOUDFLARE_ACCOUNT_ID` | Yes | Selects the Cloudflare account. |

`CLOUDFLARE_API_TOKEN` is passed onlly to Wrangler deployment steps and is masked by GitHub Actions. No application secret values are passed to deployment commands or written to logs.

The Worker configuration already defines Worker name `enalisis-api`, the custom API domain `website.enalisis.online`, D1 `enalisis-db`, R2 `enalisis-assests`, KV binding `CACHE`, production origin, and API origin. The `website.enalisis.online` custom domain must belong to a zone in this Cloudflare account and be attached to this Worker. The Pages deployment targets the existing project `enalisis-frontend`. Do not add object contents or application secrets to CI output; R2 checks are limited to configured resource/object metadata checks.

## Resend email

Do not add `RESEND_API_KEY` yet. Email delivery is optional: the Worker skips sending email when that key is absent. Newsletter and application API requests can still succeed, but notification and confirmation emails will not be sent.

## Other keys

Worker runtime secrets are managed on the Worker in Cloudflare and are not replaced or cleared by these deploy jobs. `JWT_SECRET` and `ARGON2_PEPPER` are required for authentication and password verification and must already exist as Worker secrets. `RESEND_API_KEY` is optional. If `TURNSTILE_SECRET` is configured, forms require a valid Turnstile token; only configure it when the corresponding widget is present. `CSRF_SECRET` is not currently read by an active request path.

Worker runtime variables and production resource bindings are read from `enalisis/backend/wrangler.toml`. The frontend is a static Cloudflare Pages build and has no secret runtime variables; its public API URL is in `enalisis/js/api.js`.

The `.dev.vars.example` file is only for local Wrangler development and is not a GitHub Actions configuration file.
