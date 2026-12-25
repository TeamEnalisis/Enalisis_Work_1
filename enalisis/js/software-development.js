import { API } from './api.js';

function textElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text || '';
  return element;
}

function createSoftwareIcon() {
  const icon = document.createElement('span');
  icon.className = 'software-icon';
  icon.setAttribute('aria-hidden', 'true');
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  const path = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  path.setAttribute('d', 'M8 8l-4 4 4 4m8-8 4 4-4 4m-3-11-2 14');
  svg.append(path);
  icon.append(svg);
  return icon;
}

function getConfiguredLink(rawUrl) {
  if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
  try {
    const url = new URL(rawUrl, window.location.href);
    return ['http:', 'https:', 'mailto:'].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

function createServiceCard(service) {
  const card = document.createElement('article');
  card.className = 'software-card';
  card.append(createSoftwareIcon(), textElement('h2', '', service.title));

  const description = service.subtitle || service.description;
  if (description) card.append(textElement('p', '', description.slice(0, 240)));

  const actionUrl = getConfiguredLink(service.cta_url);
  if (!actionUrl) throw new Error(`The product/store link for "${service.title}" is invalid.`);
  const action = textElement('a', 'btn btn-blue-outline', service.cta_label || 'View product or store');
  action.href = actionUrl.href;
  if (['http:', 'https:'].includes(actionUrl.protocol) && actionUrl.origin !== window.location.origin) {
    action.target = '_blank';
    action.rel = 'noopener noreferrer';
  }
  card.append(action);
  return card;
}

function showState(container, title, message, retry) {
  const state = document.createElement('div');
  state.className = 'content-state';
  state.append(textElement('h2', '', title), textElement('p', '', message));
  if (retry) {
    const button = textElement('button', 'btn btn-blue-outline', 'Try again');
    button.type = 'button';
    button.addEventListener('click', loadProducts);
    state.append(button);
  }
  container.replaceChildren(state);
}

async function loadProducts() {
  const container = document.getElementById('software-products');
  if (!container) return;
  container.replaceChildren(textElement('p', 'content-state', 'Loading software products...'));
  try {
    const services = await API.getServices('software-development');
    if (!Array.isArray(services)) throw new Error('The services API returned an invalid response.');
    if (!services.length) {
      showState(container, 'No software development cards published yet', 'Admin-approved service cards with configured product/store links will appear here after publication.');
      return;
    }
    container.replaceChildren(...services.map(createServiceCard));
  } catch (error) {
    showState(container, 'Software development services are unavailable', error.message || 'Please try again.', true);
  }
}

loadProducts();
