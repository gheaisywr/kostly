import { getAuthToken } from '../lib/apiClient';

function requireSessionToken() {
  const token = getAuthToken();
  if (!token) {
    throw new Error('Sesi pengguna belum aktif. Silakan masuk terlebih dahulu.');
  }
  return token;
}

export async function uploadImageFile(category, file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw new Error('Format gambar harus JPG, PNG, atau WEBP.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Ukuran file maksimal 5 MB.');
  }

  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
    reader.readAsDataURL(file);
  });

  const token = requireSessionToken();
  const res = await fetch(`/api/uploads/${category}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      dataUrl,
      fileName: file.name,
    }),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok || !payload.url) {
    throw new Error(payload.error || 'Gagal mengunggah gambar ke server.');
  }
  return payload.url;
}

export async function fetchProtectedImageObjectUrl(fileUrl) {
  const token = requireSessionToken();
  const res = await fetch(fileUrl, {
    headers: {
      Authorization: `Bearer ${token}`,
    },
  });
  if (!res.ok) {
    throw new Error('Tidak dapat memuat gambar atau akses ditolak.');
  }
  const blob = await res.blob();
  return URL.createObjectURL(blob);
}
