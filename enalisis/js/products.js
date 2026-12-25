import { API } from './api.js';

const CONTACT_URL = 'mailto:enalisisteam@gmail.com?subject=Product%20enquiry';

function createTextElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.textContent = text || '';
  return element;
}

function getProductActionUrl(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim() === '#') return CONTACT_URL;

  try {
    const url = new URL(value, window.location.href);
    if (['http:', 'https:', 'mailto:'].includes(url.protocol)) return url.href;
  } catch {
    return CONTACT_URL;
  }

  return CONTACT_URL;
}

function createProductCard(product) {
  const card = document.createElement('article');
  card.className = 'product-card fade-in visible';

  const header = document.createElement('div');
  header.className = 'pc-header';
  header.style.backgroundColor = product.header_color || 'var(--gray-900)';
  header.append(
    createTextElement('span', 'pc-badge', product.badge || 'Product'),
    createTextElement('h2', '', product.name),
    createTextElement('p', '', product.tagline)
  );

  const body = document.createElement('div');
  body.className = 'pc-body';
  if (product.description) body.append(createTextElement('p', 'pc-description', product.description));

  const features = Array.isArray(product.features) ? product.features : [];
  if (features.length) {
    const list = document.createElement('ul');
    list.className = 'pc-features';
    features.forEach(feature => list.append(createTextElement('li', '', feature)));
    body.append(list);
  }

  const action = document.createElement('a');
  action.className = 'btn btn-blue-outline';
  action.href = getProductActionUrl(product.cta_url);
  action.textContent = product.cta_label || 'Contact us';
  body.append(action);

  card.append(header, body);
  return card;
}

function showProductsState(grid, title, message, retry = false) {
  const state = document.createElement('div');
  state.className = 'products-state';
  state.append(createTextElement('h2', '', title), createTextElement('p', '', message));

  if (retry) {
    const button = document.createElement('button');
    button.className = 'btn btn-blue-outline';
    button.type = 'button';
    button.textContent = 'Try again';
    button.addEventListener('click', loadProducts);
    state.append(button);
  } else if (title === 'No products published yet') {
    const link = document.createElement('a');
    link.className = 'btn btn-blue-outline';
    link.href = 'services.html';
    link.textContent = 'Explore Services';
    state.append(link);
  }

  grid.replaceChildren(state);
}

async function loadProducts() {
  const grid = document.getElementById('products-grid');
  if (!grid) return;

  grid.replaceChildren(createTextElement('p', 'products-state', 'Loading products...'));

  try {
    const products = await API.getProducts();
    if (!Array.isArray(products)) throw new Error('The products API returned an invalid response.');

    if (!products.length) {
      showProductsState(grid, 'No products published yet', 'Our product catalogue will appear here when products are published.');
      return;
    }

    grid.replaceChildren(...products.map(createProductCard));
  } catch (error) {
    showProductsState(grid, 'Products are unavailable', `We could not load the product catalogue. ${error.message}`, true);
  }
}

document.addEventListener('DOMContentLoaded', loadProducts);
