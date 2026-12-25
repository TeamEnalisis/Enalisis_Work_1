import { API } from './api.js';

const INSTALL_GUIDANCE = 'Download the APK only from a source you trust. On Android, open the downloaded file and follow the on-screen prompts. If Android asks for permission, allow installation for the browser or file manager you used, then turn that permission off when you are done. Settings vary by device. Do not install an APK you cannot verify.';

function textElement(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value || '';
  return element;
}

function safeHttpsUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.href);
    return url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value || 'Not provided'
    : new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
}

function showState(container, heading, message, retry) {
  const state = document.createElement('div');
  state.className = 'app-store-state';
  const headingTag = container.id === 'app-detail' ? 'h1' : 'h2';
  state.append(textElement(headingTag, '', heading), textElement('p', '', message));
  if (retry) {
    const button = textElement('button', 'btn btn-blue-outline', 'Try again');
    button.type = 'button';
    button.addEventListener('click', () => loadApps(container));
    state.append(button);
  }
  container.replaceChildren(state);
}

function createAppCard(app) {
  const card = document.createElement('article');
  card.className = 'app-card';
  const heading = document.createElement('div');
  heading.className = 'app-card-heading';
  const iconUrl = safeHttpsUrl(app.icon_url);
  if (iconUrl) {
    const icon = document.createElement('img');
    icon.className = 'app-icon';
    icon.src = iconUrl;
    icon.alt = `${app.name} app icon`;
    icon.loading = 'lazy';
    heading.append(icon);
  }
  const title = document.createElement('div');
  title.append(
    textElement('h3', '', app.name),
    textElement('p', 'app-card-meta', `Version ${app.version} · ${app.file_size}`)
  );
  heading.append(title);
  card.append(heading, textElement('p', 'app-card-description', app.description));

  const details = textElement('a', 'btn btn-blue-outline', 'App details');
  details.href = `app.html?slug=${encodeURIComponent(app.slug)}`;
  card.append(details);
  return card;
}

async function loadApps(container = document.getElementById('apps-grid')) {
  if (!container) return;
  container.replaceChildren(textElement('p', 'app-store-state', 'Loading applications...'));
  try {
    const apps = await API.getApps();
    if (!Array.isArray(apps)) throw new Error('The apps API returned an invalid response.');
    if (!apps.length) {
      showState(container, 'No apps published yet', 'Published Android applications will appear here when available.');
      return;
    }
    container.replaceChildren(...apps.map(createAppCard));
  } catch (error) {
    showState(container, 'Apps are unavailable', error.message || 'Please try again.', true);
  }
}

function addMetaItem(list, label, value) {
  const item = document.createElement('div');
  item.className = 'app-meta-item';
  const title = textElement('dt', '', label);
  const description = textElement('dd', '', value);
  item.append(title, description);
  list.append(item);
}

function createAppDetail(app, container) {
  const header = document.createElement('header');
  header.className = 'app-detail-header';
  const iconUrl = safeHttpsUrl(app.icon_url);
  if (iconUrl) {
    const icon = document.createElement('img');
    icon.className = 'app-icon';
    icon.src = iconUrl;
    icon.alt = `${app.name} app icon`;
    header.append(icon);
  }
  const heading = document.createElement('div');
  heading.append(
    textElement('h1', '', app.name),
    textElement('p', 'app-card-meta', `Version ${app.version}`)
  );
  header.append(heading);

  const description = textElement('p', 'app-detail-description', app.description);
  const metadata = document.createElement('dl');
  metadata.className = 'app-meta-grid';
  addMetaItem(metadata, 'Version', app.version);
  addMetaItem(metadata, 'File size', app.file_size);
  addMetaItem(metadata, 'Release date', formatDate(app.release_date));
  addMetaItem(metadata, 'Compatibility', app.compatibility);

  const screenshots = document.createElement('div');
  screenshots.className = 'app-screenshots';
  (Array.isArray(app.screenshots) ? app.screenshots : []).forEach((value, index) => {
    const src = safeHttpsUrl(value);
    if (!src) return;
    const image = document.createElement('img');
    image.src = src;
    image.alt = `${app.name} screenshot ${index + 1}`;
    image.loading = 'lazy';
    screenshots.append(image);
  });

  const downloadUrl = safeHttpsUrl(app.download_url);
  const guidance = document.createElement('section');
  guidance.className = 'app-install-guidance';
  guidance.append(
    textElement('h2', '', 'Download & install'),
    textElement('p', '', app.install_guidance || INSTALL_GUIDANCE)
  );
  container.replaceChildren(header, description, metadata);
  if (screenshots.childElementCount) container.append(screenshots);
  if (downloadUrl) {
    const download = document.createElement('a');
    download.className = 'btn btn-primary';
    download.href = downloadUrl;
    download.textContent = 'Download APK';
    download.target = '_blank';
    download.rel = 'noopener noreferrer';
    container.append(download);
  } else {
    container.append(textElement('p', 'app-store-state', 'The download link is currently unavailable.'));
  }
  container.append(guidance);
  document.title = `${app.name} — EnaLisis Store`;
  const descriptionMeta = document.querySelector('meta[name="description"]');
  if (descriptionMeta) descriptionMeta.content = app.description;
}

async function loadAppDetail(container) {
  const slug = new URLSearchParams(window.location.search).get('slug');
  if (!slug) {
    showState(container, 'App not found', 'Select an app from the Enalisis Store to view its details.');
    return;
  }
  container.replaceChildren(textElement('p', 'app-store-state', 'Loading app details...'));
  try {
    const app = await API.getApp(slug);
    createAppDetail(app, container);
  } catch (error) {
    showState(container, 'App details are unavailable', error.message || 'This app may no longer be published.');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const detail = document.getElementById('app-detail');
  if (detail) loadAppDetail(detail);
  else loadApps();
});
