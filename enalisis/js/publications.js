import { API } from './api.js';

const TYPE_LABELS = { research: 'Research paper', press: 'Press', event: 'Event' };

function createText(tag, className, value) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = value || '';
  return element;
}

function safeMediaUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return null;
  try {
    const url = new URL(value, window.location.href);
    return ['http:', 'https:'].includes(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function formatDate(value) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value || ''
    : new Intl.DateTimeFormat(undefined, { year: 'numeric', month: 'long', day: 'numeric' }).format(date);
}

function createPublicationCard(item) {
  const article = document.createElement('article');
  article.className = 'publication-card';

  const coverUrl = safeMediaUrl(item.cover_url);
  if (coverUrl) {
    const cover = document.createElement('img');
    cover.className = 'publication-cover';
    cover.src = coverUrl;
    cover.alt = '';
    cover.loading = 'lazy';
    article.append(cover);
  }

  const body = document.createElement('div');
  body.className = 'publication-card-body';
  body.append(
    createText('p', 'publication-meta', `${TYPE_LABELS[item.content_type] || 'Publication'} · ${formatDate(item.published_at)}`),
    createText('h2', '', item.title),
    createText('p', '', item.summary)
  );
  const actions = document.createElement('div');
  actions.className = 'publication-actions';
  const link = createText('a', '', 'Read paper');
  const query = new URLSearchParams({ slug: item.slug, type: item.content_type });
  link.href = `publication.html?${query.toString()}`;
  actions.append(link);
  const mediaUrl = safeMediaUrl(item.media_url);
  if (mediaUrl) {
    const download = createText('a', '', 'Download');
    download.href = mediaUrl;
    download.target = '_blank';
    download.rel = 'noopener noreferrer';
    actions.append(download);
  }
  body.append(actions);
  article.append(body);
  return article;
}

function showListState(container, heading, message, retry) {
  const state = document.createElement('div');
  state.className = 'content-state';
  state.append(createText('h2', '', heading), createText('p', '', message));
  if (retry) {
    const button = createText('button', 'btn btn-blue-outline', 'Try again');
    button.type = 'button';
    button.addEventListener('click', () => loadPublicationList(container));
    state.append(button);
  }
  container.replaceChildren(state);
}

async function loadPublicationList(container) {
  const types = container.dataset.publicationList.split(',').map(type => type.trim()).filter(Boolean);
  container.replaceChildren(createText('p', 'content-state', 'Loading published items...'));
  try {
    const groups = await Promise.all(types.map(type => API.getPublications(type)));
    if (groups.some(group => !Array.isArray(group))) {
      throw new Error('The publications API returned an invalid response.');
    }
    const items = groups.flat().sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at));
    if (!items.length) {
      showListState(container, 'No published items yet', 'Approved content will appear here after it is published.');
      return;
    }
    container.replaceChildren(...items.map(createPublicationCard));
  } catch (error) {
    showListState(container, 'Published items are unavailable', error.message || 'Please try again.', true);
  }
}

function appendDetailMedia(article, item) {
  const coverUrl = safeMediaUrl(item.cover_url);
  if (coverUrl) {
    const cover = document.createElement('img');
    cover.className = 'content-detail-cover';
    cover.src = coverUrl;
    cover.alt = '';
    cover.loading = 'lazy';
    article.append(cover);
  }

  const mediaUrl = safeMediaUrl(item.media_url);
  if (mediaUrl) {
    const media = createText('a', 'content-media-link', item.content_type === 'research' ? 'Download publication' : 'View related media');
    media.href = mediaUrl;
    media.target = '_blank';
    media.rel = 'noopener noreferrer';
    if (item.content_type === 'research') media.setAttribute('download', '');
    article.append(media);
  }
}

async function loadPublicationDetail(article) {
  const params = new URLSearchParams(window.location.search);
  const slug = params.get('slug');
  const type = params.get('type');
  if (!slug) {
    showListState(article, 'Publication not found', 'A publication slug was not provided.');
    return;
  }

  article.replaceChildren(createText('p', 'content-state', 'Loading publication...'));
  try {
    const item = await API.getPublication(slug, type);
    document.title = `${item.title} — EnaLisis`;
    const description = document.querySelector('meta[name="description"]');
    if (description) description.content = item.summary || '';

    article.replaceChildren(
      createText('p', 'publication-meta', `${TYPE_LABELS[item.content_type] || 'Publication'} · ${formatDate(item.published_at)}`),
      createText('h1', '', item.title),
      createText('p', '', item.summary)
    );
    appendDetailMedia(article, item);
    if (item.content) article.append(createText('div', 'content-detail-copy', item.content));

    const backHref = item.content_type === 'research' ? 'research.html' : 'press.html';
    const back = createText('a', 'content-media-link', 'Back to publications');
    back.href = backHref;
    article.append(back);
  } catch (error) {
    showListState(article, 'Publication is unavailable', error.message || 'Please try again.');
  }
}

document.querySelectorAll('[data-publication-list]').forEach(loadPublicationList);
const detail = document.getElementById('publication-detail');
if (detail) loadPublicationDetail(detail);
