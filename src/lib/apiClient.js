// Client session token held strictly in JS memory (never persisted in localStorage/sessionStorage)
let inMemoryToken = null;

export function getAuthToken() {
  return inMemoryToken;
}

export function setAuthToken(token) {
  inMemoryToken = token;
}

export function normalizeUsername(raw) {
  return raw
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '_')
    .replace(/[^a-z0-9._-]/g, '');
}

export function isValidUsername(raw) {
  const clean = normalizeUsername(raw);
  return /^[a-z0-9._-]{3,32}$/.test(clean);
}

export async function apiFetch(url, options = {}) {
  const headers = new Headers(options.headers || {});
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  if (inMemoryToken && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${inMemoryToken}`);
  }

  const res = await fetch(url, {
    ...options,
    headers,
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload.error || 'Terjadi kendala saat menghubungi server.');
  }
  return payload;
}
