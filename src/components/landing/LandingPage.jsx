import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Home,
  KeyRound,
  LogIn,
  MapPin,
} from 'lucide-react';
import { fetchPublicKosInfo } from '../../services/kosService';
import { formatRupiah } from '../../types/kos';

function getStatusKamarLabel(status) {
  if (status === 'kosong') return 'Tersedia';
  if (status === 'terisi') return 'Terisi';
  return 'Perbaikan';
}

function getStatusKamarTextColor(status) {
  if (status === 'kosong') return 'text-emerald-700';
  if (status === 'terisi') return 'text-[#0B1B59]';
  return 'text-amber-700';
}

export function LandingPage({ onEnterAuth }) {
  const [kosInfo, setKosInfo] = useState(null);
  const [loadingInfo, setLoadingInfo] = useState(true);
  const [infoError, setInfoError] = useState(null);
  const [kamarFilter, setKamarFilter] = useState('semua');
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [roomImgFailed, setRoomImgFailed] = useState(false);

  const loadKosInfo = async () => {
    setLoadingInfo(true);
    setInfoError(null);
    try {
      const data = await fetchPublicKosInfo();
      setKosInfo(data);
    } catch (err) {
      setInfoError(err instanceof Error ? err.message : 'Gagal memuat informasi kamar kos.');
    } finally {
      setLoadingInfo(false);
    }
  };

  useEffect(() => {
    loadKosInfo();
  }, []);

  const filteredKamars = useMemo(() => {
    const list = kosInfo?.kamars || [];
    if (kamarFilter === 'kosong') return list.filter((k) => k.statusKamar === 'kosong');
    if (kamarFilter === 'terisi') return list.filter((k) => k.statusKamar === 'terisi');
    return list;
  }, [kosInfo, kamarFilter]);

  const displayedKamars = filteredKamars.slice(0, 6);

  return (
    <div className="min-h-screen bg-[#F2F6FB] text-slate-900 overflow-x-clip">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200/80">
        <div className="max-w-6xl mx-auto px-3.5 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-3 sm:gap-8">
          <a
            href="#beranda"
            aria-label="KOSTLY — Beranda"
            className="h-9 sm:h-11 overflow-hidden flex items-center shrink-0"
          >
            <img
              src="/assets/aistudio/KOSTLY_Home_Comfort_Logo_4bf07415.png"
              alt="KOSTLY — Kelola Kos, Lebih Praktis"
              className="h-[62px] sm:h-[82px] w-auto object-contain"
            />
          </a>

          <nav
            aria-label="Navigasi Halaman Utama"
            className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600"
          >
            <a
              href="#beranda"
              className="hover:text-[#0B1B59] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Beranda
            </a>
            <a
              href="#kamar"
              className="hover:text-[#0B1B59] hover:underline underline-offset-4 transition-colors whitespace-nowrap shrink-0"
            >
              Daftar Kamar
            </a>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={() => onEnterAuth('login')}
              className="min-h-[40px] sm:min-h-[44px] px-3.5 sm:px-5 py-2 text-xs sm:text-sm font-bold text-white bg-[#0B1B59] rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0"
            >
              <LogIn className="w-4 h-4 shrink-0" />
              <span className="sm:hidden">Masuk</span>
              <span className="hidden sm:inline">Masuk ke Akun</span>
            </button>
          </div>
        </div>
      </header>

      <main
        id="beranda"
        className="max-w-6xl mx-auto px-3 sm:px-8 py-4 sm:py-10 space-y-8 sm:space-y-12"
      >
        {/* Hero Card — Informasi Kos, Alamat & Akses Masuk */}
        <section className="relative overflow-hidden bg-white rounded-3xl border border-slate-200/80 shadow-[0_20px_50px_-28px_rgba(11,27,89,0.2)]">
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-0 h-52 bg-gradient-to-b from-[#F4F8FE] to-white pointer-events-none"
          />

          <div className="relative p-4 sm:p-8 lg:p-10 space-y-6 sm:space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
              {/* Foto Rumah Kos */}
              <div className="order-1 lg:order-2 lg:col-span-6">
                <div className="relative h-52 sm:h-72 lg:h-full min-h-[210px] sm:min-h-[280px] rounded-2xl overflow-hidden border border-slate-200/80 bg-[#F4F8FE]">
                  {!heroImgFailed ? (
                    <img
                      src="/src/assets/images/hero_kos_building_1796557398053.jpg"
                      alt="Tampak depan bangunan rumah kos yang bersih dan asri"
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-[#0B1B59] to-[#147AD6] text-white p-6 flex flex-col items-center justify-center text-center gap-3">
                      <Building2 className="w-12 h-12 opacity-90" />
                      <p className="text-lg font-bold">Hunian Kos Nyaman & Bersih</p>
                    </div>
                  )}
                  {kosInfo?.alamatKos && (
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1B59]/90 via-[#0B1B59]/55 to-transparent px-4 py-3.5 text-white flex items-center gap-2.5">
                      <MapPin className="w-4 h-4 text-blue-200 shrink-0" />
                      <p className="text-xs sm:text-sm font-semibold text-white truncate">
                        {kosInfo.alamatKos}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              {/* Sambutan, Alamat & Tombol Masuk */}
              <div className="order-2 lg:order-1 lg:col-span-6 flex flex-col justify-center space-y-4 sm:space-y-5 text-center lg:text-left">
                <div className="inline-flex items-center justify-center lg:justify-start gap-2 text-xs sm:text-sm font-semibold text-[#147AD6]">
                  <MapPin className="w-4 h-4 shrink-0" />
                  <span>{kosInfo?.alamatKos || 'Informasi Kamar & Hunian Kos'}</span>
                </div>

                <h1 className="text-[clamp(1.55rem,3.6vw,2.75rem)] font-bold tracking-tight text-[#0B1B59] leading-[1.2] text-balance">
                  Hunian Kos Nyaman, Bersih, dan Siap Dihuni.
                </h1>

                <p className="text-[15px] sm:text-base text-slate-600 leading-relaxed max-w-xl mx-auto lg:mx-0">
                  Lihat informasi kamar yang tersedia beserta tarif sewa per bulan, atau langsung masuk ke akun Anda.
                </p>

                {/* Primary & Secondary Actions */}
                <div className="pt-1 flex flex-col sm:flex-row sm:items-center justify-center lg:justify-start gap-3">
                  <button
                    type="button"
                    onClick={() => onEnterAuth('login')}
                    className="w-full sm:w-auto min-h-[48px] sm:min-h-[50px] px-6 py-3 text-[15px] sm:text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-2.5 shadow-sm sm:whitespace-nowrap"
                  >
                    <span>Masuk ke Akun</span>
                    <ArrowRight className="w-5 h-5 shrink-0" />
                  </button>

                  <button
                    type="button"
                    onClick={() => onEnterAuth('aktivasi')}
                    className="w-full sm:w-auto min-h-[48px] sm:min-h-[50px] px-5 py-3 text-sm sm:text-[15px] font-bold text-white bg-[#147AD6] rounded-xl hover:bg-[#0F69BD] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap"
                  >
                    <KeyRound className="w-4 h-4 shrink-0" />
                    <span>Aktivasi Penghuni Baru</span>
                  </button>
                </div>

                {kosInfo && !kosInfo.ownerClaimed && (
                  <div className="pt-0.5">
                    <button
                      type="button"
                      onClick={() => onEnterAuth('buat_owner')}
                      className="text-sm font-semibold text-[#147AD6] hover:text-[#0B1B59] hover:underline underline-offset-4"
                    >
                      Belum punya akun Pemilik Kos? Siapkan di sini
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* 3-Column Summary Strip */}
            <div className="pt-5 sm:pt-6 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80">
              <div className="py-2.5 sm:py-0 sm:pr-6 flex sm:block items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">Total Kamar Kos</p>
                <p className="text-xl sm:text-3xl font-bold text-[#0B1B59] font-display tabular-nums sm:mt-1">
                  {loadingInfo ? '...' : `${kosInfo?.totalKamar ?? 0} Unit`}
                </p>
              </div>

              <div className="py-2.5 sm:py-0 sm:px-6 flex sm:block items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">Kamar Siap Huni</p>
                <p className="text-xl sm:text-3xl font-bold text-emerald-700 font-display tabular-nums sm:mt-1">
                  {loadingInfo ? '...' : `${kosInfo?.kamarKosong ?? 0} Kosong`}
                </p>
              </div>

              <div className="py-2.5 sm:py-0 sm:pl-6 flex sm:block items-center justify-between gap-2">
                <p className="text-xs font-semibold text-slate-500">Tarif Sewa Mulai</p>
                <p className="text-xl sm:text-3xl font-bold text-[#147AD6] font-display tabular-nums sm:mt-1">
                  {loadingInfo
                    ? '...'
                    : kosInfo && kosInfo.hargaMulai > 0
                      ? formatRupiah(kosInfo.hargaMulai)
                      : '-'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Section 2: Daftar & Ketersediaan Kamar Langsung */}
        <section
          id="kamar"
          className="scroll-mt-24 bg-white rounded-2xl sm:rounded-3xl border border-slate-200/80 p-4 sm:p-8 lg:p-10 space-y-6"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b border-slate-200">
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-medium text-slate-500">
                <MapPin className="w-4 h-4 text-[#147AD6] shrink-0" />
                <span>{kosInfo?.alamatKos || 'Informasi Kamar Kos'}</span>
              </div>
              <h2 className="text-xl sm:text-3xl font-bold text-[#0B1B59] tracking-tight">
                Daftar Kamar & Ketersediaan Saat Ini
              </h2>
            </div>

            <div
              role="group"
              aria-label="Filter status kamar"
              className="grid grid-cols-3 sm:inline-flex items-center gap-1 p-1 bg-[#F2F6FB] rounded-xl w-full sm:w-auto"
            >
              {[
                { id: 'semua', label: 'Semua' },
                { id: 'kosong', label: 'Tersedia' },
                { id: 'terisi', label: 'Terisi' },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setKamarFilter(item.id)}
                  className={`min-h-[40px] px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors text-center sm:whitespace-nowrap ${
                    kamarFilter === item.id
                      ? 'bg-[#0B1B59] text-white shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {loadingInfo ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-44 rounded-2xl border border-slate-200 bg-slate-50 animate-pulse p-5"
                />
              ))}
            </div>
          ) : infoError ? (
            <div className="p-5 sm:p-6 rounded-2xl border border-red-200 bg-red-50 text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <p className="text-sm font-medium">{infoError}</p>
              <button
                type="button"
                onClick={loadKosInfo}
                className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-sm font-bold bg-white border border-red-300 rounded-xl hover:bg-red-100 sm:whitespace-nowrap shrink-0"
              >
                Muat Ulang
              </button>
            </div>
          ) : displayedKamars.length === 0 ? (
            <div className="py-10 px-4 text-center space-y-2 border border-slate-200 rounded-2xl bg-[#F8FAFD]">
              <Home className="w-8 h-8 text-slate-400 mx-auto" />
              <p className="text-base font-bold text-slate-800">
                Belum ada kamar pada kategori ini
              </p>
              <p className="text-sm text-slate-500">
                Coba pilih filter Semua untuk melihat seluruh daftar kamar.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-stretch">
              <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-slate-200 bg-[#F8FAFD] flex flex-col">
                <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                  {!roomImgFailed ? (
                    <img
                      src="/src/assets/images/kamar_kos_interior_1796557398430.jpg"
                      alt="Contoh interior kamar kos yang rapi dengan kasur, lemari, dan meja belajar"
                      referrerPolicy="no-referrer"
                      onError={() => setRoomImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full bg-gradient-to-br from-slate-100 to-blue-50 flex flex-col items-center justify-center p-6 text-center gap-2 text-slate-600">
                      <Home className="w-10 h-10 text-[#0B1B59]" />
                      <span className="text-sm font-bold">Suasana Kamar Bersih & Terawat</span>
                    </div>
                  )}
                </div>
                <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-4">
                  <div className="space-y-1.5">
                    <h3 className="text-lg font-bold text-slate-900">
                      Kamar Nyaman Siap Dihuni
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      Setiap kamar memiliki catatan fasilitas dan tarif bulanan yang jelas.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterAuth('login')}
                    className="min-h-[44px] w-full px-4 py-2 text-sm font-bold text-white bg-[#0B1B59] rounded-xl hover:bg-[#081442] transition-colors text-center sm:whitespace-nowrap"
                  >
                    Masuk ke Akun
                  </button>
                </div>
              </div>

              <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 gap-4">
                {displayedKamars.map((kamar) => (
                  <div
                    key={kamar.idKamar}
                    className="rounded-2xl border border-slate-200/80 bg-[#F8FAFD] p-4 sm:p-5 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h3 className="text-lg font-bold text-slate-900 font-display tabular-nums">
                          Kamar {kamar.nomorKamar}
                        </h3>
                        <span className={`text-xs font-bold ${getStatusKamarTextColor(kamar.statusKamar)}`}>
                          {getStatusKamarLabel(kamar.statusKamar)}
                        </span>
                      </div>

                      <p className="text-xl font-bold text-[#0B1B59] font-display tabular-nums">
                        {formatRupiah(kamar.hargaSewa)}
                        <span className="text-xs font-medium text-slate-500"> / bulan</span>
                      </p>

                      <p className="text-sm text-slate-700 leading-relaxed">
                        {kamar.fasilitas || 'Fasilitas standar kamar kos'}
                      </p>
                    </div>

                    {kamar.deskripsi && (
                      <div className="pt-3 border-t border-slate-200/80 text-xs text-slate-500">
                        {kamar.deskripsi}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200/80 bg-white mt-8">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-slate-500">
          <div className="flex flex-wrap items-center justify-center gap-3">
            <div className="h-9 overflow-hidden flex items-center shrink-0">
              <img
                src="/assets/aistudio/KOSTLY_Home_Comfort_Logo_4bf07415.png"
                alt="KOSTLY — Kelola Kos, Lebih Praktis"
                className="h-[64px] w-auto object-contain"
              />
            </div>
            {kosInfo?.alamatKos && (
              <>
                <span aria-hidden="true">·</span>
                <span>{kosInfo.alamatKos}</span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-center gap-5">
            <a href="#kamar" className="hover:text-[#0B1B59] transition-colors">
              Daftar Kamar
            </a>
            <button
              type="button"
              onClick={() => onEnterAuth('login')}
              className="font-semibold text-[#0B1B59] hover:underline underline-offset-4"
            >
              Masuk ke Akun
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
