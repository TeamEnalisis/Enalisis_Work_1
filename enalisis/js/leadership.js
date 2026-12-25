import { API, clearSession } from './api.js';

const loginPanel = document.getElementById('leadership-login-panel');
const profilePanel = document.getElementById('leadership-profile-panel');
const message = document.getElementById('leadership-message');
const loginButton = document.getElementById('leadership-login-button');

function showMessage(text) {
  if (message) message.textContent = text;
}

function showLogin() {
  if (loginPanel) loginPanel.hidden = false;
  if (profilePanel) profilePanel.hidden = true;
}

function renderProfile(profile) {
  document.getElementById('leadership-profile-name').textContent = profile.full_name || '';
  document.getElementById('leadership-profile-id').textContent = profile.employee_id || '';
  document.getElementById('leadership-profile-role').textContent = profile.role_title || 'Not specified';
  document.getElementById('leadership-profile-department').textContent = profile.department || 'Not specified';
  if (loginPanel) loginPanel.hidden = true;
  if (profilePanel) profilePanel.hidden = false;
}

async function loadProfile() {
  try {
    const result = await API.getLeadershipProfile();
    if (!result?.profile) throw new Error('The leadership profile response was invalid.');
    renderProfile(result.profile);
  } catch (error) {
    showLogin();
    if (error.status === 403) {
      await API.logout();
      showMessage('Leadership access is not enabled for this account.');
    } else {
      clearSession();
      showMessage(error.status === 401
        ? 'Your session has expired. Please sign in again.'
        : 'Unable to verify leadership access. Please try again.');
    }
  }
}

async function handleLogin(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const employeeId = form.elements.employee_id.value.trim();
  const password = form.elements.password.value;
  if (!employeeId || !password) {
    showMessage('Enter your employee ID and password.');
    return;
  }

  showMessage('');
  loginButton.disabled = true;
  loginButton.textContent = 'Signing in...';
  try {
    await API.login(employeeId, password);
    await loadProfile();
  } catch (error) {
    showMessage(error.status === 401
      ? 'Invalid employee ID or password.'
      : 'Sign-in failed. Please try again.');
  } finally {
    loginButton.disabled = false;
    loginButton.textContent = 'Sign in';
  }
}

async function handleLogout() {
  await API.logout();
  document.getElementById('leadership-login-form').reset();
  showMessage('');
  showLogin();
}

document.getElementById('leadership-login-form')?.addEventListener('submit', handleLogin);
document.getElementById('leadership-logout-button')?.addEventListener('click', handleLogout);

if (API.isLoggedIn()) loadProfile();
