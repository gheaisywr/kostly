# Sistem Informasi Manajemen Kos — Rencana Implementasi

Aplikasi web full-stack berbahasa Indonesia untuk mendigitalisasi seluruh operasional rumah kos dalam satu sumber data terpusat antara **Owner** (pemilik/pengelola kos) dan **Tenant** (penghuni kos). Seluruh data kamar, penghuni, akun aktivasi, penyewaan, tagihan, pembayaran penuh maupun sebagian, laporan kerusakan, dan laporan operasional tersimpan terpisah dalam delapan entitas relasional di Cloud SQL PostgreSQL.

---

## Ringkasan Keputusan & Persetujuan Pengguna

> [!IMPORTANT]
> Rencana ini mengunci empat keputusan utama dari tahap klarifikasi serta menjelaskan langkah provisi database yang akan dijalankan segera setelah Anda menyetujui rencana ini.

- **Bentuk Aplikasi (Terkonfirmasi)**: Web lengkap Owner dan Tenant (React + Express) yang berjalan langsung di pratinjau browser dengan pembatasan hak akses berbasis peran (*role-based access control*).
- **Database Relasional (Terkonfirmasi)**: Cloud SQL PostgreSQL untuk menyimpan delapan entitas utama (`akun`, `owner`, `penghuni`, `kamar`, `sewa`, `tagihan`, `pembayaran`, `laporan_kerusakan`) menggunakan Drizzle ORM. *(Catatan teknis: Cloud SQL pada lingkungan ini menyediakan PostgreSQL sehingga seluruh tabel, constraint, dan transaksi akan memakai dialek PostgreSQL sebagai pengganti MySQL dengan struktur relasi yang tetap identik).*
- **Gaya Visual & Bahasa (Terkonfirmasi)**: Modern minimalis terang dalam Bahasa Indonesia.
- **Cakupan Modul (Terkonfirmasi)**: Seluruh modul utama lengkap dan saling terhubung dari hulu ke hilir.
- **Langkah Provisi Setelah Persetujuan**: Setelah Anda menyetujui rencana ini, sistem akan menjalankan pemeriksaan kelayakan dan menampilkan dialog persetujuan aktivasi **Cloud SQL** terlebih dahulu sebelum membuat skema database dan mengaktifkan autentikasi Google/Firebase serta sistem akun aktivasi Tenant.

---

## 1. Gambaran Umum & Konsep Inti

- **Apa yang Dibangun**: Platform manajemen operasional kos terpadu dengan pemisahan antarmuka dan rute yang tegas antara panel administrasi **Owner** dan portal penghuni **Tenant**.
- **Target Pengguna & Konteks**:
  - **Owner (Administrator)**: Mengelola inventaris kamar, mendaftarkan penghuni baru beserta pembuatan kode aktivasi akun, mengatur kontrak sewa, menerbitkan tagihan bulanan/periode, memverifikasi transfer atau mencatat pembayaran tunai, menangani laporan kerusakan, dan memantau laporan operasional.
  - **Tenant (Penghuni Kos)**: Mengaktifkan akun menggunakan kode aktivasi dari Owner, melihat kamar dan masa sewa aktif, memantau sisa tagihan, mengajukan pembayaran transfer penuh atau sebagian dengan unggah bukti gambar, memantau riwayat transaksi pribadi, dan melaporkan kerusakan kamar.
- **Nilai Utama**: Menghilangkan pencatatan manual yang rawan selisih perhitungan tagihan, mencegah kamar disewakan ganda secara bersamaan, serta memberi transparansi status pembayaran dan perbaikan fasilitas secara real-time.

---

## 2. Pengalaman Pengguna & Desain Visual

### Alur Pengguna Utama

1. **Masuk & Aktivasi Akun**:
   - Pengunjung melihat halaman gerbang autentikasi dengan tiga mode jelas: **Masuk Akun** (username & kata sandi), **Masuk dengan Google** (autentikasi cepat bagi Owner/akun tertaut melalui Firebase Auth, termasuk alur klaim Owner pertama kali jika belum ada Owner terdaftar), dan **Aktivasi Akun Tenant**.
   - Tenant baru tidak dapat mendaftar bebas tanpa didaftarkan oleh Owner; Tenant memasukkan kode aktivasi unik beserta penentuan username dan kata sandi baru sebelum akun berubah menjadi aktif.
