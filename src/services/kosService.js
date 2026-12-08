import { apiFetch, setAuthToken } from '../lib/apiClient';

// --- PUBLIC OVERVIEW ---

export async function fetchPublicKosInfo() {
  return apiFetch('/api/public/kos-info');
}

// --- AUTHENTICATION & ACCOUNT ---

export async function isOwnerAccountClaimed() {
  try {
    const res = await apiFetch('/api/auth/status');
    return res.ownerClaimed;
  } catch {
    return false;
  }
}

export async function loginWithUsername(username, password) {
  const res = await apiFetch('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ username, password }),
  });
  setAuthToken(res.token);
  return {
    role: res.role,
    akun: res.akun,
    ownerProfile: res.ownerProfile,
    penghuni: res.penghuni,
  };
}

export async function claimFirstOwnerAccount(payload) {
  const res = await apiFetch('/api/auth/register-owner', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
  setAuthToken(res.token);
  return {
    role: res.role,
    akun: res.akun,
    ownerProfile: res.ownerProfile,
    penghuni: res.penghuni,
  };
}

export async function lookupActivationCode(kodeRaw) {
  const kode = kodeRaw.trim().toUpperCase();
  if (!kode) return null;
  try {
    return await apiFetch(`/api/auth/activation-code/${encodeURIComponent(kode)}`);
  } catch (err) {
    if (err instanceof Error && err.message.toLowerCase().includes('tidak ditemukan')) {
      return null;
    }
    throw err;
  }
}

export async function activateTenantAccount(params) {
  const res = await apiFetch('/api/auth/activate-tenant', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  setAuthToken(res.token);
  return {
    role: res.role,
    akun: res.akun,
    ownerProfile: res.ownerProfile,
    penghuni: res.penghuni,
  };
}

export async function fetchCurrentSessionUser() {
  return apiFetch('/api/auth/me');
}

export async function changeMyPassword(currentPassword, newPassword) {
  await apiFetch('/api/auth/change-password', {
    method: 'POST',
    body: JSON.stringify({ currentPassword, newPassword }),
  });
}

export function signOutSession() {
  setAuthToken(null);
}

// --- OWNER PROFILE & READ LOADERS ---

export async function updateOwnerProfile(_idOwner, payload) {
  await apiFetch('/api/owner/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function fetchAllOwnerData() {
  return apiFetch('/api/owner/dashboard');
}

export async function fetchTenantPortalData(idPenghuni) {
  const query = idPenghuni ? `?idPenghuni=${encodeURIComponent(idPenghuni)}` : '';
  return apiFetch(`/api/tenant/portal${query}`);
}

// --- MODUL KAMAR ---

export async function createKamar(payload) {
  await apiFetch('/api/kamar', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateKamar(idKamar, payload) {
  await apiFetch(`/api/kamar/${encodeURIComponent(idKamar)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteKamar(idKamar) {
  await apiFetch(`/api/kamar/${encodeURIComponent(idKamar)}`, {
    method: 'DELETE',
  });
}

// --- MODUL TENANT & AKUN AKTIVASI ---

export async function registerTenantWithActivation(payload) {
  return apiFetch('/api/penghuni', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updatePenghuni(idPenghuni, payload, isOwnerEdit) {
  if (isOwnerEdit) {
    await apiFetch(`/api/penghuni/${encodeURIComponent(idPenghuni)}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    return;
  }
  await apiFetch('/api/tenant/profile', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function regenerateActivationCode(params) {
  const res = await apiFetch(`/api/akun/${encodeURIComponent(params.idAkun)}/regenerate-code`, {
    method: 'POST',
    body: JSON.stringify({ masaBerlakuHari: params.masaBerlakuHari }),
  });
  return res.kode;
}

export async function toggleTenantAccountStatus(params) {
  await apiFetch(`/api/akun/${encodeURIComponent(params.idAkun)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ newStatus: params.newStatus }),
  });
}

// --- MODUL SEWA ---

export async function createSewa(payload) {
  await apiFetch('/api/sewa', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function endSewa(idSewa, newStatus) {
  await apiFetch(`/api/sewa/${encodeURIComponent(idSewa)}/end`, {
    method: 'PATCH',
    body: JSON.stringify({ newStatus }),
  });
}

// --- MODUL TAGIHAN ---

export async function createTagihan(payload) {
  await apiFetch('/api/tagihan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateTagihan(idTagihan, payload) {
  await apiFetch(`/api/tagihan/${encodeURIComponent(idTagihan)}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

// --- MODUL PEMBAYARAN ---

export async function submitTransferPayment(payload) {
  await apiFetch('/api/pembayaran/transfer', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function verifyTransferPayment(params) {
  await apiFetch('/api/pembayaran/verify', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}

export async function recordCashPayment(payload) {
  await apiFetch('/api/pembayaran/cash', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

// --- MODUL LAPORAN KERUSAKAN ---

export async function submitDamageReport(payload) {
  await apiFetch('/api/laporan', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateDamageReportStatus(params) {
  await apiFetch(`/api/laporan/${encodeURIComponent(params.idLaporan)}/status`, {
    method: 'PATCH',
    body: JSON.stringify({
      statusPenanganan: params.statusPenanganan,
      catatanPenanganan: params.catatanPenanganan,
    }),
  });
}

// --- EXPLICIT DEMO SEEDING ---

export async function seedInitialKosData() {
  await apiFetch('/api/owner/seed', {
    method: 'POST',
  });
}
