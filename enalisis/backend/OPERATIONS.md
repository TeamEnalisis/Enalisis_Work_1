# D1 and R2 production operations

## D1 migration safety

The numbered files in `schema/` are the historical bootstrap and upgrade path. Files `003`–`005` contain non-idempotent `ALTER TABLE` statements and must not be replayed against an established database. Do not run `db:reset`, `db:schema:remote`, or `db:seed:remote` against production. Keep future schema changes as ordered SQL files in `migrations/`, using additive statements and `IF NOT EXISTS` where SQLite supports it. Never edit an applied migration.

Before the first use of Wrangler's migration ledger against an existing database, inspect `wrangler d1 migrations list enalisis-db --remote` and compare the live schema with `schema/001_schema.sql` through `schema/005_app_store.sql`. The new migration directory tracks migrations from this rollout forward; it does not certify that prior ad hoc production changes match these historical files. Resolve any difference with an explicit forward-only migration after a reviewed backup.

Production workflow on `main` lists migrations, applies pending migrations with Wrangler, lists them again, and only then deploys the Worker. Wrangler automatically captures a D1 backup when `d1 migrations apply` runs; there is no `d1 backup create` command. The same migration commands may be run manually from this directory:

```sh
npx wrangler@4.176.0 d1 migrations list enalisis-db --remote
npx wrangler@4.176.0 d1 migrations apply enalisis-db --remote
npx wrangler@4.176.0 d1 migrations list enalisis-db --remote
```

Verify application health after the deployment: `GET /api/test`, `GET /api/hero?page=home`, and a GET of any returned `/api/image?key=...` URL. `GET /api/hero` queries D1; the image route confirms the corresponding R2 object is readable. For a list-wide audit, enumerate `hero_images.image_key`, `services.image_key`, `products.image_key`, `newsletters.image_key`, and `jobs.image_key` from D1 and check every non-empty key with `R2.head(key)` using an authorized operator script. Check publications and app media URLs separately because their schemas currently store URL fields and do not consistently store R2 keys. Do not delete or replace objects based on a failed check; reconcile the metadata and object with the content owner first.

## Rollback

Prefer a forward corrective migration for additive schema changes. Wrangler applies migrations transactionally where supported and records completed migrations; do not manually delete rows from `d1_migrations`. If data restoration is necessary, stop writes, take another backup, identify and verify the exact backup ID, and follow Cloudflare's D1 restore procedure. A restore replaces the live database state and can discard writes made after the selected backup, so it requires an explicit incident decision and coordinated Worker rollback. R2 objects are not part of D1 backups; preserve them and restore/reconcile them separately.

## Storage behavior

Public images with an `image_key` are served through the stable Worker `/api/image?key=...` route. R2 object metadata supplies the content type; the route sets a bounded CDN cache lifetime. Keep public image keys pointed only at intentionally public assets. The website uses bundled SVG fallbacks when metadata or object delivery fails. The R2 bucket remains bound as `R2`; no bucket migration or object deletion is part of this change.
