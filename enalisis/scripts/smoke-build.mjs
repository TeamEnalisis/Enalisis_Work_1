import { access, readFile, readdir } from 'node:fs/promises';
import path from 'node:path';

const root = path.resolve(process.argv[2] ?? '_deploy');
const expectedPages = [
  'index.html',
  'about-section.html',
  'about.html',
  'app.html',
  'bot-performance.html',
  'careers.html',
  'company-policy.html',
  'enalisis-store.html',
  'leadership.html',
  'newsletter.html',
  'portal.html',
  'press.html',
  'privacy.html',
  'products.html',
  'publication.html',
  'research.html',
  'security-disclosure.html',
  'service-research.html',
  'services.html',
  'software-development.html',
];

async function requireFile(relativePath) {
  try {
    await access(path.join(root, relativePath));
  } catch {
    throw new Error(`Build artifact is missing ${relativePath}`);
  }
}

for (const page of expectedPages) await requireFile(page);
for (const asset of [
  '_headers',
  'favicon.svg',
  'css/style.css',
  'css/nav.css',
  'css/footer.css',
  'js/api.js',
  'js/partials.js',
  'js/shared.js',
]) {
  await requireFile(asset);
}

const home = await readFile(path.join(root, 'index.html'), 'utf8');
const title = home.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1]?.trim();
if (!title || !/^enalisis\b/i.test(title)) {
  throw new Error(`Unexpected homepage title: ${title ?? '(missing)'}`);
}

for (const page of expectedPages) {
  const html = await readFile(path.join(root, page), 'utf8');
  for (const [, rawReference] of html.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi)) {
    const reference = rawReference.trim();
    if (!reference || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) continue;

    const pathname = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
    if (!pathname) continue;
    const target = pathname.startsWith('/')
      ? path.resolve(root, pathname.slice(1))
      : path.resolve(root, path.dirname(page), pathname);
    if (target !== root && !target.startsWith(`${root}${path.sep}`)) {
      throw new Error(`${page} references a path outside the build: ${reference}`);
    }
    try {
      await access(target);
    } catch {
      throw new Error(`${page} references missing build asset ${reference}`);
    }
  }
}

const cssDirectory = path.join(root, 'css');
for (const cssFile of await readdir(cssDirectory)) {
  if (!cssFile.endsWith('.css')) continue;
  const css = await readFile(path.join(cssDirectory, cssFile), 'utf8');
  for (const [, rawReference] of css.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)) {
    const reference = rawReference.trim();
    if (!reference || /^(?:[a-z][a-z\d+.-]*:|\/\/|#)/i.test(reference)) continue;
    const pathname = decodeURIComponent(reference.split(/[?#]/, 1)[0]);
    if (!pathname) continue;
    try {
      await access(path.resolve(cssDirectory, pathname));
    } catch {
      throw new Error(`css/${cssFile} references missing build asset ${reference}`);
    }
  }
}

const apiClient = await readFile(path.join(root, 'js/api.js'), 'utf8');
for (const endpoint of [
  'https://enalisis-api.enalisis.workers.dev/api',
  'https://enalisis-api-staging.dpsharma.workers.dev/api',
]) {
  if (!apiClient.includes(endpoint)) throw new Error(`Frontend API config is missing ${endpoint}`);
}
if (apiClient.includes('api.enalisis.online')) {
  throw new Error('Frontend API config still references the unavailable custom API hostname');
}

for (const page of expectedPages) {
  const html = await readFile(path.join(root, page), 'utf8');
  if (/https?:\/\/i\.ibb\.co\//i.test(html)) {
    throw new Error(`${page} still references the broken third-party imgbb image host`);
  }
  for (const [tag] of html.matchAll(/<img\b[^>]*>/gi)) {
    const src = tag.match(/\bsrc=["']([^"']+)["']/i)?.[1];
    if (src && !/\balt=["'][^"']*["']/i.test(tag)) throw new Error(`${page} has an image without alt text: ${src}`);
  }
}
const homeImages = await readFile(path.join(root, 'js/home-images.js'), 'utf8');
if (!homeImages.includes('/hero?page=') || !/addEventListener\(["']error["']/.test(homeImages)) {
  throw new Error('Homepage image loader must use the Worker hero route and handle image failures');
}

console.log(`Frontend artifact smoke passed: homepage title "${title}", ${expectedPages.length} HTML pages, local assets and production/staging API URLs.`);
