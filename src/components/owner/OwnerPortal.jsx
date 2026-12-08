import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  BedDouble,
  CreditCard,
  Eye,
  LayoutDashboard,
  LogOut,
  Menu,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { fetchAllOwnerData } from '../../services/kosService';
import {
  HelpGuideModal,
  SidebarHelpBox,
  TableSkeleton,
  useToast,
} from '../common/UIPrimitives';
import { AkunTenantPage } from './AkunTenantPage';
import { KamarPage } from './KamarPage';
import { KerusakanOwnerPage } from './KerusakanOwnerPage';
import { LaporanOperasionalPage } from './LaporanOperasionalPage';
import { OwnerDashboard } from './OwnerDashboard';
import { PembayaranPage } from './PembayaranPage';
import { ProfilOwnerPage } from './ProfilOwnerPage';
import { RiwayatPembayaranPage } from './RiwayatPembayaranPage';
import { SewaPage } from './SewaPage';
import { TagihanPage } from './TagihanPage';
import { TenantPage } from './TenantPage';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Beranda', icon: LayoutDashboard },
  { id: 'keuangan', label: 'Uang & Tagihan', icon: CreditCard },
  { id: 'kamar_sewa', label: 'Kamar & Sewa', icon: BedDouble },
  { id: 'penghuni_kode', label: 'Penghuni & Kode', icon: Users },
  { id: 'kerusakan', label: 'Keluhan Kamar', icon: Wrench },
  { id: 'laporan_profil', label: 'Laporan & Profil', icon: BarChart3 },
];

const OWNER_GUIDE_ITEMS = [
  {
    step: '1',
    title: 'Menambah Kamar & Kontrak Sewa',
    description:
      'Buka menu "Kamar & Sewa". Di tab Daftar Kamar Anda bisa menambah kamar baru, lalu pindah ke tab Kontrak Sewa untuk memasangkan penghuni dengan kamar kosong.',
  },
  {
    step: '2',
    title: 'Mendaftarkan Penghuni & Memberi Kode Masuk',
    description:
      'Buka menu "Penghuni & Kode" untuk mendaftarkan penghuni baru dan menyalin Kode Aktivasi. Kode dapat dilihat kembali atau diperbarui di tab Kode Masuk & Akun.',
  },
  {
    step: '3',
    title: 'Memeriksa Transfer, Catat Tunai & Buat Tagihan',
    description:
      'Semua urusan uang ada di satu tempat: menu "Uang & Tagihan". Pilih tab Cek Transfer, Catat Tunai, Tagihan Bulanan, atau Riwayat Bayar.',
  },
  {
    step: '4',
    title: 'Menangani Keluhan Kerusakan Kamar',
    description:
      'Buka "Keluhan Kamar" untuk melihat foto kerusakan dari penghuni dan mengubah status menjadi Diproses atau Selesai setelah diperbaiki.',
  },
];

