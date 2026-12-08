import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  computeStatusTagihan,
  hashPassword,
  isValidUsername,
  makeActivationCode,
  makeId,
  normalizeUsername,
  readDb,
  sanitizeAkun,
  todayIsoDate,
  verifyPassword,
  withDbTransaction,
} from './server/jsonDb.js';
import { seedDummyKosData } from './server/dummySeed.js';

dotenv.config();

const PORT = 3000;
const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');
const ALLOWED_CATEGORIES = new Set(['bukti-pembayaran', 'foto-kerusakan']);
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days

const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function signSessionToken(akun) {
  const now = Date.now();
  const payload = {
    idAkun: akun.idAkun,
    role: akun.role,
    iat: now,
    exp: now + SESSION_TTL_MS,
    jti: crypto.randomBytes(8).toString('hex'),
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifySessionToken(token) {
  const dotIdx = token.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  try {
    const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return null;
    }
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed || typeof parsed.idAkun !== 'string' || typeof parsed.exp !== 'number') {
      return null;
    }
    if (parsed.exp <= Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const requireAuth = (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Sesi belum aktif. Silakan masuk terlebih dahulu.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  const payload = verifySessionToken(token);
  if (!payload) {
    res.status(401).json({ error: 'Sesi masuk tidak valid atau sudah berakhir. Silakan masuk kembali.' });
    return;
  }

  const db = readDb();
  const akun = db.akun.find((a) => a.idAkun === payload.idAkun);
  if (!akun) {
    res.status(401).json({ error: 'Akun tidak ditemukan. Silakan masuk kembali.' });
    return;
  }
  if (akun.statusAkun !== 'aktif') {
    res.status(403).json({
      error: 'Akun Anda sedang nonaktif. Hubungi Pemilik Kos untuk mengaktifkan kembali.',
    });
    return;
  }

  req.auth = {
    idAkun: akun.idAkun,
    username: akun.username,
    role: akun.role,
    idPenghuni: akun.idPenghuni,
  };
  next();
};

const requireOwner = (req, res, next) => {
  if (!req.auth || req.auth.role !== 'owner') {
    res.status(403).json({ error: 'Menu ini khusus untuk Pemilik Kos.' });
    return;
  }
  next();
};

function detectImageType(buffer) {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', mime: 'image/jpeg' };
  }
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { ext: 'png', mime: 'image/png' };
  }
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { ext: 'webp', mime: 'image/webp' };
  }
  return null;
}

function ensureSafeCategoryPath(category) {
  if (!ALLOWED_CATEGORIES.has(category)) return null;
  const dir = path.resolve(UPLOADS_ROOT, category);
  if (!dir.startsWith(UPLOADS_ROOT + path.sep)) return null;
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}

function asTrimmedString(val) {
  return typeof val === 'string' ? val.trim() : '';
}

function isIsoDate(val) {
  return /^\d{4}-\d{2}-\d{2}$/.test(val);
}

function handleRouteError(res, err, fallback) {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  const msg = err instanceof Error ? err.message : fallback;
  res.status(500).json({ error: msg || fallback });
}

function buildAuthUserResponse(akun, ownerProfile, penghuni) {
  return {
    role: akun.role,
    akun: sanitizeAkun(akun),
    ownerProfile,
    penghuni,
  };
}

