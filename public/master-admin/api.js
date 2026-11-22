// Master Admin API Client
// Holds server-verified Bearer token and CSRF token strictly in JS memory (never localStorage/sessionStorage).

let authToken = null;
let csrfToken = null;

export function setSessionTokens(token, csrf) {
  authToken = token || null;
  csrfToken = csrf || null;
}

export function clearSessionTokens() {
  authToken = null;
  csrfToken = null;
}

export function hasSession() {
  return Boolean(authToken);
}

export async function apiRequest(path, { method = 'GET', body = null, query = null } = {}) {
  let url = path;
  if (query && typeof query === 'object') {
    const sp = new URLSearchParams();
    Object.entries(query).forEach(([k, v]) => {
      if (v !== undefined && v !== null && String(v) !== '') sp.set(k, String(v));
    });
    const qs = sp.toString();
    if (qs) url += (url.includes('?') ? '&' : '?') + qs;
  }

  const headers = {
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest'
  };
  if (authToken) {
    headers['Authorization'] = `Bearer ${authToken}`;
  }
  if (csrfToken && method !== 'GET' && method !== 'HEAD') {
    headers['X-CSRF-Token'] = csrfToken;
  }
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const res = await fetch(url, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined,
    credentials: 'same-origin'
  });

  let data = {};
  try {
    data = await res.json();
  } catch (_) {}

  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}