export function OwnerPortal({
  ownerProfile,
  onRefreshProfile,
  onPreviewTenant,
  onSignOut,
}) {
  const { showToast } = useToast();
  const [section, setSection] = useState('dashboard');
  const [kamarSewaTab, setKamarSewaTab] = useState('kamar');
  const [penghuniTab, setPenghuniTab] = useState('tenant');
  const [keuanganTab, setKeuanganTab] = useState('verifikasi');
  const [laporanTab, setLaporanTab] = useState('laporan');

  const [mobileOpen, setMobileOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [kamars, setKamars] = useState([]);
  const [penghunis, setPenghunis] = useState([]);
  const [akuns, setAkuns] = useState([]);
  const [sewas, setSewas] = useState([]);
  const [tagihans, setTagihans] = useState([]);
  const [pembayarans, setPembayarans] = useState([]);
  const [laporans, setLaporans] = useState([]);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchAllOwnerData();
      setKamars(data.kamars);
      setPenghunis(data.penghunis);
      setAkuns(data.akuns);
      setSewas(data.sewas);
      setTagihans(data.tagihans);
      setPembayarans(data.pembayarans);
      setLaporans(data.laporans);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memuat data operasional.');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const pendingCounts = useMemo(() => {
    const pay = pembayarans.filter((p) => p.statusVerifikasi === 'menunggu').length;
    const dmg = laporans.filter((l) => l.statusPenanganan !== 'selesai').length;
    return { pay, dmg };
  }, [pembayarans, laporans]);

  const activeNavLabel = NAV_ITEMS.find((n) => n.id === section)?.label || 'Beranda';

  const handleSelectNav = (id, subTab) => {
    if (id === 'kamar_sewa') {
      setKamarSewaTab(subTab === 'sewa' ? 'sewa' : 'kamar');
    } else if (id === 'penghuni_kode') {
      setPenghuniTab(subTab === 'akun' ? 'akun' : 'tenant');
    } else if (id === 'keuangan') {
      if (subTab === 'tunai' || subTab === 'tagihan' || subTab === 'riwayat' || subTab === 'verifikasi') {
        setKeuanganTab(subTab);
      } else {
        setKeuanganTab('verifikasi');
      }
    } else if (id === 'laporan_profil') {
      setLaporanTab(subTab === 'profil' ? 'profil' : 'laporan');
    }
    setSection(id);
    setMobileOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F2F6FB] lg:p-5 pb-20 lg:pb-5">
      <div className="max-w-[1440px] mx-auto bg-white lg:rounded-[28px] lg:shadow-[0_24px_60px_-28px_rgba(11,27,89,0.16)] lg:border lg:border-slate-200/70 min-h-screen lg:min-h-[calc(100vh-2.5rem)] flex overflow-x-clip">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:flex lg:w-68 lg:flex-col bg-[#F9FBFE] border-r border-slate-200/80 shrink-0">
          <div className="h-20 px-5 flex items-center border-b border-slate-200/70 bg-white shrink-0">
            <div className="h-12 overflow-hidden flex items-center">
              <img
                src="/assets/aistudio/KOSTLY_Home_Comfort_Logo_4bf07415.png"
                alt="KOSTLY — Kelola Kos, Lebih Praktis"
                className="h-[88px] w-auto object-contain"
              />
            </div>
          </div>

          <nav className="flex-1 px-4 py-5 space-y-1.5 overflow-y-auto">
            <p className="px-4 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Portal Pemilik Kos
            </p>
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const badgeCount =
                item.id === 'keuangan'
                  ? pendingCounts.pay
                  : item.id === 'kerusakan'
                  ? pendingCounts.dmg
                  : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelectNav(item.id)}
                  className={`w-full min-h-[48px] flex items-center justify-between gap-3 px-4 py-2.5 text-[15px] font-bold rounded-xl transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#0B1B59] text-white shadow-sm'
                      : 'text-slate-700 hover:bg-[#EEF4FC] hover:text-[#0B1B59]'
                  }`}
                >
                  <span className="flex items-center gap-3 min-w-0">
                    <Icon
                      className={`w-5 h-5 shrink-0 ${active ? 'text-white' : 'text-[#147AD6]'}`}
                    />
                    <span className="truncate">{item.label}</span>
                  </span>
                  {badgeCount > 0 && (
                    <span
                      className={`text-xs font-bold font-display tabular-nums px-2 py-0.5 rounded-lg shrink-0 ${
                        active ? 'bg-white text-[#0B1B59]' : 'bg-amber-100 text-amber-800'
                      }`}
                    >
                      {badgeCount}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="p-4 border-t border-slate-200/80 space-y-3">
            <SidebarHelpBox
              title="Butuh Bantuan?"
              description="Bingung cari menu atau cara cek transfer? Baca panduan mudah di sini."
              buttonLabel="Buka Panduan"
              onOpenHelp={() => setHelpOpen(true)}
            />
            <button
              type="button"
              onClick={onSignOut}
              className="w-full min-h-[44px] flex items-center gap-3 px-4 py-2.5 text-[15px] font-bold text-slate-600 hover:text-red-700 hover:bg-red-50 rounded-xl transition-colors"
            >
              <LogOut className="w-5 h-5 shrink-0" />
              <span>Keluar Aplikasi</span>
            </button>
          </div>
        </aside>

        {/* Mobile Drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="fixed inset-0 bg-slate-900/45" onClick={() => setMobileOpen(false)} />
            <div className="relative w-72 max-w-full bg-white h-full border-r border-slate-200 flex flex-col z-10">
              <div className="h-18 px-4 flex items-center justify-between border-b border-slate-200 bg-white">
                <div className="h-10 overflow-hidden flex items-center">
                  <img
                    src="/assets/aistudio/KOSTLY_Home_Comfort_Logo_4bf07415.png"
                    alt="KOSTLY — Kelola Kos, Lebih Praktis"
                    className="h-[74px] w-auto object-contain"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Tutup menu"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-600 hover:bg-slate-100 shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="flex-1 px-3 py-4 space-y-1.5 overflow-y-auto">
                <p className="px-3.5 pb-1 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Portal Pemilik Kos
                </p>
                {NAV_ITEMS.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  const badgeCount =
                    item.id === 'keuangan'
                      ? pendingCounts.pay
                      : item.id === 'kerusakan'
                      ? pendingCounts.dmg
                      : 0;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleSelectNav(item.id)}
                      className={`w-full min-h-[46px] flex items-center justify-between gap-3 px-3.5 py-2.5 text-[15px] font-bold rounded-xl ${
                        active ? 'bg-[#0B1B59] text-white' : 'text-slate-700 hover:bg-[#EEF4FC]'
                      }`}
                    >
                      <span className="flex items-center gap-3 min-w-0">
                        <Icon className={`w-5 h-5 shrink-0 ${active ? 'text-white' : 'text-[#147AD6]'}`} />
                        <span className="truncate">{item.label}</span>
                      </span>
                      {badgeCount > 0 && (
                        <span
                          className={`text-xs font-bold font-display tabular-nums px-2 py-0.5 rounded-lg shrink-0 ${
                            active ? 'bg-white text-[#0B1B59]' : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {badgeCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </nav>
              <div className="p-3 border-t border-slate-200 space-y-2.5">
                {penghunis.length > 0 && (
                  <div className="p-3 rounded-2xl bg-[#F8FAFC] border border-slate-200 space-y-1.5">
                    <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                      <Eye className="w-3.5 h-3.5 text-[#0B1B59]" />
                      <span>Lihat Tampilan Penghuni</span>
                    </p>
                    <select
                      value=""
                      onChange={(e) => {
                        const target = penghunis.find((p) => p.idPenghuni === e.target.value);
                        if (target) {
                          setMobileOpen(false);
                          onPreviewTenant(target);
                        }
                      }}
                      className="w-full min-h-[42px] px-3 py-1.5 text-sm font-semibold text-slate-800 bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                    >
                      <option value="" disabled>
                        Pilih nama penghuni...
                      </option>
                      {penghunis.map((p) => (
                        <option key={p.idPenghuni} value={p.idPenghuni}>
                          Lihat sebagai {p.namaPenghuni}
                        </option>
                      ))}
                    </select>
                  </div>
                )}
                <SidebarHelpBox
                  onOpenHelp={() => {
                    setMobileOpen(false);
                    setHelpOpen(true);
                  }}
                />
                <button
                  type="button"
                  onClick={onSignOut}
                  className="w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 text-[15px] font-bold text-red-700 hover:bg-red-50 rounded-xl"
                >
                  <LogOut className="w-5 h-5" />
                  <span>Keluar Aplikasi</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Main Content Area */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
          <header className="h-14 sm:h-20 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3.5 sm:px-8 flex items-center justify-between gap-3 sticky top-0 z-20">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={() => setMobileOpen(true)}
                aria-label="Buka daftar menu"
                className="lg:hidden min-h-[40px] px-3 rounded-xl text-[#0B1B59] bg-[#EEF4FC] hover:bg-blue-100 inline-flex items-center gap-1.5 font-bold text-sm shrink-0"
              >
                <Menu className="w-4 h-4" />
                <span>Menu</span>
              </button>
              <div className="flex items-center gap-2 text-base truncate">
                <span className="text-slate-500 hidden sm:inline">Pemilik Kos</span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="font-bold text-[#0B1B59] truncate">{activeNavLabel}</span>
              </div>
            </div>

            <div className="flex items-center gap-2.5 shrink-0">
              {penghunis.length > 0 && (
                <div className="hidden md:flex items-center gap-2">
                  <Eye className="w-4 h-4 text-[#147AD6] shrink-0" />
                  <select
                    value=""
                    onChange={(e) => {
                      const target = penghunis.find((p) => p.idPenghuni === e.target.value);
                      if (target) onPreviewTenant(target);
                    }}
                    className="min-h-[42px] px-3 py-1.5 text-sm font-semibold text-slate-700 bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                  >
                    <option value="" disabled>
                      Lihat Tampilan Penghuni...
                    </option>
                    {penghunis.map((p) => (
                      <option key={p.idPenghuni} value={p.idPenghuni}>
                        Lihat sebagai {p.namaPenghuni}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <button
                type="button"
                onClick={() => handleSelectNav('laporan_profil', 'profil')}
                className="text-right px-2.5 sm:px-3.5 py-1 sm:py-1.5 rounded-xl bg-[#EEF4FC] hover:bg-blue-100/80 transition-colors"
              >
                <p className="text-xs sm:text-sm font-bold text-[#0B1B59] truncate max-w-[110px] sm:max-w-[180px]">
                  {ownerProfile?.namaOwner || 'Pemilik Kos'}
                </p>
                <p className="text-[11px] sm:text-xs font-medium text-[#147AD6] hidden sm:block">
                  Pengelola Utama
                </p>
              </button>
            </div>
          </header>

          <main className="flex-1 p-3.5 sm:p-8 max-w-[1320px] w-full mx-auto">
            {loading ? (
              <TableSkeleton rows={6} />
            ) : (
              <>
                {section === 'dashboard' && (
                  <OwnerDashboard
                    ownerProfile={ownerProfile}
                    kamars={kamars}
                    penghunis={penghunis}
                    sewas={sewas}
                    tagihans={tagihans}
                    pembayarans={pembayarans}
                    laporans={laporans}
                    onNavigate={handleSelectNav}
                    onOpenHelp={() => setHelpOpen(true)}
                    onPreviewTenant={onPreviewTenant}
                    onRefresh={loadData}
                  />
                )}

                {section === 'kamar_sewa' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit">
                      <button
                        type="button"
                        onClick={() => setKamarSewaTab('kamar')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          kamarSewaTab === 'kamar'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Daftar Kamar ({kamars.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setKamarSewaTab('sewa')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          kamarSewaTab === 'sewa'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Kontrak Sewa ({sewas.length})
                      </button>
                    </div>
                    {kamarSewaTab === 'kamar' ? (
                      <KamarPage kamars={kamars} onRefresh={loadData} />
                    ) : (
                      <SewaPage
                        sewas={sewas}
                        kamars={kamars}
                        penghunis={penghunis}
                        onRefresh={loadData}
                      />
                    )}
                  </div>
                )}

                {section === 'penghuni_kode' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit">
                      <button
                        type="button"
                        onClick={() => setPenghuniTab('tenant')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          penghuniTab === 'tenant'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Data Penghuni ({penghunis.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setPenghuniTab('akun')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          penghuniTab === 'akun'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Kode Masuk & Akun ({akuns.length})
                      </button>
                    </div>
                    {penghuniTab === 'tenant' ? (
                      <TenantPage
                        penghunis={penghunis}
                        akuns={akuns}
                        sewas={sewas}
                        onRefresh={loadData}
                      />
                    ) : (
                      <AkunTenantPage akuns={akuns} penghunis={penghunis} onRefresh={loadData} />
                    )}
                  </div>
                )}

                {section === 'keuangan' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit">
                      <button
                        type="button"
                        onClick={() => setKeuanganTab('verifikasi')}
                        className={`min-h-[44px] px-2.5 sm:px-4 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap inline-flex items-center justify-center gap-1.5 sm:gap-2 ${
                          keuanganTab === 'verifikasi'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        <span>Cek Transfer</span>
                        {pendingCounts.pay > 0 && (
                          <span
                            className={`text-xs px-1.5 sm:px-2 py-0.5 rounded-lg font-display tabular-nums shrink-0 ${
                              keuanganTab === 'verifikasi'
                                ? 'bg-white text-[#0B1B59]'
                                : 'bg-amber-200 text-amber-900'
                            }`}
                          >
                            {pendingCounts.pay}
                          </span>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setKeuanganTab('tunai')}
                        className={`min-h-[44px] px-2.5 sm:px-4 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          keuanganTab === 'tunai'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Catat Tunai
                      </button>
                      <button
                        type="button"
                        onClick={() => setKeuanganTab('tagihan')}
                        className={`min-h-[44px] px-2.5 sm:px-4 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          keuanganTab === 'tagihan'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Tagihan Bulanan
                      </button>
                      <button
                        type="button"
                        onClick={() => setKeuanganTab('riwayat')}
                        className={`min-h-[44px] px-2.5 sm:px-4 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          keuanganTab === 'riwayat'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Riwayat Bayar
                      </button>
                    </div>

                    {(keuanganTab === 'verifikasi' || keuanganTab === 'tunai') && (
                      <PembayaranPage
                        activeTab={keuanganTab}
                        onTabChange={(t) => setKeuanganTab(t)}
                        hideTabs
                        pembayarans={pembayarans}
                        tagihans={tagihans}
                        penghunis={penghunis}
                        onRefresh={loadData}
                      />
                    )}
                    {keuanganTab === 'tagihan' && (
                      <TagihanPage
                        tagihans={tagihans}
                        sewas={sewas}
                        pembayarans={pembayarans}
                        onRefresh={loadData}
                      />
                    )}
                    {keuanganTab === 'riwayat' && (
                      <RiwayatPembayaranPage pembayarans={pembayarans} penghunis={penghunis} />
                    )}
                  </div>
                )}

                {section === 'kerusakan' && (
                  <KerusakanOwnerPage laporans={laporans} onRefresh={loadData} />
                )}

                {section === 'laporan_profil' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit">
                      <button
                        type="button"
                        onClick={() => setLaporanTab('laporan')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          laporanTab === 'laporan'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Rekap Laporan
                      </button>
                      <button
                        type="button"
                        onClick={() => setLaporanTab('profil')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          laporanTab === 'profil'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Profil & Kata Sandi
                      </button>
                    </div>
                    {laporanTab === 'laporan' ? (
                      <LaporanOperasionalPage
                        kamars={kamars}
                        penghunis={penghunis}
                        sewas={sewas}
                        tagihans={tagihans}
                        pembayarans={pembayarans}
                        laporans={laporans}
                      />
                    ) : (
                      <ProfilOwnerPage profile={ownerProfile} onRefresh={onRefreshProfile} />
                    )}
                  </div>
                )}
              </>
            )}
          </main>
        </div>
      </div>

      {/* Mobile Bottom Navigation — Deep Navy UI Kit Dock */}
      <nav
        aria-label="Navigasi Cepat Pemilik"
        className="lg:hidden fixed bottom-0 inset-x-0 bg-[#0B1B59] border-t border-white/10 grid grid-cols-5 items-center min-h-[62px] py-1.5 px-1.5 z-30 shadow-[0_-8px_24px_-12px_rgba(11,27,89,0.4)]"
      >
        {[
          { id: 'dashboard', short: 'Beranda', icon: LayoutDashboard, badge: 0 },
          { id: 'keuangan', short: 'Uang', icon: CreditCard, badge: pendingCounts.pay },
          { id: 'kamar_sewa', short: 'Kamar', icon: BedDouble, badge: 0 },
          { id: 'penghuni_kode', short: 'Penghuni', icon: Users, badge: 0 },
          { id: 'kerusakan', short: 'Keluhan', icon: Wrench, badge: pendingCounts.dmg },
        ].map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelectNav(item.id)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center px-0.5 py-1 text-[10px] sm:text-[11px] leading-tight font-bold rounded-xl transition-colors ${
                active ? 'text-white bg-white/15' : 'text-blue-200/75 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5 shrink-0" />
              <span className="truncate max-w-full">{item.short}</span>
              {item.badge > 0 && (
                <span className="absolute top-1 right-1.5 sm:right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#147AD6] text-white text-[10px] font-display font-bold tabular-nums flex items-center justify-center border border-[#0B1B59]">
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <HelpGuideModal
        open={helpOpen}
        title="Panduan Mudah Pemilik Kos"
        intro="Menu telah diringkas menjadi 6 bagian agar mudah diingat. Berikut langkah-langkah utamanya:"
        items={OWNER_GUIDE_ITEMS}
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}