async function startServer() {
  readDb();
  await withDbTransaction((db) => {
    seedDummyKosData(db);
  });

  const app = express();
  app.use(express.json({ limit: '8mb' }));

  // --- AUTHENTICATION ROUTES (JSON + SCRYPT + SIGNED BEARER TOKEN) ---

  app.get('/api/auth/status', (_req, res) => {
    const db = readDb();
    const ownerClaimed = db.owner.length > 0 || db.akun.some((a) => a.role === 'owner');
    res.json({ ownerClaimed });
  });

  app.get('/api/public/kos-info', (_req, res) => {
    const db = readDb();
    const ownerClaimed = db.owner.length > 0 || db.akun.some((a) => a.role === 'owner');
    const kamars = [...db.kamar]
      .sort((a, b) => a.nomorKamar.localeCompare(b.nomorKamar))
      .map((k) => ({
        idKamar: k.idKamar,
        nomorKamar: k.nomorKamar,
        hargaSewa: k.hargaSewa,
        fasilitas: k.fasilitas,
        deskripsi: k.deskripsi,
        statusKamar: k.statusKamar,
      }));
    const kamarKosong = kamars.filter((k) => k.statusKamar === 'kosong').length;
    const hargaMulai = kamars.length > 0 ? Math.min(...kamars.map((k) => k.hargaSewa)) : 0;

    res.json({
      ownerClaimed,
      alamatKos: db.owner[0]?.alamat || 'Lokasi Kos Utama',
      totalKamar: kamars.length,
      kamarKosong,
      hargaMulai,
      kamars,
    });
  });

  app.post('/api/auth/register-owner', async (req, res) => {
    try {
      const namaOwner = asTrimmedString(req.body?.namaOwner);
      const rawUsername = asTrimmedString(req.body?.username);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const noTelepon = asTrimmedString(req.body?.noTelepon) || '081234567890';
      const alamat = asTrimmedString(req.body?.alamat) || 'Alamat Kos Utama';
      const emailKontak = asTrimmedString(req.body?.emailKontak);

      if (namaOwner.length < 2 || namaOwner.length > 120) {
        throw new HttpError(400, 'Nama Pemilik Kos minimal 2 huruf.');
      }
      if (!isValidUsername(rawUsername)) {
        throw new HttpError(400, 'Username minimal 3 huruf/angka (contoh: pemilik atau ibu_rahma).');
      }
      if (password.length < 6 || password.length > 128) {
        throw new HttpError(400, 'Kata sandi minimal 6 hingga 128 karakter.');
      }

      const cleanUsername = normalizeUsername(rawUsername);
      const result = await withDbTransaction((db) => {
        if (db.owner.length > 0 || db.akun.some((a) => a.role === 'owner')) {
          throw new HttpError(
            409,
            'Akun Pemilik Kos sudah pernah dibuat. Silakan masuk dengan username dan kata sandi.'
          );
        }
        if (db.akun.some((a) => a.username.toLowerCase() === cleanUsername)) {
          throw new HttpError(409, 'Username ini sudah dipakai. Silakan pilih username lain.');
        }

        const now = new Date().toISOString();
        const idAkun = makeId('akn');
        const idOwner = makeId('own');
        const email = emailKontak || `${cleanUsername}@koskelola.lokal`;

        const newAkun = {
          idAkun,
          username: cleanUsername,
          passwordHash: hashPassword(password),
          role: 'owner',
          statusAkun: 'aktif',
          kodeAktivasi: null,
          aktivasiKadaluarsa: null,
          tanggalAktivasi: now,
          idPenghuni: null,
          email,
          createdAt: now,
          updatedAt: now,
        };

        const newOwner = {
          idOwner,
          idAkun,
          namaOwner,
          noTelepon,
          alamat,
          email,
          createdAt: now,
          updatedAt: now,
        };

        db.akun.push(newAkun);
        db.owner.push(newOwner);

        const token = signSessionToken(newAkun);
        return {
          token,
          ...buildAuthUserResponse(newAkun, newOwner, null),
        };
      });

      res.status(201).json(result);
    } catch (err) {
      handleRouteError(res, err, 'Gagal membuat akun Pemilik Kos.');
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const rawUsername = asTrimmedString(req.body?.username);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      if (!rawUsername || !password) {
        throw new HttpError(400, 'Username dan kata sandi wajib diisi.');
      }

      const cleanUsername = normalizeUsername(rawUsername);
      const db = readDb();
      const akun = db.akun.find((a) => a.username.toLowerCase() === cleanUsername);

      if (!akun) {
        throw new HttpError(401, 'Username atau kata sandi belum cocok. Mohon periksa kembali ketikan Anda.');
      }
      if (akun.statusAkun === 'belum_aktif') {
        throw new HttpError(
          403,
          'Akun ini belum diaktivasi. Pilih tab "Aktivasi Penghuni" lalu masukkan Kode Aktivasi dari Pemilik Kos.'
        );
      }
      if (!verifyPassword(password, akun.passwordHash)) {
        throw new HttpError(401, 'Username atau kata sandi belum cocok. Mohon periksa kembali ketikan Anda.');
      }
      if (akun.statusAkun !== 'aktif') {
        throw new HttpError(
          403,
          'Akun Anda saat ini berstatus nonaktif. Silakan hubungi Pemilik Kos untuk mengaktifkan kembali.'
        );
      }

      const ownerProfile =
        akun.role === 'owner' ? db.owner.find((o) => o.idAkun === akun.idAkun) ?? null : null;
      const penghuni =
        akun.role === 'tenant' && akun.idPenghuni
          ? db.penghuni.find((p) => p.idPenghuni === akun.idPenghuni) ?? null
          : null;

      if (akun.role === 'tenant' && !penghuni) {
        throw new HttpError(404, 'Data profil penghuni tidak ditemukan.');
      }

      const token = signSessionToken(akun);
      res.json({
        token,
        ...buildAuthUserResponse(akun, ownerProfile, penghuni),
      });
    } catch (err) {
      handleRouteError(res, err, 'Gagal masuk ke sistem.');
    }
  });

  app.get('/api/auth/me', requireAuth, (req, res) => {
    const db = readDb();
    const akun = db.akun.find((a) => a.idAkun === req.auth.idAkun);
    if (!akun) {
      res.status(401).json({ error: 'Akun tidak ditemukan.' });
      return;
    }
    const ownerProfile =
      akun.role === 'owner' ? db.owner.find((o) => o.idAkun === akun.idAkun) ?? null : null;
    const penghuni =
      akun.role === 'tenant' && akun.idPenghuni
        ? db.penghuni.find((p) => p.idPenghuni === akun.idPenghuni) ?? null
        : null;
    res.json(buildAuthUserResponse(akun, ownerProfile, penghuni));
  });

  app.post('/api/auth/change-password', requireAuth, async (req, res) => {
    try {
      const currentPassword =
        typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

      if (!currentPassword) {
        throw new HttpError(400, 'Ketik kata sandi lama Anda terlebih dahulu.');
      }
      if (newPassword.length < 6 || newPassword.length > 128) {
        throw new HttpError(400, 'Kata sandi baru harus 6 hingga 128 karakter.');
      }

      await withDbTransaction((db) => {
        const akun = db.akun.find((a) => a.idAkun === req.auth.idAkun);
        if (!akun) {
          throw new HttpError(404, 'Akun tidak ditemukan.');
        }
        if (!verifyPassword(currentPassword, akun.passwordHash)) {
          throw new HttpError(400, 'Kata sandi lama tidak cocok.');
        }
        akun.passwordHash = hashPassword(newPassword);
        akun.updatedAt = new Date().toISOString();
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui kata sandi.');
    }
  });

  app.get('/api/auth/activation-code/:kode', (req, res) => {
    const kode = asTrimmedString(req.params.kode).toUpperCase();
    if (!kode) {
      res.status(400).json({ error: 'Kode aktivasi wajib diisi.' });
      return;
    }
    const db = readDb();
    const record = db.aktivasi_codes.find((c) => c.kode === kode);
    if (!record) {
      res.status(404).json({ error: 'Kode aktivasi tidak ditemukan.' });
      return;
    }
    const akun = db.akun.find((a) => a.idAkun === record.idAkun);
    res.json({
      kode: record.kode,
      idAkun: record.idAkun,
      idPenghuni: record.idPenghuni,
      namaPenghuni: record.namaPenghuni,
      status: record.status,
      aktivasiKadaluarsa: record.aktivasiKadaluarsa,
      suggestedUsername: akun?.username || null,
    });
  });

  app.post('/api/auth/activate-tenant', async (req, res) => {
    try {
      const kode = asTrimmedString(req.body?.kode).toUpperCase();
      const rawUsername = asTrimmedString(req.body?.username);
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!kode) {
        throw new HttpError(400, 'Kode aktivasi wajib diisi.');
      }
      if (!isValidUsername(rawUsername)) {
        throw new HttpError(400, 'Username minimal 3 huruf/angka (contoh: budi_a101).');
      }
      if (password.length < 6 || password.length > 128) {
        throw new HttpError(400, 'Kata sandi minimal 6 hingga 128 karakter.');
      }

      const cleanUsername = normalizeUsername(rawUsername);

      const result = await withDbTransaction((db) => {
        const codeRecord = db.aktivasi_codes.find((c) => c.kode === kode);
        if (!codeRecord) {
          throw new HttpError(404, 'Kode aktivasi tidak ditemukan.');
        }
        if (codeRecord.status !== 'belum_aktif') {
          throw new HttpError(400, 'Kode aktivasi sudah digunakan atau dinonaktifkan.');
        }
        if (new Date(codeRecord.aktivasiKadaluarsa).getTime() <= Date.now()) {
          throw new HttpError(400, 'Kode aktivasi sudah kedaluwarsa. Minta Pemilik Kos membuat kode baru.');
        }

        const akun = db.akun.find((a) => a.idAkun === codeRecord.idAkun);
        const penghuni = db.penghuni.find((p) => p.idPenghuni === codeRecord.idPenghuni);
        if (!akun || !penghuni) {
          throw new HttpError(404, 'Data akun atau penghuni tidak ditemukan.');
        }
        if (akun.statusAkun !== 'belum_aktif') {
          throw new HttpError(400, 'Akun ini sudah diaktivasi sebelumnya.');
        }

        const usernameTaken = db.akun.some(
          (a) => a.idAkun !== akun.idAkun && a.username.toLowerCase() === cleanUsername
        );
        if (usernameTaken) {
          throw new HttpError(409, 'Username sudah dipakai pengguna lain. Silakan pilih username lain.');
        }

        const now = new Date().toISOString();
        codeRecord.status = 'aktif';
        codeRecord.claimedByIdAkun = akun.idAkun;
        codeRecord.updatedAt = now;

        akun.username = cleanUsername;
        akun.passwordHash = hashPassword(password);
        akun.statusAkun = 'aktif';
        akun.kodeAktivasi = null;
        akun.tanggalAktivasi = now;
        akun.updatedAt = now;

        penghuni.statusPenghuni = 'aktif';
        penghuni.updatedAt = now;

        const token = signSessionToken(akun);
        return {
          token,
          ...buildAuthUserResponse(akun, null, penghuni),
        };
      });

      res.json(result);
    } catch (err) {
      handleRouteError(res, err, 'Gagal mengaktifkan akun penghuni.');
    }
  });

  // --- OWNER DASHBOARD & PROFILE ---

  app.get('/api/owner/dashboard', requireAuth, requireOwner, (_req, res) => {
    const db = readDb();
    res.json({
      kamars: [...db.kamar].sort((a, b) => a.nomorKamar.localeCompare(b.nomorKamar)),
      penghunis: [...db.penghuni].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      akuns: db.akun.filter((a) => a.role === 'tenant').map(sanitizeAkun),
      sewas: [...db.sewa].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      tagihans: [...db.tagihan].sort((a, b) => b.tanggalTagihan.localeCompare(a.tanggalTagihan)),
      pembayarans: [...db.pembayaran].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
      laporans: [...db.laporan_kerusakan].sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
    });
  });

  app.put('/api/owner/profile', requireAuth, requireOwner, async (req, res) => {
    try {
      const namaOwner = asTrimmedString(req.body?.namaOwner);
      const noTelepon = asTrimmedString(req.body?.noTelepon);
      const alamat = asTrimmedString(req.body?.alamat);
      const email = asTrimmedString(req.body?.email);

      if (namaOwner.length < 2) {
        throw new HttpError(400, 'Nama pemilik minimal 2 huruf.');
      }

      await withDbTransaction((db) => {
        const owner = db.owner.find((o) => o.idAkun === req.auth.idAkun) ?? db.owner[0];
        if (!owner) {
          throw new HttpError(404, 'Profil pemilik tidak ditemukan.');
        }
        const now = new Date().toISOString();
        owner.namaOwner = namaOwner;
        owner.noTelepon = noTelepon || owner.noTelepon;
        owner.alamat = alamat || owner.alamat;
        owner.email = email || owner.email;
        owner.updatedAt = now;
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui profil pemilik.');
    }
  });

  app.post('/api/owner/seed', requireAuth, requireOwner, async (_req, res) => {
    try {
      await withDbTransaction((db) => {
        if (db.kamar.length > 0) {
          throw new HttpError(400, 'Data kamar sudah ada. Fitur pengisian awal hanya untuk kondisi kosong.');
        }
        seedDummyKosData(db);
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal mengisi data contoh awal.');
    }
  });

  // --- KAMAR ROUTES (OWNER ONLY) ---

  app.post('/api/kamar', requireAuth, requireOwner, async (req, res) => {
    try {
      const nomorKamar = asTrimmedString(req.body?.nomorKamar);
      const hargaSewa = Number(req.body?.hargaSewa);
      const fasilitas = asTrimmedString(req.body?.fasilitas);
      const deskripsi = asTrimmedString(req.body?.deskripsi);
      const statusKamar = asTrimmedString(req.body?.statusKamar);

      if (!nomorKamar) throw new HttpError(400, 'Nomor kamar wajib diisi.');
      if (!Number.isFinite(hargaSewa) || hargaSewa <= 0) {
        throw new HttpError(400, 'Harga sewa harus lebih dari Rp0.');
      }
      if (!['kosong', 'terisi', 'perbaikan'].includes(statusKamar)) {
        throw new HttpError(400, 'Status kamar tidak valid.');
      }

      await withDbTransaction((db) => {
        if (db.kamar.some((k) => k.nomorKamar.toLowerCase() === nomorKamar.toLowerCase())) {
          throw new HttpError(409, `Nomor kamar ${nomorKamar} sudah terdaftar.`);
        }
        const now = new Date().toISOString();
        db.kamar.push({
          idKamar: makeId('kmr'),
          nomorKamar,
          hargaSewa,
          fasilitas,
          deskripsi,
          statusKamar,
          activeSewaId: null,
          activePenghuniId: null,
          createdAt: now,
          updatedAt: now,
        });
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menambahkan kamar.');
    }
  });

  app.put('/api/kamar/:idKamar', requireAuth, requireOwner, async (req, res) => {
    try {
      const idKamar = asTrimmedString(req.params.idKamar);
      const nomorKamar = asTrimmedString(req.body?.nomorKamar);
      const hargaSewa = Number(req.body?.hargaSewa);
      const fasilitas = asTrimmedString(req.body?.fasilitas);
      const deskripsi = asTrimmedString(req.body?.deskripsi);
      const statusKamar = asTrimmedString(req.body?.statusKamar);

      if (!nomorKamar) throw new HttpError(400, 'Nomor kamar wajib diisi.');
      if (!Number.isFinite(hargaSewa) || hargaSewa <= 0) {
        throw new HttpError(400, 'Harga sewa harus lebih dari Rp0.');
      }
      if (!['kosong', 'terisi', 'perbaikan'].includes(statusKamar)) {
        throw new HttpError(400, 'Status kamar tidak valid.');
      }

      await withDbTransaction((db) => {
        const kamar = db.kamar.find((k) => k.idKamar === idKamar);
        if (!kamar) throw new HttpError(404, 'Kamar tidak ditemukan.');
        if (kamar.activeSewaId && statusKamar !== 'terisi') {
          throw new HttpError(
            400,
            'Kamar masih memiliki sewa aktif. Selesaikan sewa terlebih dahulu sebelum mengubah status kamar.'
          );
        }
        const duplicate = db.kamar.some(
          (k) => k.idKamar !== idKamar && k.nomorKamar.toLowerCase() === nomorKamar.toLowerCase()
        );
        if (duplicate) {
          throw new HttpError(409, `Nomor kamar ${nomorKamar} sudah dipakai kamar lain.`);
        }

        kamar.nomorKamar = nomorKamar;
        kamar.hargaSewa = hargaSewa;
        kamar.fasilitas = fasilitas;
        kamar.deskripsi = deskripsi;
        kamar.statusKamar = statusKamar;
        kamar.updatedAt = new Date().toISOString();
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui kamar.');
    }
  });

  app.delete('/api/kamar/:idKamar', requireAuth, requireOwner, async (req, res) => {
    try {
      const idKamar = asTrimmedString(req.params.idKamar);
      await withDbTransaction((db) => {
        const idx = db.kamar.findIndex((k) => k.idKamar === idKamar);
        if (idx === -1) throw new HttpError(404, 'Kamar tidak ditemukan.');
        if (db.sewa.some((s) => s.idKamar === idKamar)) {
          throw new HttpError(400, 'Kamar memiliki riwayat sewa sehingga tidak dapat dihapus.');
        }
        db.kamar.splice(idx, 1);
      });
      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal menghapus kamar.');
    }
  });

  // --- PENGHUNI & AKUN ROUTES ---

  app.post('/api/penghuni', requireAuth, requireOwner, async (req, res) => {
    try {
      const namaPenghuni = asTrimmedString(req.body?.namaPenghuni);
      const noTelepon = asTrimmedString(req.body?.noTelepon);
      const alamat = asTrimmedString(req.body?.alamat);
      const rawUsername = asTrimmedString(req.body?.username);
      const masaBerlakuHari = Math.min(90, Math.max(1, Number(req.body?.masaBerlakuHari) || 7));

      if (namaPenghuni.length < 2) throw new HttpError(400, 'Nama penghuni minimal 2 huruf.');
      if (!noTelepon) throw new HttpError(400, 'Nomor telepon wajib diisi.');
      if (!alamat) throw new HttpError(400, 'Alamat asal wajib diisi.');
      if (!isValidUsername(rawUsername)) {
        throw new HttpError(400, 'Username awal minimal 3 huruf/angka.');
      }

      const cleanUsername = normalizeUsername(rawUsername);

      const created = await withDbTransaction((db) => {
        if (db.akun.some((a) => a.username.toLowerCase() === cleanUsername)) {
          throw new HttpError(409, 'Username sudah terdaftar. Silakan gunakan username lain.');
        }

        const now = new Date().toISOString();
        const idPenghuni = makeId('phn');
        const idAkun = makeId('akn');
        let kodeAktivasi = makeActivationCode();
        while (db.aktivasi_codes.some((c) => c.kode === kodeAktivasi)) {
          kodeAktivasi = makeActivationCode();
        }
        const aktivasiKadaluarsa = new Date(
          Date.now() + masaBerlakuHari * 24 * 60 * 60 * 1000
        ).toISOString();

        db.penghuni.push({
          idPenghuni,
          idAkun,
          namaPenghuni,
          noTelepon,
          alamat,
          statusPenghuni: 'calon',
          createdAt: now,
          updatedAt: now,
        });

        db.akun.push({
          idAkun,
          username: cleanUsername,
          passwordHash: null,
          role: 'tenant',
          statusAkun: 'belum_aktif',
          kodeAktivasi,
          aktivasiKadaluarsa,
          tanggalAktivasi: null,
          idPenghuni,
          email: null,
          createdAt: now,
          updatedAt: now,
        });

        db.aktivasi_codes.push({
          kode: kodeAktivasi,
          idAkun,
          idPenghuni,
          namaPenghuni,
          status: 'belum_aktif',
          aktivasiKadaluarsa,
          claimedByIdAkun: null,
          createdAt: now,
          updatedAt: now,
        });

        return { idPenghuni, kodeAktivasi };
      });

      res.status(201).json(created);
    } catch (err) {
      handleRouteError(res, err, 'Gagal mendaftarkan penghuni.');
    }
  });

  app.put('/api/penghuni/:idPenghuni', requireAuth, requireOwner, async (req, res) => {
    try {
      const idPenghuni = asTrimmedString(req.params.idPenghuni);
      const namaPenghuni = asTrimmedString(req.body?.namaPenghuni);
      const noTelepon = asTrimmedString(req.body?.noTelepon);
      const alamat = asTrimmedString(req.body?.alamat);
      const statusPenghuni = asTrimmedString(req.body?.statusPenghuni);

      if (namaPenghuni.length < 2) throw new HttpError(400, 'Nama penghuni minimal 2 huruf.');
      if (statusPenghuni && !['calon', 'aktif', 'keluar'].includes(statusPenghuni)) {
        throw new HttpError(400, 'Status penghuni tidak valid.');
      }

      await withDbTransaction((db) => {
        const p = db.penghuni.find((item) => item.idPenghuni === idPenghuni);
        if (!p) throw new HttpError(404, 'Data penghuni tidak ditemukan.');

        p.namaPenghuni = namaPenghuni;
        p.noTelepon = noTelepon || p.noTelepon;
        p.alamat = alamat || p.alamat;
        if (statusPenghuni) {
          p.statusPenghuni = statusPenghuni;
        }
        p.updatedAt = new Date().toISOString();
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui data penghuni.');
    }
  });

  app.post('/api/akun/:idAkun/regenerate-code', requireAuth, requireOwner, async (req, res) => {
    try {
      const idAkun = asTrimmedString(req.params.idAkun);
      const masaBerlakuHari = Math.min(90, Math.max(1, Number(req.body?.masaBerlakuHari) || 7));

      const newKode = await withDbTransaction((db) => {
        const akun = db.akun.find((a) => a.idAkun === idAkun && a.role === 'tenant');
        if (!akun || !akun.idPenghuni) throw new HttpError(404, 'Akun penghuni tidak ditemukan.');
        const penghuni = db.penghuni.find((p) => p.idPenghuni === akun.idPenghuni);
        if (!penghuni) throw new HttpError(404, 'Data penghuni tidak ditemukan.');

        if (akun.kodeAktivasi) {
          db.aktivasi_codes = db.aktivasi_codes.filter((c) => c.kode !== akun.kodeAktivasi);
        }

        let kode = makeActivationCode();
        while (db.aktivasi_codes.some((c) => c.kode === kode)) {
          kode = makeActivationCode();
        }
        const now = new Date().toISOString();
        const expiry = new Date(Date.now() + masaBerlakuHari * 24 * 60 * 60 * 1000).toISOString();

        akun.kodeAktivasi = kode;
        akun.aktivasiKadaluarsa = expiry;
        akun.statusAkun = 'belum_aktif';
        akun.passwordHash = null;
        akun.tanggalAktivasi = null;
        akun.updatedAt = now;

        db.aktivasi_codes.push({
          kode,
          idAkun: akun.idAkun,
          idPenghuni: penghuni.idPenghuni,
          namaPenghuni: penghuni.namaPenghuni,
          status: 'belum_aktif',
          aktivasiKadaluarsa: expiry,
          claimedByIdAkun: null,
          createdAt: now,
          updatedAt: now,
        });

        return kode;
      });

      res.json({ kode: newKode });
    } catch (err) {
      handleRouteError(res, err, 'Gagal membuat kode aktivasi baru.');
    }
  });

  app.patch('/api/akun/:idAkun/status', requireAuth, requireOwner, async (req, res) => {
    try {
      const idAkun = asTrimmedString(req.params.idAkun);
      const newStatus = asTrimmedString(req.body?.newStatus);
      if (newStatus !== 'aktif' && newStatus !== 'nonaktif') {
        throw new HttpError(400, 'Status akun tidak valid.');
      }

      await withDbTransaction((db) => {
        const akun = db.akun.find((a) => a.idAkun === idAkun && a.role === 'tenant');
        if (!akun) throw new HttpError(404, 'Akun penghuni tidak ditemukan.');
        akun.statusAkun = newStatus;
        akun.updatedAt = new Date().toISOString();
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal mengubah status akun.');
    }
  });

  // --- SEWA ROUTES (OWNER ONLY) ---

  app.post('/api/sewa', requireAuth, requireOwner, async (req, res) => {
    try {
      const idPenghuni = asTrimmedString(req.body?.idPenghuni);
      const idKamar = asTrimmedString(req.body?.idKamar);
      const tanggalMulai = asTrimmedString(req.body?.tanggalMulai);
      const tanggalAkhir = asTrimmedString(req.body?.tanggalAkhir);
      const tanggalJatuhTempo = Number(req.body?.tanggalJatuhTempo);

      if (!idPenghuni || !idKamar) throw new HttpError(400, 'Penghuni dan kamar wajib dipilih.');
      if (!isIsoDate(tanggalMulai) || !isIsoDate(tanggalAkhir)) {
        throw new HttpError(400, 'Tanggal mulai dan tanggal akhir wajib diisi.');
      }
      if (!Number.isFinite(tanggalJatuhTempo) || tanggalJatuhTempo < 1 || tanggalJatuhTempo > 28) {
        throw new HttpError(400, 'Tanggal jatuh tempo harus antara 1 sampai 28.');
      }

      await withDbTransaction((db) => {
        const kamar = db.kamar.find((k) => k.idKamar === idKamar);
        const penghuni = db.penghuni.find((p) => p.idPenghuni === idPenghuni);
        if (!kamar) throw new HttpError(404, 'Data kamar tidak ditemukan.');
        if (!penghuni) throw new HttpError(404, 'Data penghuni tidak ditemukan.');

        if (kamar.statusKamar !== 'kosong' || kamar.activeSewaId) {
          throw new HttpError(
            400,
            `Kamar ${kamar.nomorKamar} tidak tersedia atau masih memiliki sewa aktif.`
          );
        }

        const now = new Date().toISOString();
        const idSewa = makeId('swa');
        db.sewa.push({
          idSewa,
          idPenghuni: penghuni.idPenghuni,
          namaPenghuni: penghuni.namaPenghuni,
          idKamar: kamar.idKamar,
          nomorKamar: kamar.nomorKamar,
          hargaSewa: kamar.hargaSewa,
          tanggalMulai,
          tanggalAkhir,
          tanggalJatuhTempo,
          statusSewa: 'aktif',
          createdAt: now,
          updatedAt: now,
        });

        kamar.statusKamar = 'terisi';
        kamar.activeSewaId = idSewa;
        kamar.activePenghuniId = penghuni.idPenghuni;
        kamar.updatedAt = now;

        if (penghuni.statusPenghuni === 'calon') {
          penghuni.statusPenghuni = 'aktif';
          penghuni.updatedAt = now;
        }
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal membuat kontrak sewa.');
    }
  });

  app.patch('/api/sewa/:idSewa/end', requireAuth, requireOwner, async (req, res) => {
    try {
      const idSewa = asTrimmedString(req.params.idSewa);
      const newStatus = asTrimmedString(req.body?.newStatus);
      if (newStatus !== 'selesai' && newStatus !== 'dibatalkan') {
        throw new HttpError(400, 'Status akhir sewa tidak valid.');
      }

      await withDbTransaction((db) => {
        const sewa = db.sewa.find((s) => s.idSewa === idSewa);
        if (!sewa) throw new HttpError(404, 'Data sewa tidak ditemukan.');
        if (sewa.statusSewa !== 'aktif') {
          throw new HttpError(400, 'Hanya kontrak sewa aktif yang dapat diselesaikan atau dibatalkan.');
        }

        const now = new Date().toISOString();
        sewa.statusSewa = newStatus;
        sewa.updatedAt = now;

        const kamar = db.kamar.find((k) => k.idKamar === sewa.idKamar);
        if (kamar && kamar.activeSewaId === idSewa) {
          kamar.statusKamar = 'kosong';
          kamar.activeSewaId = null;
          kamar.activePenghuniId = null;
          kamar.updatedAt = now;
        }
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal mengakhiri kontrak sewa.');
    }
  });

  // --- TAGIHAN ROUTES (OWNER ONLY) ---

  app.post('/api/tagihan', requireAuth, requireOwner, async (req, res) => {
    try {
      const idSewa = asTrimmedString(req.body?.idSewa);
      const periodeTagihan = asTrimmedString(req.body?.periodeTagihan);
      const tanggalTagihan = asTrimmedString(req.body?.tanggalTagihan);
      const tanggalJatuhTempo = asTrimmedString(req.body?.tanggalJatuhTempo);
      const nominal = Number(req.body?.nominal);

      if (!idSewa) throw new HttpError(400, 'Kontrak sewa wajib dipilih.');
      if (!periodeTagihan) throw new HttpError(400, 'Periode tagihan wajib diisi.');
      if (!isIsoDate(tanggalTagihan) || !isIsoDate(tanggalJatuhTempo)) {
        throw new HttpError(400, 'Tanggal tagihan dan jatuh tempo wajib diisi.');
      }
      if (!Number.isFinite(nominal) || nominal <= 0) {
        throw new HttpError(400, 'Nominal tagihan harus lebih dari 0.');
      }

      await withDbTransaction((db) => {
        const sewa = db.sewa.find((s) => s.idSewa === idSewa);
        if (!sewa) throw new HttpError(404, 'Data sewa tidak ditemukan.');
        if (sewa.statusSewa !== 'aktif') {
          throw new HttpError(400, 'Tagihan hanya dapat dibuat untuk sewa yang berstatus aktif.');
        }

        const now = new Date().toISOString();
        const statusTagihan = computeStatusTagihan(nominal, tanggalJatuhTempo, false);

        db.tagihan.push({
          idTagihan: makeId('tgh'),
          idSewa: sewa.idSewa,
          idPenghuni: sewa.idPenghuni,
          namaPenghuni: sewa.namaPenghuni,
          idKamar: sewa.idKamar,
          nomorKamar: sewa.nomorKamar,
          periodeTagihan,
          tanggalTagihan,
          tanggalJatuhTempo,
          nominal,
          totalDibayar: 0,
          sisaTagihan: nominal,
          statusTagihan,
          createdAt: now,
          updatedAt: now,
        });
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal membuat tagihan.');
    }
  });

  app.put('/api/tagihan/:idTagihan', requireAuth, requireOwner, async (req, res) => {
    try {
      const idTagihan = asTrimmedString(req.params.idTagihan);
      const periodeTagihan = asTrimmedString(req.body?.periodeTagihan);
      const tanggalTagihan = asTrimmedString(req.body?.tanggalTagihan);
      const tanggalJatuhTempo = asTrimmedString(req.body?.tanggalJatuhTempo);
      const nominal = Number(req.body?.nominal);

      if (!periodeTagihan) throw new HttpError(400, 'Periode tagihan wajib diisi.');
      if (!isIsoDate(tanggalTagihan) || !isIsoDate(tanggalJatuhTempo)) {
        throw new HttpError(400, 'Tanggal tagihan dan jatuh tempo wajib diisi.');
      }
      if (!Number.isFinite(nominal) || nominal <= 0) {
        throw new HttpError(400, 'Nominal tagihan harus lebih dari 0.');
      }

      await withDbTransaction((db) => {
        const tagihan = db.tagihan.find((t) => t.idTagihan === idTagihan);
        if (!tagihan) throw new HttpError(404, 'Tagihan tidak ditemukan.');
        if (nominal < tagihan.totalDibayar) {
          throw new HttpError(
            400,
            `Nominal baru tidak boleh lebih kecil dari total pembayaran yang sudah diterima (${tagihan.totalDibayar}).`
          );
        }

        const hasPending = db.pembayaran.some(
          (p) => p.idTagihan === idTagihan && p.statusVerifikasi === 'menunggu'
        );
        const sisa = nominal - tagihan.totalDibayar;

        tagihan.periodeTagihan = periodeTagihan;
        tagihan.tanggalTagihan = tanggalTagihan;
        tagihan.tanggalJatuhTempo = tanggalJatuhTempo;
        tagihan.nominal = nominal;
        tagihan.sisaTagihan = sisa;
        tagihan.statusTagihan = computeStatusTagihan(sisa, tanggalJatuhTempo, hasPending);
        tagihan.updatedAt = new Date().toISOString();
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui tagihan.');
    }
  });

  // --- PEMBAYARAN ROUTES ---

  app.post('/api/pembayaran/verify', requireAuth, requireOwner, async (req, res) => {
    try {
      const idPembayaran = asTrimmedString(req.body?.idPembayaran);
      const decision = asTrimmedString(req.body?.decision);
      const catatanVerifikasi = asTrimmedString(req.body?.catatanVerifikasi);

      if (!idPembayaran) throw new HttpError(400, 'ID pembayaran tidak valid.');
      if (decision !== 'diterima' && decision !== 'ditolak') {
        throw new HttpError(400, 'Keputusan verifikasi harus diterima atau ditolak.');
      }

      await withDbTransaction((db) => {
        const pby = db.pembayaran.find((p) => p.idPembayaran === idPembayaran);
        if (!pby) throw new HttpError(404, 'Transaksi pembayaran tidak ditemukan.');
        if (pby.statusVerifikasi !== 'menunggu') {
          throw new HttpError(400, 'Transaksi ini sudah diverifikasi sebelumnya.');
        }

        const tagihan = db.tagihan.find((t) => t.idTagihan === pby.idTagihan);
        if (!tagihan) throw new HttpError(404, 'Tagihan terkait tidak ditemukan.');

        const hasOtherPending = db.pembayaran.some(
          (p) => p.idTagihan === pby.idTagihan && p.idPembayaran !== idPembayaran && p.statusVerifikasi === 'menunggu'
        );

        let newTotalDibayar = tagihan.totalDibayar;
        let newSisa = tagihan.sisaTagihan;

        if (decision === 'diterima') {
          if (pby.nominalPembayaran > tagihan.sisaTagihan) {
            throw new HttpError(
              400,
              'Nominal pengajuan melebihi sisa tagihan saat ini. Tolak pengajuan dan minta penghuni mengirim nominal yang sesuai.'
            );
          }
          newTotalDibayar = tagihan.totalDibayar + pby.nominalPembayaran;
          newSisa = Math.max(0, tagihan.nominal - newTotalDibayar);
        }

        const now = new Date().toISOString();
        pby.statusVerifikasi = decision;
        pby.tanggalVerifikasi = todayIsoDate();
        pby.catatanVerifikasi = catatanVerifikasi || null;
        pby.updatedAt = now;

        tagihan.totalDibayar = newTotalDibayar;
        tagihan.sisaTagihan = newSisa;
        tagihan.statusTagihan = computeStatusTagihan(newSisa, tagihan.tanggalJatuhTempo, hasOtherPending);
        tagihan.updatedAt = now;
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memverifikasi pembayaran.');
    }
  });

  app.post('/api/pembayaran/cash', requireAuth, requireOwner, async (req, res) => {
    try {
      const idTagihan = asTrimmedString(req.body?.idTagihan);
      const nominalPembayaran = Number(req.body?.nominalPembayaran);
      const tanggalPembayaran = asTrimmedString(req.body?.tanggalPembayaran);
      const catatanVerifikasi = asTrimmedString(req.body?.catatanVerifikasi);

      if (!idTagihan) throw new HttpError(400, 'Tagihan wajib dipilih.');
      if (!Number.isFinite(nominalPembayaran) || nominalPembayaran <= 0) {
        throw new HttpError(400, 'Nominal pembayaran tunai harus lebih dari Rp0.');
      }
      if (!isIsoDate(tanggalPembayaran)) throw new HttpError(400, 'Tanggal pembayaran wajib diisi.');

      await withDbTransaction((db) => {
        const tagihan = db.tagihan.find((t) => t.idTagihan === idTagihan);
        if (!tagihan) throw new HttpError(404, 'Tagihan tidak ditemukan.');
        if (tagihan.sisaTagihan <= 0 || tagihan.statusTagihan === 'lunas') {
          throw new HttpError(400, 'Tagihan sudah lunas.');
        }
        if (nominalPembayaran > tagihan.sisaTagihan) {
          throw new HttpError(400, 'Nominal pembayaran tunai melebihi sisa tagihan.');
        }

        const hasPending = db.pembayaran.some(
          (p) => p.idTagihan === idTagihan && p.statusVerifikasi === 'menunggu'
        );
        const newTotalDibayar = tagihan.totalDibayar + nominalPembayaran;
        const newSisa = Math.max(0, tagihan.nominal - newTotalDibayar);
        const now = new Date().toISOString();

        db.pembayaran.push({
          idPembayaran: makeId('pby'),
          idTagihan: tagihan.idTagihan,
          idSewa: tagihan.idSewa,
          idPenghuni: tagihan.idPenghuni,
          namaPenghuni: tagihan.namaPenghuni,
          nomorKamar: tagihan.nomorKamar,
          periodeTagihan: tagihan.periodeTagihan,
          tanggalPembayaran,
          nominalPembayaran,
          metodePembayaran: 'tunai',
          buktiPembayaran: null,
          statusVerifikasi: 'diterima',
          tanggalVerifikasi: todayIsoDate(),
          catatanVerifikasi: catatanVerifikasi || 'Pembayaran tunai diterima langsung oleh Owner',
          createdAt: now,
          updatedAt: now,
        });

        tagihan.totalDibayar = newTotalDibayar;
        tagihan.sisaTagihan = newSisa;
        tagihan.statusTagihan = computeStatusTagihan(newSisa, tagihan.tanggalJatuhTempo, hasPending);
        tagihan.updatedAt = now;
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal mencatat pembayaran tunai.');
    }
  });

  // --- TENANT PORTAL ROUTES ---

  app.get('/api/tenant/portal', requireAuth, (req, res) => {
    const db = readDb();
    let targetPenghuniId = req.auth.idPenghuni;

    if (req.auth.role === 'owner') {
      const requestedId = asTrimmedString(req.query.idPenghuni);
      if (!requestedId) {
        res.status(400).json({ error: 'Pilih penghuni terlebih dahulu.' });
        return;
      }
      targetPenghuniId = requestedId;
    }

    if (!targetPenghuniId) {
      res.status(403).json({ error: 'Akun Anda tidak terhubung ke data penghuni.' });
      return;
    }

    res.json({
      kamars: db.kamar.filter((k) => k.activePenghuniId === targetPenghuniId),
      sewas: db.sewa.filter((s) => s.idPenghuni === targetPenghuniId),
      tagihans: db.tagihan.filter((t) => t.idPenghuni === targetPenghuniId),
      pembayarans: db.pembayaran.filter((p) => p.idPenghuni === targetPenghuniId),
      laporans: db.laporan_kerusakan.filter((l) => l.idPenghuni === targetPenghuniId),
    });
  });

  app.put('/api/tenant/profile', requireAuth, async (req, res) => {
    try {
      if (req.auth.role !== 'tenant' || !req.auth.idPenghuni) {
        throw new HttpError(403, 'Hanya penghuni yang dapat mengubah profil pribadinya di sini.');
      }

      const namaPenghuni = asTrimmedString(req.body?.namaPenghuni);
      const noTelepon = asTrimmedString(req.body?.noTelepon);
      const alamat = asTrimmedString(req.body?.alamat);

      if (namaPenghuni.length < 2) throw new HttpError(400, 'Nama lengkap minimal 2 huruf.');
      if (!noTelepon) throw new HttpError(400, 'Nomor telepon wajib diisi.');
      if (!alamat) throw new HttpError(400, 'Alamat asal wajib diisi.');

      await withDbTransaction((db) => {
        const p = db.penghuni.find((item) => item.idPenghuni === req.auth.idPenghuni);
        if (!p) throw new HttpError(404, 'Data penghuni tidak ditemukan.');
        p.namaPenghuni = namaPenghuni;
        p.noTelepon = noTelepon;
        p.alamat = alamat;
        p.updatedAt = new Date().toISOString();
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui profil.');
    }
  });

  app.post('/api/pembayaran/transfer', requireAuth, async (req, res) => {
    try {
      if (req.auth.role !== 'tenant' || !req.auth.idPenghuni) {
        throw new HttpError(403, 'Pengajuan transfer hanya dapat dilakukan oleh penghuni.');
      }

      const idTagihan = asTrimmedString(req.body?.idTagihan);
      const nominalPembayaran = Number(req.body?.nominalPembayaran);
      const buktiPembayaran = asTrimmedString(req.body?.buktiPembayaran);
      const tanggalPembayaran = asTrimmedString(req.body?.tanggalPembayaran);

      if (!idTagihan) throw new HttpError(400, 'Tagihan wajib dipilih.');
      if (!Number.isFinite(nominalPembayaran) || nominalPembayaran <= 0) {
        throw new HttpError(400, 'Nominal pembayaran harus lebih dari Rp0.');
      }
      if (!buktiPembayaran || !buktiPembayaran.startsWith('/api/files/bukti-pembayaran/')) {
        throw new HttpError(400, 'Bukti transfer wajib diunggah.');
      }
      if (!isIsoDate(tanggalPembayaran)) {
        throw new HttpError(400, 'Tanggal pembayaran tidak valid.');
      }

      await withDbTransaction((db) => {
        const tagihan = db.tagihan.find((t) => t.idTagihan === idTagihan);
        if (!tagihan) throw new HttpError(404, 'Tagihan tidak ditemukan.');
        if (tagihan.idPenghuni !== req.auth.idPenghuni) {
          throw new HttpError(403, 'Anda tidak berhak mengajukan pembayaran untuk tagihan ini.');
        }
        if (tagihan.statusTagihan === 'lunas' || tagihan.sisaTagihan <= 0) {
          throw new HttpError(400, 'Tagihan ini sudah lunas.');
        }
        if (nominalPembayaran > tagihan.sisaTagihan) {
          throw new HttpError(400, 'Nominal pembayaran melebihi sisa tagihan.');
        }

        const now = new Date().toISOString();
        db.pembayaran.push({
          idPembayaran: makeId('pby'),
          idTagihan: tagihan.idTagihan,
          idSewa: tagihan.idSewa,
          idPenghuni: tagihan.idPenghuni,
          namaPenghuni: tagihan.namaPenghuni,
          nomorKamar: tagihan.nomorKamar,
          periodeTagihan: tagihan.periodeTagihan,
          tanggalPembayaran,
          nominalPembayaran,
          metodePembayaran: 'transfer',
          buktiPembayaran,
          statusVerifikasi: 'menunggu',
          tanggalVerifikasi: null,
          catatanVerifikasi: null,
          createdAt: now,
          updatedAt: now,
        });

        tagihan.statusTagihan = 'menunggu_verifikasi';
        tagihan.updatedAt = now;
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal mengirim bukti transfer.');
    }
  });

  app.post('/api/laporan', requireAuth, async (req, res) => {
    try {
      if (req.auth.role !== 'tenant' || !req.auth.idPenghuni) {
        throw new HttpError(403, 'Laporan kerusakan dikirim oleh penghuni aktif.');
      }

      const idSewa = asTrimmedString(req.body?.idSewa);
      const judulLaporan = asTrimmedString(req.body?.judulLaporan);
      const deskripsi = asTrimmedString(req.body?.deskripsi);
      const fotoKerusakanRaw = req.body?.fotoKerusakan;
      const fotoKerusakan =
        typeof fotoKerusakanRaw === 'string' && fotoKerusakanRaw.trim() ? fotoKerusakanRaw.trim() : null;
      const tanggalLaporan = asTrimmedString(req.body?.tanggalLaporan) || todayIsoDate();

      if (judulLaporan.length < 3 || deskripsi.length < 5) {
        throw new HttpError(400, 'Judul dan penjelasan kerusakan wajib diisi.');
      }
      if (fotoKerusakan && !fotoKerusakan.startsWith('/api/files/foto-kerusakan/')) {
        throw new HttpError(400, 'Tautan foto kerusakan tidak valid.');
      }

      await withDbTransaction((db) => {
        const sewa = db.sewa.find((s) => s.idSewa === idSewa);
        if (!sewa) throw new HttpError(404, 'Data sewa tidak ditemukan.');
        if (sewa.idPenghuni !== req.auth.idPenghuni) {
          throw new HttpError(403, 'Anda tidak berhak mengirim laporan untuk kontrak sewa ini.');
        }
        if (sewa.statusSewa !== 'aktif') {
          throw new HttpError(400, 'Laporan kerusakan hanya dapat dikirim untuk kontrak sewa aktif.');
        }

        const now = new Date().toISOString();
        db.laporan_kerusakan.push({
          idLaporan: makeId('lpr'),
          idSewa: sewa.idSewa,
          idPenghuni: sewa.idPenghuni,
          namaPenghuni: sewa.namaPenghuni,
          idKamar: sewa.idKamar,
          nomorKamar: sewa.nomorKamar,
          judulLaporan,
          deskripsi,
          fotoKerusakan,
          tanggalLaporan,
          statusPenanganan: 'menunggu',
          catatanPenanganan: null,
          tanggalSelesai: null,
          createdAt: now,
          updatedAt: now,
        });
      });

      res.status(201).json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal mengirim laporan kerusakan.');
    }
  });

  app.patch('/api/laporan/:idLaporan/status', requireAuth, requireOwner, async (req, res) => {
    try {
      const idLaporan = asTrimmedString(req.params.idLaporan);
      const statusPenanganan = asTrimmedString(req.body?.statusPenanganan);
      const catatanPenanganan = asTrimmedString(req.body?.catatanPenanganan);

      if (!['menunggu', 'diproses', 'selesai'].includes(statusPenanganan)) {
        throw new HttpError(400, 'Status penanganan tidak valid.');
      }

      await withDbTransaction((db) => {
        const lap = db.laporan_kerusakan.find((l) => l.idLaporan === idLaporan);
        if (!lap) throw new HttpError(404, 'Laporan kerusakan tidak ditemukan.');
        lap.statusPenanganan = statusPenanganan;
        lap.catatanPenanganan = catatanPenanganan || null;
        lap.tanggalSelesai = statusPenanganan === 'selesai' ? todayIsoDate() : null;
        lap.updatedAt = new Date().toISOString();
      });

      res.json({ ok: true });
    } catch (err) {
      handleRouteError(res, err, 'Gagal memperbarui status laporan.');
    }
  });

  // --- PROTECTED IMAGE UPLOAD & DOWNLOAD ---

  app.post('/api/uploads/:category', requireAuth, (req, res) => {
    const category = String(req.params.category || '');
    const categoryDir = ensureSafeCategoryPath(category);
    if (!categoryDir) {
      res.status(400).json({ error: 'Kategori unggahan tidak valid.' });
      return;
    }

    const { dataUrl } = req.body ?? {};
    if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'Format gambar tidak valid. Gunakan JPG, PNG, atau WEBP.' });
      return;
    }

    const commaIndex = dataUrl.indexOf(',');
    if (commaIndex === -1) {
      res.status(400).json({ error: 'Data gambar tidak lengkap.' });
      return;
    }

    const base64Payload = dataUrl.slice(commaIndex + 1);
    const buffer = Buffer.from(base64Payload, 'base64');

    if (buffer.length === 0 || buffer.length > MAX_UPLOAD_BYTES) {
      res.status(400).json({ error: 'Ukuran gambar maksimal 5 MB.' });
      return;
    }

    const detected = detectImageType(buffer);
    if (!detected) {
      res.status(400).json({ error: 'Isi file bukan gambar JPG, PNG, atau WEBP yang sah.' });
      return;
    }

    const fileId = `${Date.now()}_${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
    const filename = `${fileId}.${detected.ext}`;
    const filePath = path.resolve(categoryDir, filename);
    const metaPath = path.resolve(categoryDir, `${filename}.meta.json`);

    if (!filePath.startsWith(categoryDir + path.sep) || !metaPath.startsWith(categoryDir + path.sep)) {
      res.status(400).json({ error: 'Nama file tidak valid.' });
      return;
    }

    fs.writeFileSync(filePath, buffer);
    fs.writeFileSync(
      metaPath,
      JSON.stringify({
        ownerIdAkun: req.auth?.idAkun,
        mime: detected.mime,
        uploadedAt: new Date().toISOString(),
      })
    );

    res.status(201).json({
      url: `/api/files/${category}/${filename}`,
      mime: detected.mime,
    });
  });

  app.get('/api/files/:category/:filename', requireAuth, (req, res) => {
    const category = String(req.params.category || '');
    const filename = String(req.params.filename || '');

    if (!ALLOWED_CATEGORIES.has(category)) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }

    if (!/^[a-zA-Z0-9_]+\.(jpg|png|webp)$/.test(filename)) {
      res.status(400).json({ error: 'Nama berkas tidak valid.' });
      return;
    }

    const categoryDir = ensureSafeCategoryPath(category);
    if (!categoryDir) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }

    const filePath = path.resolve(categoryDir, filename);
    const metaPath = path.resolve(categoryDir, `${filename}.meta.json`);

    if (!filePath.startsWith(categoryDir + path.sep) || !metaPath.startsWith(categoryDir + path.sep)) {
      res.status(403).json({ error: 'Akses ditolak.' });
      return;
    }

    if (!fs.existsSync(filePath) || !fs.existsSync(metaPath)) {
      res.status(404).json({ error: 'Berkas tidak ditemukan.' });
      return;
    }

    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const isUploader = Boolean(meta.ownerIdAkun && req.auth?.idAkun === meta.ownerIdAkun);
      const isOwner = req.auth?.role === 'owner';

      if (!isOwner && !isUploader) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengakses berkas ini.' });
        return;
      }

      res.setHeader('Content-Type', meta.mime || 'image/jpeg');
      res.setHeader('Cache-Control', 'private, max-age=300');
      res.sendFile(filePath);
    } catch {
      res.status(500).json({ error: 'Gagal memuat berkas.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server KOSTLY berjalan pada http://0.0.0.0:${PORT}`);
  });
}

startServer();
