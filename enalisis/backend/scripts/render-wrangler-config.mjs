import { chmod, readFile, writeFile } from 'node:fs/promises';

const templatePath = new URL('../wrangler.staging.toml.template', import.meta.url);
const outputPath = new URL('../wrangler.staging.toml', import.meta.url);
const values = {
  __STAGING_D1_DATABASE_ID__: process.env.STAGING_D1_DATABASE_ID,
  __STAGING_KV_NAMESPACE_ID__: process.env.STAGING_KV_NAMESPACE_ID,
  __STAGING_R2_BUCKET_NAME__: process.env.STAGING_R2_BUCKET_NAME,
};

for (const [placeholder, value] of Object.entries(values)) {
  if (!value || /[\r\n]/.test(value)) {
    throw new Error(`Missing or invalid staging resource value for ${placeholder}`);
  }
}

if (!/^[a-f\d]{8}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{4}-[a-f\d]{12}$/i.test(values.__STAGING_D1_DATABASE_ID__)
  || !/^[a-f\d]{32}$/i.test(values.__STAGING_KV_NAMESPACE_ID__)
  || !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(values.__STAGING_R2_BUCKET_NAME__)) {
  throw new Error('Staging D1/KV identifiers or R2 bucket name have an invalid format');
}

let config = await readFile(templatePath, 'utf8');
for (const [placeholder, value] of Object.entries(values)) {
  config = config.replaceAll(placeholder, JSON.stringify(value));
}

await writeFile(outputPath, config, { mode: 0o600 });
await chmod(outputPath, 0o600);
console.log('Rendered staging Wrangler config from GitHub Environment resource variables.');