2. **Alur Kerja Owner**:
   - **Dashboard**: Ringkasan okupansi kamar (total, kosong, terisi, perbaikan), total tenant aktif, total tagihan & tagihan belum lunas, total pembayaran diterima, antrean verifikasi transfer, antrean laporan kerusakan, dan grafik/tabel ringkasan pemasukan per periode.
   - **Data Kamar & Penghuni**: CRUD kamar (harga, fasilitas, deskripsi, status) dan pendaftaran penghuni yang otomatis menghasilkan record `penghuni` + record `akun` tidak aktif berisi kode aktivasi dan batas kedaluwarsa.
   - **Akun Tenant**: Mengelola status akun (aktif/nonaktif), melihat status aktivasi, atau membuat ulang kode aktivasi jika kedaluwarsa.
   - **Data Sewa & Tagihan**: Membuat kontrak sewa dari penghuni terdaftar dan kamar berstatus `kosong` (otomatis mengubah status kamar menjadi `terisi`), lalu menerbitkan tagihan tertaut pada kontrak sewa tersebut.
   - **Pembayaran & Verifikasi**: Meninjau bukti gambar transfer untuk disetujui (`diterima`) atau ditolak (`ditolak`) beserta catatan, serta mencatat pembayaran tunai langsung atas tagihan terpilih.
   - **Laporan Kerusakan & Operasional**: Memperbarui progres perbaikan (`menunggu` → `diproses` → `selesai`) dengan catatan penanganan, serta melihat dan mengekspor laporan operasional terfilter periode (kamar, tenant aktif, sewa, tagihan, pembayaran, tunggakan, dan kerusakan).
3. **Alur Kerja Tenant**:
   - **Dashboard Tenant**: Ringkasan personal berisi nama penghuni, nomor & fasilitas kamar, harga dan status sewa, ringkasan tagihan aktif (total, dibayar, sisa), status pembayaran terakhir, serta pintasan cepat menuju pembayaran dan laporan kerusakan.
   - **Tagihan & Pembayaran**: Memilih tagihan belum lunas, mengisi nominal bayar penuh atau cicilan/sebagian (`<= sisa tagihan`), mengunggah gambar bukti transfer, dan memantau status verifikasi pada **Riwayat Pembayaran** pribadi.
   - **Laporan Kerusakan & Profil**: Mengirim laporan kerusakan dengan foto lampiran, memantau catatan penanganan Owner, dan memperbarui profil pribadi.

### Identitas Visual & Tema

- **Arah Estetika**: Modern minimalis terang bergaya SaaS properti yang bersih, tenang, dan terstruktur dengan kepadatan data tinggi yang nyaman dibaca.
- **Palet Warna (Disiplin 60-30-10)**:
  - **60% Kanvas Netral**: Latar belakang utama abu-abu sangat lembut (`--bg-canvas: #F8FAFC`) dan permukaan kartu putih bersih (`--bg-surface: #FFFFFF`).
  - **30% Struktur & Tipografi**: Garis pemisah tipis 1px (`--border-subtle: #E2E8F0`), teks utama slate gelap (`--text-primary: #0F172A`), dan metadata sekunder (`--text-muted: #64748B`).
  - **10% Aksen Utama & Semantik**: Hijau zamrud/teal profesional (`--accent-primary: #0F766E`) untuk tombol aksi utama dan navigasi aktif; warna status berpasangan teks + ikon (`#16A34A` untuk Lunas/Aktif/Diterima, `#D97706` untuk Menunggu/Diproses, `#DC2626` untuk Terlambat/Ditolak).
- **Tipografi & Hierarki**:
  - **Display & Judul**: *Plus Jakarta Sans* (bobot 600–700, penyeimbangan baris judul `text-wrap: balance`).
  - **Teks Antarmuka & Formulir**: *DM Sans* (14px–16px, keterbacaan optimal pada tabel dan formulir).
  - **Angka Finansial & Tanggal**: *JetBrains Mono* / `tabular-nums` pada seluruh nominal Rupiah, sisa tagihan, nomor kamar, dan tanggal jatuh tempo agar kolom rata vertikal.
- **Tata Letak & Komponen**:
  - **Workspace Owner**: Sidebar kiri tetap (`256px`, responsif menjadi laci geser pada layar kecil) berisi 11 menu operasional Owner + header atas ringkas (jejak halaman + nama/peran akun + tombol keluar) + area konten utama dengan kartu elevasi tunggal berbingkai tipis `1px` tanpa kartu bertumpuk atau aksen garis kiri tebal.
  - **Workspace Tenant**: Tata letak responsif ramah desktop dan ponsel (navigasi samping di desktop, navigasi bawah ringkas di ponsel dalam batas tinggi $\le 15\%$) yang hanya menampilkan menu Tenant tanpa elemen administrasi Owner.
  - **Kelengkapan State & Umpan Balik**: Setiap halaman memiliki kondisi memuat (skeleton tabel), kondisi kosong dengan tombol aksi pertama, pencarian/filter periode langsung, notifikasi toast untuk sukses/gagal, serta dialog konfirmasi sebelum aksi penting (persetujuan/penolakan transfer, nonaktif akun, penyelesaian sewa, atau penghapusan kamar).

