import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

const DATA_DIR = path.resolve(process.cwd(), 'data');
export const DB_FILE_PATH = path.resolve(DATA_DIR, 'kos_database.json');

function createEmptyDb() {
  return {
    meta: {
      schemaDialect: 'Oracle-Relational-JSON',
      version: 1,
      updatedAt: new Date().toISOString(),
    },
    owner: [],
    akun: [],
    penghuni: [],
    aktivasi_codes: [],
    kamar: [],
    sewa: [],
    tagihan: [],
    pembayaran: [],
    laporan_kerusakan: [],
  };
}

function ensureDbFileExists() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  if (!fs.existsSync(DB_FILE_PATH)) {
    const initial = createEmptyDb();
    fs.writeFileSync(DB_FILE_PATH, JSON.stringify(initial, null, 2), 'utf8');
  }
}

export function readDb() {
  ensureDbFileExists();
  const raw = fs.readFileSync(DB_FILE_PATH, 'utf8');
  const parsed = JSON.parse(raw);
  const empty = createEmptyDb();
  return {
    meta: parsed.meta ?? empty.meta,
    owner: Array.isArray(parsed.owner) ? parsed.owner : [],
    akun: Array.isArray(parsed.akun) ? parsed.akun : [],
    penghuni: Array.isArray(parsed.penghuni) ? parsed.penghuni : [],
    aktivasi_codes: Array.isArray(parsed.aktivasi_codes) ? parsed.aktivasi_codes : [],
    kamar: Array.isArray(parsed.kamar) ? parsed.kamar : [],
    sewa: Array.isArray(parsed.sewa) ? parsed.sewa : [],
    tagihan: Array.isArray(parsed.tagihan) ? parsed.tagihan : [],
    pembayaran: Array.isArray(parsed.pembayaran) ? parsed.pembayaran : [],
    laporan_kerusakan: Array.isArray(parsed.laporan_kerusakan) ? parsed.laporan_kerusakan : [],
  };
}

function writeDbAtomic(db) {
  ensureDbFileExists();
  db.meta = {
    schemaDialect: 'Oracle-Relational-JSON',
    version: 1,
    updatedAt: new Date().toISOString(),
  };
  const tmpPath = path.resolve(
    DATA_DIR,
    `kos_database.${process.pid}.${Date.now()}.${crypto.randomBytes(4).toString('hex')}.tmp`
  );
  fs.writeFileSync(tmpPath, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_FILE_PATH);
}

let dbQueue = Promise.resolve();

export function withDbTransaction(fn) {
  const next = dbQueue.then(async () => {
    const snapshot = readDb();
    const result = await fn(snapshot);
    writeDbAtomic(snapshot);
    return result;
  });
  dbQueue = next.catch(() => {});
  return next;
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3 || parts[0] !== 'scrypt') return false;
  const [, salt, hexDigest] = parts;
  if (!salt || !hexDigest) return false;
  try {
    const expected = Buffer.from(hexDigest, 'hex');
    const actual = crypto.scryptSync(password, salt, 64);
    if (expected.length !== actual.length) return false;
    return crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export function sanitizeAkun(akun) {
  return {
    ...akun,
    passwordHash: null,
  };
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

export function todayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function computeStatusTagihan(sisaTagihan, tanggalJatuhTempo, hasPendingTransfer) {
  if (sisaTagihan <= 0) return 'lunas';
  if (hasPendingTransfer) return 'menunggu_verifikasi';
  if (tanggalJatuhTempo < todayIsoDate()) return 'terlambat';
  return 'belum_dibayar';
}

export function makeId(prefix) {
  return `${prefix}_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
}

export function makeActivationCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let part = '';
  for (let i = 0; i < 6; i++) {
    part += chars[crypto.randomInt(0, chars.length)];
  }
  return `KOS-${part}`;
}
