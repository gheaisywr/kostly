import fs from 'fs';
import path from 'path';
import zlib from 'zlib';
import { computeStatusTagihan, makeId, todayIsoDate } from './jsonDb.js';

const UPLOADS_ROOT = path.resolve(process.cwd(), 'uploads');

// --- MINIMAL PURE-NODE PNG GENERATOR FOR SAMPLE RECEIPTS & DAMAGE PHOTOS ---

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([len, combined, crcBuf]);
}

function createSamplePngBuffer(variant, accent) {
  const width = 420;
  const height = 280;
  const raw = Buffer.alloc((width * 3 + 1) * height);

  for (let y = 0; y < height; y++) {
    const rowStart = y * (width * 3 + 1);
    raw[rowStart] = 0; // Filter type 0

    for (let x = 0; x < width; x++) {
      const idx = rowStart + 1 + x * 3;
      let r = 241;
      let g = 245;
      let b = 252;

      if (variant === 'receipt') {
        const inCard = x >= 44 && x < width - 44 && y >= 24 && y < height - 24;
        if (inCard) {
          r = 255;
          g = 255;
          b = 255;
          const isBorder = x === 44 || x === width - 45 || y === 24 || y === height - 25;
          if (isBorder) {
            r = 203;
            g = 213;
            b = 225;
          } else if (y < 76) {
            r = accent[0];
            g = accent[1];
            b = accent[2];
          } else if (
            (y >= 98 && y <= 108 && x >= 72 && x <= 260) ||
            (y >= 122 && y <= 130 && x >= 72 && x <= 200) ||
            (y >= 156 && y <= 166 && x >= 72 && x <= 320) ||
            (y >= 180 && y <= 188 && x >= 72 && x <= 230) ||
            (y >= 210 && y <= 228 && x >= 72 && x <= 190)
          ) {
            r = 71;
            g = 85;
            b = 105;
          } else if (y >= 208 && y <= 230 && x >= 270 && x <= 346) {
            r = 16;
            g = 185;
            b = 129;
          }
        }
      } else {
        const inFrame = x >= 20 && x < width - 20 && y >= 20 && y < height - 20;
        if (inFrame) {
          const tileX = x % 40 === 0;
          const tileY = y % 40 === 0;
          r = tileX || tileY ? 203 : 232;
          g = tileX || tileY ? 213 : 238;
          b = tileX || tileY ? 225 : 246;

          const dx = x - 210;
          const dy = y - 140;
          const distSq = dx * dx + dy * dy;
          if (distSq < 46 * 46) {
            r = accent[0];
            g = accent[1];
            b = accent[2];
          } else if (distSq < 56 * 56) {
            r = 255;
            g = 255;
            b = 255;
          }
        }
      }

      raw[idx] = r;
      raw[idx + 1] = g;
      raw[idx + 2] = b;
    }
  }

  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const compressed = zlib.deflateSync(raw);
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  return Buffer.concat([
    signature,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function ensureSampleImageFile(category, filename, ownerIdAkun, variant, accent) {
  const dir = path.resolve(UPLOADS_ROOT, category);
  if (!dir.startsWith(UPLOADS_ROOT + path.sep)) {
    throw new Error('Path unggahan tidak valid');
  }
  fs.mkdirSync(dir, { recursive: true });

  const filePath = path.resolve(dir, filename);
  const metaPath = path.resolve(dir, `${filename}.meta.json`);

  if (!fs.existsSync(filePath)) {
    fs.writeFileSync(filePath, createSamplePngBuffer(variant, accent));
  }
  fs.writeFileSync(
    metaPath,
    JSON.stringify({
      ownerIdAkun,
      mime: 'image/png',
      uploadedAt: new Date().toISOString(),
    })
  );

  return `/api/files/${category}/${filename}`;
}

function offsetIsoDate(daysOffset) {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function monthPeriode(monthOffset) {
  const d = new Date();
  d.setDate(1);
  d.setMonth(d.getMonth() + monthOffset);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

/**
 * Populates realistic dummy data across all tables while preserving any
 * already-registered owner or tenant accounts.
 */
export function seedDummyKosData(db) {
  const alreadyHasOperationalData =
    db.kamar.length > 0 ||
    db.sewa.length > 0 ||
    db.tagihan.length > 0 ||
    db.pembayaran.length > 0 ||
    db.laporan_kerusakan.length > 0;

  if (alreadyHasOperationalData) {
    return false;
  }

  const now = new Date().toISOString();
  const today = todayIsoDate();
  const prevPeriode = monthPeriode(-1);
  const currPeriode = monthPeriode(0);
  const nextYearDate = offsetIsoDate(300);
  const expiry = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();

  const existingActiveTenant = db.penghuni.find((p) => p.statusPenghuni === 'aktif') || null;

  const kmA101 = 'kmr_demo_a101';
  const kmA102 = 'kmr_demo_a102';
  const kmA103 = 'kmr_demo_a103';
  const kmB201 = 'kmr_demo_b201';
  const kmB202 = 'kmr_demo_b202';
  const kmB203 = 'kmr_demo_b203';
  const kmA104 = 'kmr_demo_a104';

  const phBudi = 'phn_demo_budi';
  const akBudi = 'akn_demo_budi';
  const phSiti = 'phn_demo_siti';
  const akSiti = 'akn_demo_siti';
  const phAndi = 'phn_demo_andi';
  const akAndi = 'akn_demo_andi';
  const phRina = 'phn_demo_rina';
  const akRina = 'akn_demo_rina';
  const phHendra = 'phn_demo_hendra';
  const akHendra = 'akn_demo_hendra';

  const dummyTenants = [
    {
      idPenghuni: phBudi,
      idAkun: akBudi,
      namaPenghuni: 'Budi Pratama',
      noTelepon: '081345678901',
      alamat: 'Jl. Antasari No. 45, Samarinda',
      statusPenghuni: 'aktif',
      username: 'budi_a101',
      statusAkun: 'belum_aktif',
      kodeAktivasi: 'KOS-DEMO01',
    },
    {
      idPenghuni: phSiti,
      idAkun: akSiti,
      namaPenghuni: 'Siti Aminah',
      noTelepon: '085267890123',
      alamat: 'Jl. Ahmad Yani No. 18, Balikpapan',
      statusPenghuni: 'aktif',
      username: 'siti_a102',
      statusAkun: 'belum_aktif',
      kodeAktivasi: 'KOS-DEMO02',
    },
    {
      idPenghuni: phAndi,
      idAkun: akAndi,
      namaPenghuni: 'Andi Wijaya',
      noTelepon: '082198765432',
      alamat: 'Jl. Sudirman No. 88, Banjarmasin',
      statusPenghuni: 'aktif',
      username: 'andi_b201',
      statusAkun: 'belum_aktif',
      kodeAktivasi: 'KOS-DEMO03',
    },
    {
      idPenghuni: phRina,
      idAkun: akRina,
      namaPenghuni: 'Rina Kusuma',
      noTelepon: '087811223344',
      alamat: 'Jl. Diponegoro No. 12, Malang',
      statusPenghuni: 'calon',
      username: 'rina_calon',
      statusAkun: 'belum_aktif',
      kodeAktivasi: 'KOS-DEMO04',
    },
    {
      idPenghuni: phHendra,
      idAkun: akHendra,
      namaPenghuni: 'Hendra Saputra',
      noTelepon: '081944556677',
      alamat: 'Jl. Veteran No. 7, Surabaya',
      statusPenghuni: 'keluar',
      username: 'hendra_lama',
      statusAkun: 'nonaktif',
      kodeAktivasi: null,
    },
  ];

  for (const t of dummyTenants) {
    if (!db.penghuni.some((p) => p.idPenghuni === t.idPenghuni)) {
      db.penghuni.push({
        idPenghuni: t.idPenghuni,
        idAkun: t.idAkun,
        namaPenghuni: t.namaPenghuni,
        noTelepon: t.noTelepon,
        alamat: t.alamat,
        statusPenghuni: t.statusPenghuni,
        createdAt: now,
        updatedAt: now,
      });
    }
    const usernameExists = db.akun.some(
      (a) => a.username.toLowerCase() === t.username.toLowerCase() || a.idAkun === t.idAkun
    );
    if (!usernameExists) {
      db.akun.push({
        idAkun: t.idAkun,
        username: t.username,
        passwordHash: null,
        role: 'tenant',
        statusAkun: t.statusAkun,
        kodeAktivasi: t.kodeAktivasi,
        aktivasiKadaluarsa: t.kodeAktivasi ? expiry : null,
        tanggalAktivasi: null,
        idPenghuni: t.idPenghuni,
        email: null,
        createdAt: now,
        updatedAt: now,
      });
    }
    if (t.kodeAktivasi && !db.aktivasi_codes.some((c) => c.kode === t.kodeAktivasi)) {
      db.aktivasi_codes.push({
        kode: t.kodeAktivasi,
        idAkun: t.idAkun,
        idPenghuni: t.idPenghuni,
        namaPenghuni: t.namaPenghuni,
        status: 'belum_aktif',
        aktivasiKadaluarsa: expiry,
        claimedByIdAkun: null,
        createdAt: now,
        updatedAt: now,
      });
    }
  }

  const buktiSitiUrl = ensureSampleImageFile(
    'bukti-pembayaran',
    'demo_bukti_siti_01.png',
    akSiti,
    'receipt',
    [39, 72, 143]
  );
  const buktiAndiUrl = ensureSampleImageFile(
    'bukti-pembayaran',
    'demo_bukti_andi_02.png',
    akAndi,
    'receipt',
    [5, 150, 105]
  );
  const buktiBudiTolakUrl = ensureSampleImageFile(
    'bukti-pembayaran',
    'demo_bukti_budi_tolak_03.png',
    akBudi,
    'receipt',
    [217, 119, 6]
  );
  const fotoRusakKranUrl = ensureSampleImageFile(
    'foto-kerusakan',
    'demo_rusak_kran_01.png',
    akBudi,
    'damage',
    [225, 107, 121]
  );
  const fotoRusakAcUrl = ensureSampleImageFile(
    'foto-kerusakan',
    'demo_rusak_ac_02.png',
    akSiti,
    'damage',
    [59, 130, 246]
  );

  const swBudi = 'swa_demo_a101';
  const swSiti = 'swa_demo_a102';
  const swAndi = 'swa_demo_b201';
  const swHendra = 'swa_demo_a103_lama';
  const swExisting = existingActiveTenant ? makeId('swa') : null;

  db.kamar.push(
    {
      idKamar: kmA101,
      nomorKamar: 'A-101',
      hargaSewa: 1500000,
      fasilitas: 'AC, Kasur Queen, Lemari, Meja Belajar, Kamar Mandi Dalam, Wi-Fi',
      deskripsi: 'Kamar lantai 1 menghadap taman dalam dengan sirkulasi udara sejuk.',
      statusKamar: 'terisi',
      activeSewaId: swBudi,
      activePenghuniId: phBudi,
      createdAt: now,
      updatedAt: now,
    },
    {
      idKamar: kmA102,
      nomorKamar: 'A-102',
      hargaSewa: 1450000,
      fasilitas: 'AC, Kasur Springbed, Lemari Pakaian, Kamar Mandi Dalam, Wi-Fi',
      deskripsi: 'Kamar terang di lantai 1 dekat akses dapur bersama.',
      statusKamar: 'terisi',
      activeSewaId: swSiti,
      activePenghuniId: phSiti,
      createdAt: now,
      updatedAt: now,
    },
    {
      idKamar: kmA103,
      nomorKamar: 'A-103',
      hargaSewa: 1350000,
      fasilitas: 'Kipas Angin Besar, Kasur Single, Lemari, Meja, Kamar Mandi Dalam, Wi-Fi',
      deskripsi: 'Kamar bersih siap huni, dekat area parkir motor berkanopi.',
      statusKamar: 'kosong',
      activeSewaId: null,
      activePenghuniId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      idKamar: kmB201,
      nomorKamar: 'B-201',
      hargaSewa: 1750000,
      fasilitas: 'AC, Balkon Pribadi, Smart TV, Water Heater, Meja Kerja, Wi-Fi',
      deskripsi: 'Unit lantai 2 tipe eksekutif dengan pencahayaan matahari pagi.',
      statusKamar: 'terisi',
      activeSewaId: swAndi,
      activePenghuniId: phAndi,
      createdAt: now,
      updatedAt: now,
    },
    {
      idKamar: kmB202,
      nomorKamar: 'B-202',
      hargaSewa: 1600000,
      fasilitas: 'AC, Kasur Queen, Lemari 2 Pintu, Balkon, Kamar Mandi Dalam, Wi-Fi',
      deskripsi: 'Kamar lantai 2 kosong dan sudah dibersihkan, siap disewa.',
      statusKamar: 'kosong',
      activeSewaId: null,
      activePenghuniId: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      idKamar: kmB203,
      nomorKamar: 'B-203',
      hargaSewa: 1650000,
      fasilitas: 'AC, Water Heater, Meja Kerja, Balkon Pribadi, Wi-Fi',
      deskripsi: 'Sedang perbaikan ringan cat dinding dan servis AC berkala.',
      statusKamar: 'perbaikan',
      activeSewaId: null,
      activePenghuniId: null,
      createdAt: now,
      updatedAt: now,
    }
  );

  db.sewa.push(
    {
      idSewa: swBudi,
      idPenghuni: phBudi,
      namaPenghuni: 'Budi Pratama',
      idKamar: kmA101,
      nomorKamar: 'A-101',
      hargaSewa: 1500000,
      tanggalMulai: offsetIsoDate(-65),
      tanggalAkhir: nextYearDate,
      tanggalJatuhTempo: 10,
      statusSewa: 'aktif',
      createdAt: now,
      updatedAt: now,
    },
    {
      idSewa: swSiti,
      idPenghuni: phSiti,
      namaPenghuni: 'Siti Aminah',
      idKamar: kmA102,
      nomorKamar: 'A-102',
      hargaSewa: 1450000,
      tanggalMulai: offsetIsoDate(-45),
      tanggalAkhir: nextYearDate,
      tanggalJatuhTempo: 15,
      statusSewa: 'aktif',
      createdAt: now,
      updatedAt: now,
    },
    {
      idSewa: swAndi,
      idPenghuni: phAndi,
      namaPenghuni: 'Andi Wijaya',
      idKamar: kmB201,
      nomorKamar: 'B-201',
      hargaSewa: 1750000,
      tanggalMulai: offsetIsoDate(-90),
      tanggalAkhir: nextYearDate,
      tanggalJatuhTempo: 5,
      statusSewa: 'aktif',
      createdAt: now,
      updatedAt: now,
    },
    {
      idSewa: swHendra,
      idPenghuni: phHendra,
      namaPenghuni: 'Hendra Saputra',
      idKamar: kmA103,
      nomorKamar: 'A-103',
      hargaSewa: 1350000,
      tanggalMulai: offsetIsoDate(-210),
      tanggalAkhir: offsetIsoDate(-30),
      tanggalJatuhTempo: 10,
      statusSewa: 'selesai',
      createdAt: now,
      updatedAt: now,
    }
  );

  const tgBudiPrev = 'tgh_demo_budi_prev';
  const tgBudiCurr = 'tgh_demo_budi_curr';
  const tgSitiCurr = 'tgh_demo_siti_curr';
  const tgAndiPrev = 'tgh_demo_andi_prev';
  const tgAndiCurr = 'tgh_demo_andi_curr';

  const dueSoonDate = offsetIsoDate(12);
  const overdueDate = offsetIsoDate(-3);
  const pastDueDate = offsetIsoDate(-35);

  db.tagihan.push(
    {
      idTagihan: tgBudiPrev,
      idSewa: swBudi,
      idPenghuni: phBudi,
      namaPenghuni: 'Budi Pratama',
      idKamar: kmA101,
      nomorKamar: 'A-101',
      periodeTagihan: prevPeriode,
      tanggalTagihan: offsetIsoDate(-40),
      tanggalJatuhTempo: pastDueDate,
      nominal: 1500000,
      totalDibayar: 1500000,
      sisaTagihan: 0,
      statusTagihan: 'lunas',
      createdAt: now,
      updatedAt: now,
    },
    {
      idTagihan: tgBudiCurr,
      idSewa: swBudi,
      idPenghuni: phBudi,
      namaPenghuni: 'Budi Pratama',
      idKamar: kmA101,
      nomorKamar: 'A-101',
      periodeTagihan: currPeriode,
      tanggalTagihan: offsetIsoDate(-7),
      tanggalJatuhTempo: dueSoonDate,
      nominal: 1500000,
      totalDibayar: 500000,
      sisaTagihan: 1000000,
      statusTagihan: computeStatusTagihan(1000000, dueSoonDate, false),
      createdAt: now,
      updatedAt: now,
    },
    {
      idTagihan: tgSitiCurr,
      idSewa: swSiti,
      idPenghuni: phSiti,
      namaPenghuni: 'Siti Aminah',
      idKamar: kmA102,
      nomorKamar: 'A-102',
      periodeTagihan: currPeriode,
      tanggalTagihan: offsetIsoDate(-5),
      tanggalJatuhTempo: dueSoonDate,
      nominal: 1450000,
      totalDibayar: 0,
      sisaTagihan: 1450000,
      statusTagihan: 'menunggu_verifikasi',
      createdAt: now,
      updatedAt: now,
    },
    {
      idTagihan: tgAndiPrev,
      idSewa: swAndi,
      idPenghuni: phAndi,
      namaPenghuni: 'Andi Wijaya',
      idKamar: kmB201,
      nomorKamar: 'B-201',
      periodeTagihan: prevPeriode,
      tanggalTagihan: offsetIsoDate(-42),
      tanggalJatuhTempo: pastDueDate,
      nominal: 1750000,
      totalDibayar: 1750000,
      sisaTagihan: 0,
      statusTagihan: 'lunas',
      createdAt: now,
      updatedAt: now,
    },
    {
      idTagihan: tgAndiCurr,
      idSewa: swAndi,
      idPenghuni: phAndi,
      namaPenghuni: 'Andi Wijaya',
      idKamar: kmB201,
      nomorKamar: 'B-201',
      periodeTagihan: currPeriode,
      tanggalTagihan: offsetIsoDate(-14),
      tanggalJatuhTempo: overdueDate,
      nominal: 1750000,
      totalDibayar: 0,
      sisaTagihan: 1750000,
      statusTagihan: 'terlambat',
      createdAt: now,
      updatedAt: now,
    }
  );

  db.pembayaran.push(
    {
      idPembayaran: 'pby_demo_budi_tunai_prev',
      idTagihan: tgBudiPrev,
      idSewa: swBudi,
      idPenghuni: phBudi,
      namaPenghuni: 'Budi Pratama',
      nomorKamar: 'A-101',
      periodeTagihan: prevPeriode,
      tanggalPembayaran: offsetIsoDate(-36),
      nominalPembayaran: 1500000,
      metodePembayaran: 'tunai',
      buktiPembayaran: null,
      statusVerifikasi: 'diterima',
      tanggalVerifikasi: offsetIsoDate(-36),
      catatanVerifikasi: 'Pembayaran tunai bulan lalu lunas diterima langsung',
      createdAt: now,
      updatedAt: now,
    },
    {
      idPembayaran: 'pby_demo_budi_dp_curr',
      idTagihan: tgBudiCurr,
      idSewa: swBudi,
      idPenghuni: phBudi,
      namaPenghuni: 'Budi Pratama',
      nomorKamar: 'A-101',
      periodeTagihan: currPeriode,
      tanggalPembayaran: offsetIsoDate(-4),
      nominalPembayaran: 500000,
      metodePembayaran: 'tunai',
      buktiPembayaran: null,
      statusVerifikasi: 'diterima',
      tanggalVerifikasi: offsetIsoDate(-4),
      catatanVerifikasi: 'Cicilan pertama sewa bulan berjalan diterima tunai',
      createdAt: now,
      updatedAt: now,
    },
    {
      idPembayaran: 'pby_demo_budi_ditolak',
      idTagihan: tgBudiCurr,
      idSewa: swBudi,
      idPenghuni: phBudi,
      namaPenghuni: 'Budi Pratama',
      nomorKamar: 'A-101',
      periodeTagihan: currPeriode,
      tanggalPembayaran: offsetIsoDate(-2),
      nominalPembayaran: 1000000,
      metodePembayaran: 'transfer',
      buktiPembayaran: buktiBudiTolakUrl,
      statusVerifikasi: 'ditolak',
      tanggalVerifikasi: offsetIsoDate(-1),
      catatanVerifikasi:
        'Foto bukti transfer terpotong di bagian tanggal & nominal, mohon unggah ulang yang jelas.',
      createdAt: now,
      updatedAt: now,
    },
    {
      idPembayaran: 'pby_demo_andi_prev',
      idTagihan: tgAndiPrev,
      idSewa: swAndi,
      idPenghuni: phAndi,
      namaPenghuni: 'Andi Wijaya',
      nomorKamar: 'B-201',
      periodeTagihan: prevPeriode,
      tanggalPembayaran: offsetIsoDate(-38),
      nominalPembayaran: 1750000,
      metodePembayaran: 'transfer',
      buktiPembayaran: buktiAndiUrl,
      statusVerifikasi: 'diterima',
      tanggalVerifikasi: offsetIsoDate(-37),
      catatanVerifikasi: 'Mutasi rekening BCA sudah cocok dan diterima',
      createdAt: now,
      updatedAt: now,
    },
    {
      idPembayaran: 'pby_demo_siti_menunggu',
      idTagihan: tgSitiCurr,
      idSewa: swSiti,
      idPenghuni: phSiti,
      namaPenghuni: 'Siti Aminah',
      nomorKamar: 'A-102',
      periodeTagihan: currPeriode,
      tanggalPembayaran: today,
      nominalPembayaran: 1450000,
      metodePembayaran: 'transfer',
      buktiPembayaran: buktiSitiUrl,
      statusVerifikasi: 'menunggu',
      tanggalVerifikasi: null,
      catatanVerifikasi: null,
      createdAt: now,
      updatedAt: now,
    }
  );

  db.laporan_kerusakan.push(
    {
      idLaporan: 'lpr_demo_kran_a101',
      idSewa: swBudi,
      idPenghuni: phBudi,
      namaPenghuni: 'Budi Pratama',
      idKamar: kmA101,
      nomorKamar: 'A-101',
      judulLaporan: 'Kran wastafel menetes pelan',
      deskripsi:
        'Kran air di kamar mandi menetes terus walaupun sudah diputar rapat sejak kemarin sore.',
      fotoKerusakan: fotoRusakKranUrl,
      tanggalLaporan: offsetIsoDate(-1),
      statusPenanganan: 'menunggu',
      catatanPenanganan: null,
      tanggalSelesai: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      idLaporan: 'lpr_demo_ac_a102',
      idSewa: swSiti,
      idPenghuni: phSiti,
      namaPenghuni: 'Siti Aminah',
      idKamar: kmA102,
      nomorKamar: 'A-102',
      judulLaporan: 'AC kurang dingin & perlu cuci',
      deskripsi: 'Angin AC keluar pelan dan suhu kamar terasa kurang dingin saat siang hari.',
      fotoKerusakan: fotoRusakAcUrl,
      tanggalLaporan: offsetIsoDate(-3),
      statusPenanganan: 'diproses',
      catatanPenanganan: 'Tukang servis AC dijadwalkan datang besok pukul 10.00 WIB.',
      tanggalSelesai: null,
      createdAt: now,
      updatedAt: now,
    },
    {
      idLaporan: 'lpr_demo_lampu_b201',
      idSewa: swAndi,
      idPenghuni: phAndi,
      namaPenghuni: 'Andi Wijaya',
      idKamar: kmB201,
      nomorKamar: 'B-201',
      judulLaporan: 'Lampu teras balkon berkedip',
      deskripsi: 'Lampu LED di luar pintu balkon sering mati nyala sendiri pada malam hari.',
      fotoKerusakan: null,
      tanggalLaporan: offsetIsoDate(-12),
      statusPenanganan: 'selesai',
      catatanPenanganan: 'Bohlam LED baru 12W sudah diganti dan dicek menyala normal.',
      tanggalSelesai: offsetIsoDate(-10),
      createdAt: now,
      updatedAt: now,
    }
  );

  if (existingActiveTenant && swExisting) {
    const buktiExistingUrl = ensureSampleImageFile(
      'bukti-pembayaran',
      'demo_bukti_tenant_aktif.png',
      existingActiveTenant.idAkun,
      'receipt',
      [39, 72, 143]
    );
    const fotoExistingRusakUrl = ensureSampleImageFile(
      'foto-kerusakan',
      'demo_rusak_tenant_aktif.png',
      existingActiveTenant.idAkun,
      'damage',
      [234, 88, 12]
    );

    const tgExPrev = makeId('tgh');
    const tgExCurr = makeId('tgh');

    db.kamar.push({
      idKamar: kmA104,
      nomorKamar: 'A-104',
      hargaSewa: 1550000,
      fasilitas: 'AC, Kasur Queen, Lemari, Meja Kerja, Kamar Mandi Dalam, Wi-Fi',
      deskripsi: 'Kamar nyaman di lantai 1 area tenang dengan pencahayaan alami.',
      statusKamar: 'terisi',
      activeSewaId: swExisting,
      activePenghuniId: existingActiveTenant.idPenghuni,
      createdAt: now,
      updatedAt: now,
    });

    db.sewa.push({
      idSewa: swExisting,
      idPenghuni: existingActiveTenant.idPenghuni,
      namaPenghuni: existingActiveTenant.namaPenghuni,
      idKamar: kmA104,
      nomorKamar: 'A-104',
      hargaSewa: 1550000,
      tanggalMulai: offsetIsoDate(-35),
      tanggalAkhir: nextYearDate,
      tanggalJatuhTempo: 12,
      statusSewa: 'aktif',
      createdAt: now,
      updatedAt: now,
    });

    db.tagihan.push(
      {
        idTagihan: tgExPrev,
        idSewa: swExisting,
        idPenghuni: existingActiveTenant.idPenghuni,
        namaPenghuni: existingActiveTenant.namaPenghuni,
        idKamar: kmA104,
        nomorKamar: 'A-104',
        periodeTagihan: prevPeriode,
        tanggalTagihan: offsetIsoDate(-35),
        tanggalJatuhTempo: pastDueDate,
        nominal: 1550000,
        totalDibayar: 1550000,
        sisaTagihan: 0,
        statusTagihan: 'lunas',
        createdAt: now,
        updatedAt: now,
      },
      {
        idTagihan: tgExCurr,
        idSewa: swExisting,
        idPenghuni: existingActiveTenant.idPenghuni,
        namaPenghuni: existingActiveTenant.namaPenghuni,
        idKamar: kmA104,
        nomorKamar: 'A-104',
        periodeTagihan: currPeriode,
        tanggalTagihan: offsetIsoDate(-3),
        tanggalJatuhTempo: dueSoonDate,
        nominal: 1550000,
        totalDibayar: 0,
        sisaTagihan: 1550000,
        statusTagihan: 'belum_dibayar',
        createdAt: now,
        updatedAt: now,
      }
    );

    db.pembayaran.push({
      idPembayaran: makeId('pby'),
      idTagihan: tgExPrev,
      idSewa: swExisting,
      idPenghuni: existingActiveTenant.idPenghuni,
      namaPenghuni: existingActiveTenant.namaPenghuni,
      nomorKamar: 'A-104',
      periodeTagihan: prevPeriode,
      tanggalPembayaran: offsetIsoDate(-32),
      nominalPembayaran: 1550000,
      metodePembayaran: 'transfer',
      buktiPembayaran: buktiExistingUrl,
      statusVerifikasi: 'diterima',
      tanggalVerifikasi: offsetIsoDate(-31),
      catatanVerifikasi: 'Transfer bulan pertama sudah diterima lunas',
      createdAt: now,
      updatedAt: now,
    });

    db.laporan_kerusakan.push({
      idLaporan: makeId('lpr'),
      idSewa: swExisting,
      idPenghuni: existingActiveTenant.idPenghuni,
      namaPenghuni: existingActiveTenant.namaPenghuni,
      idKamar: kmA104,
      nomorKamar: 'A-104',
      judulLaporan: 'Engsel pintu lemari agak longgar',
      deskripsi: 'Sekrup engsel atas pintu lemari baju agak kendur sehingga kurang rapat.',
      fotoKerusakan: fotoExistingRusakUrl,
      tanggalLaporan: offsetIsoDate(-2),
      statusPenanganan: 'diproses',
      catatanPenanganan: 'Tukang kayu akan mengencangkan engsel sore ini.',
      tanggalSelesai: null,
      createdAt: now,
      updatedAt: now,
    });
  }

  return true;
}