---

## 3. Keputusan Produk Utama & Trade-Off

- **Pemisahan Ketat 8 Entitas Relasional**:
  - *Pendekatan*: Mempertahankan 8 tabel terpisah sesuai ERD tanpa menggabungkan kamar, penghuni, sewa, tagihan, maupun pembayaran.
  - *Alasan*: Menjaga integritas riwayat sewa ketika penghuni kamar berganti serta memungkinkan satu tagihan memiliki banyak cicilan pembayaran tanpa duplikasi data kamar atau penghuni.
  - *Alternatif yang Dihindari*: Menyimpan status hunian langsung di tabel penghuni atau menyatukan tagihan ke tabel sewa, yang akan merusak pencatatan historis.
- **Perhitungan Sisa Tagihan Transaksional & Penguncian Konkurensi**:
  - *Pendekatan*: Seluruh pengajuan pembayaran transfer, verifikasi Owner, dan pencatatan tunai dijalankan di dalam transaksi database PostgreSQL dengan penguncian baris (`SELECT ... FOR UPDATE`) pada record tagihan. Sisa tagihan dihitung dinamis dari `nominal_tagihan - SUM(pembayaran WHERE status_verifikasi = 'diterima')`, sekaligus memvalidasi bahwa total pembayaran `diterima` + pengajuan baru tidak melebihi batas tagihan atau mencegah pengiriman ganda.
  - *Alasan*: Menjamin pembayaran berstatus `menunggu` atau `ditolak` tidak pernah mengurangi sisa tagihan, serta mencegah tabrakan transaksi bersamaan.
- **Autentikasi Terpadu (Akun Aktivasi Lokal + Google Sign-In)**:
  - *Pendekatan*: Mendukung verifikasi Google Sign-In via Firebase Auth untuk Owner (dan pengguna tertaut) serta login `username` + `password_hash` (`scrypt`) bagi Owner maupun Tenant yang mengaktifkan akun via `kode_aktivasi` berbatas waktu. Token sesi dikelola di memori aplikasi (bukan `localStorage`) dan seluruh endpoint backend memvalidasi autentikasi serta peran.
  - *Alasan*: Mematuhi ketentuan keamanan autentikasi Cloud SQL di platform sekaligus memenuhi alur wajib aktivasi kode unik oleh Tenant tanpa pendaftaran bebas.
- **Penyimpanan File Privat Tervalidasi**:
  - *Pendekatan*: Bukti transfer dan foto kerusakan divalidasi tipe gambar (`JPEG/PNG/WEBP`) dan ukuran maksimal pada server, disimpan di folder terpisah di server, dan disajikan melalui endpoint terproteksi yang memeriksa kepemilikan Tenant atau hak akses Owner.
  - *Alasan*: Mencegah Tenant mengakses bukti transfer atau foto milik Tenant lain hanya dengan menebak URL file.

---

## 4. Arsitektur Teknis & Strategi Data *(Referensi Teknis)*

### Diagram Arsitektur Sistem

```
┌─────────────────────────────────────────────────────────────────────────┐
│                       ANTARMUKA WEB (REACT SPA)                         │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌───────────────┐  │
│  │  Gerbang Autentikasi │  │    Portal Owner      │  │ Portal Tenant │  │
│  │  · Login Username    │  │  · Dashboard & Lap.  │  │ · Dashboard   │  │
│  │  · Google Sign-In    │  │  · Kamar, Tenant     │  │ · Kamar/Sewa  │  │
│  │  · Aktivasi Kode     │  │  · Sewa & Tagihan    │  │ · Tagihan     │  │
│  └──────────┬───────────┘  │  · Verifikasi Bayar  │  │ · Bayar/Bukti │  │
│             │              │  · Kerusakan         │  │ · Kerusakan   │  │
│             │              └──────────┬───────────┘  └───────┬───────┘  │
└─────────────┼─────────────────────────┼──────────────────────┼──────────┘
              │ Bearer Token (Memori)   │                      │
              ▼                         ▼                      ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                     SERVER BACKEND (EXPRESS REST API)                   │
│  ┌──────────────────────┐  ┌──────────────────────┐  ┌───────────────┐  │
│  │ Middleware Auth/RBAC │  │  Layanan Transaksi   │  │ Upload Privat │  │
│  │ · Firebase ID Token  │  │  · Kunci Baris Sewa  │  │ · Validasi    │  │
│  │ · Sesi Akun (scrypt) │  │  · Hitung Sisa Bayar │  │   MIME/Ukuran │  │
│  │ · Filter Peran/Milik │  │  · Status Kamar/Lunas│  │ · Cek Akses   │  │
│  └──────────┬───────────┘  └──────────┬───────────┘  └───────┬───────┘  │
└─────────────┼─────────────────────────┼──────────────────────┼──────────┘
              │ Drizzle ORM (pg Pool)   │                      │ Lokal/Disk
              ▼                         ▼                      ▼
┌───────────────────────────────────────────┐         ┌───────────────────┐
│        CLOUD SQL (POSTGRESQL)             │         │ Direktori Upload  │
│  akun ──1:1── owner / penghuni            │         │ · bukti-transfer  │
│  penghuni ──1:N── sewa ──N:1── kamar      │         │ · foto-kerusakan  │
│  sewa ──1:N── tagihan ──1:N── pembayaran  │         └───────────────────┘
│  sewa ──1:N── laporan_kerusakan           │
└───────────────────────────────────────────┘
```

### Model Data Relasional (8 Entitas Utama)

- **AKUN**: Kredensial login (`username`, `password_hash`, `firebase_uid` opsional), `role` (`owner` | `tenant`), `status_akun` (`belum_aktif` | `aktif` | `nonaktif`), `kode_aktivasi`, `aktivasi_kadaluarsa`, `tanggal_aktivasi`, `created_at`, `updated_at`.
- **OWNER**: Profil pemilik (`id_akun` FK unik, `nama_owner`, `no_telepon`, `alamat`).
- **PENGHUNI**: Identitas tenant (`id_akun` FK unik, `nama_penghuni`, `no_telepon`, `alamat`, `status_penghuni`).
- **KAMAR**: Unit kamar (`nomor_kamar` unik, `harga_sewa`, `fasilitas`, `deskripsi`, `status_kamar`: `kosong` | `terisi` | `perbaikan`).
- **SEWA**: Kontrak sewa (`id_penghuni` FK, `id_kamar` FK, `tanggal_mulai`, `tanggal_akhir`, `tanggal_jatuh_tempo`, `status_sewa`: `aktif` | `selesai` | `dibatalkan`).
- **TAGIHAN**: Tagihan periode (`id_sewa` FK, `periode_tagihan`, `tanggal_tagihan`, `tanggal_jatuh_tempo`, `nominal`, `status_tagihan`: `belum_dibayar` | `menunggu_verifikasi` | `lunas` | `terlambat`).
- **PEMBAYARAN**: Transaksi pembayaran (`id_tagihan` FK, `tanggal_pembayaran`, `nominal_pembayaran`, `metode_pembayaran`: `transfer` | `tunai`, `bukti_pembayaran`, `status_verifikasi`: `menunggu` | `diterima` | `ditolak`, `tanggal_verifikasi`, `catatan_verifikasi`, timestamps).
- **LAPORAN_KERUSAKAN**: Laporan perbaikan (`id_sewa` FK, `judul_laporan`, `deskripsi`, `foto_kerusakan`, `tanggal_laporan`, `status_penanganan`: `menunggu` | `diproses` | `selesai`, `catatan_penanganan`, `tanggal_selesai`).

### Pemetaan Interaksi Komponen & Keamanan Inti

- **Penjaga Peran & Kepemilikan Data**: Seluruh endpoint `/api/owner/*` menolak akses non-Owner (`403`), sedangkan seluruh endpoint `/api/tenant/*` memfilter kueri langsung berdasarkan `id_penghuni` milik akun yang login sehingga Tenant hanya dapat melihat data miliknya sendiri.
- **Perlindungan Transaksi & Input**: Seluruh kueri menggunakan Drizzle ORM berparameter (mencegah injeksi SQL), password di-hash dengan `scrypt` di server, dan pemeriksaan pengunggahan gambar memastikan jalur file tetap terkunci di dalam direktori penyimpanan aman.
- **Sinkronisasi Otomatis Antar Modul**: Perubahan status kontrak sewa otomatis memperbarui status kamar; persetujuan pembayaran transfer atau pencatatan pembayaran tunai otomatis menghitung ulang total diterima, sisa tagihan, dan mengubah status tagihan menjadi `lunas` ketika tercapai penuh; pengajuan perbaikan dapat dipantau langsung di dashboard Owner maupun Tenant.
