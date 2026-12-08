import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BedDouble,
  CreditCard,
  Eye,
  HelpCircle,
  Home,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Plus,
  Receipt,
  Save,
  Upload,
  Wrench,
} from 'lucide-react';
import {
  changeMyPassword,
  fetchTenantPortalData,
  submitDamageReport,
  submitTransferPayment,
  updatePenghuni,
} from '../../services/kosService';
import { uploadImageFile } from '../../services/uploadService';
import { formatRupiah, formatTanggal, todayIsoDate } from '../../types/kos';
import {
  ConfirmModal,
  EmptyState,
  HelpGuideModal,
  Modal,
  ProtectedImage,
  SidebarHelpBox,
  StatusLabel,
  StepProgress,
  TableSkeleton,
  useToast,
} from '../common/UIPrimitives';

const TENANT_NAV = [
  { id: 'dashboard', label: 'Beranda Saya', shortLabel: 'Beranda', icon: LayoutDashboard },
  { id: 'tagihan', label: 'Tagihan & Riwayat', shortLabel: 'Tagihan', icon: Receipt },
  { id: 'pembayaran', label: 'Bayar Transfer', shortLabel: 'Bayar', icon: CreditCard },
  { id: 'kerusakan', label: 'Lapor Rusak', shortLabel: 'Lapor', icon: Wrench },
  { id: 'kamar_profil', label: 'Kamar & Profil', shortLabel: 'Kamar', icon: BedDouble },
];

const TENANT_GUIDE_ITEMS = [
  {
    step: '1',
    title: 'Melihat Tagihan & Riwayat Bayar',
    description:
      'Tekan menu "Tagihan & Riwayat". Di tab Tagihan Bulanan Anda bisa melihat sisa bayar, dan di tab Riwayat Bayar Anda bisa memeriksa status transfer sebelumnya.',
  },
  {
    step: '2',
    title: 'Cara Membayar Sewa (Bisa Penuh atau Dicicil)',
    description:
      'Tekan menu "Bayar Transfer", pilih tagihan bulan yang ingin dibayar, ketik nominal transfer, lalu unggah foto bukti transfer dari galeri atau kamera HP.',
  },
  {
    step: '3',
    title: 'Melaporkan Kerusakan Kamar',
    description:
      'Jika ada keran bocor, AC bermasalah, atau lampu mati, buka "Lapor Rusak", tekan "Buat Laporan Baru", isi keluhan, dan lampirkan foto jika ada.',
  },
];

export function TenantPortal({
  penghuni,
  akun,
  isOwnerPreview = false,
  onExitPreview,
  onSignOut,
  onRefreshIdentity,
}) {
  const { showToast } = useToast();
  const [section, setSection] = useState('dashboard');
  const [tagihanTab, setTagihanTab] = useState('tagihan');
  const [kamarProfilTab, setKamarProfilTab] = useState('kamar');
  const [helpOpen, setHelpOpen] = useState(false);
  const [loading, setLoading] = useState(true);

  const [kamars, setKamars] = useState([]);
  const [sewas, setSewas] = useState([]);
  const [tagihans, setTagihans] = useState([]);
  const [pembayarans, setPembayarans] = useState([]);
  const [laporans, setLaporans] = useState([]);

  // Profile & password form state
  const [namaPenghuni, setNamaPenghuni] = useState(penghuni.namaPenghuni);
  const [noTelepon, setNoTelepon] = useState(penghuni.noTelepon);
  const [alamat, setAlamat] = useState(penghuni.alamat);
  const [savingProfile, setSavingProfile] = useState(false);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  // Payment submission state
  const [selectedBillId, setSelectedBillId] = useState('');
  const [nominalBayar, setNominalBayar] = useState('');
  const [tanggalBayar, setTanggalBayar] = useState(todayIsoDate());
  const [buktiFile, setBuktiFile] = useState(null);
  const [confirmPayOpen, setConfirmPayOpen] = useState(false);
  const [submittingPay, setSubmittingPay] = useState(false);

  // History detail modal
  const [detailPayment, setDetailPayment] = useState(null);

  // Damage report form state
  const [reportModalOpen, setReportModalOpen] = useState(false);
  const [judulKerusakan, setJudulKerusakan] = useState('');
  const [deskripsiKerusakan, setDeskripsiKerusakan] = useState('');
  const [fotoKerusakanFile, setFotoKerusakanFile] = useState(null);
  const [submittingReport, setSubmittingReport] = useState(false);
  const [detailLaporan, setDetailLaporan] = useState(null);

  const formattedToday = useMemo(() => {
    return new Date().toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, []);

  const loadData = useCallback(async () => {
    try {
      const data = await fetchTenantPortalData(penghuni.idPenghuni);
      setKamars(data.kamars);
      setSewas(data.sewas);
      setTagihans(
        [...data.tagihans].sort((a, b) => b.tanggalTagihan.localeCompare(a.tanggalTagihan))
      );
      setPembayarans(
        [...data.pembayarans].sort((a, b) => b.tanggalPembayaran.localeCompare(a.tanggalPembayaran))
      );
      setLaporans(
        [...data.laporans].sort((a, b) => b.tanggalLaporan.localeCompare(a.tanggalLaporan))
      );
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memuat data penghuni.');
    } finally {
      setLoading(false);
    }
  }, [penghuni.idPenghuni, showToast]);

  useEffect(() => {
    setNamaPenghuni(penghuni.namaPenghuni);
    setNoTelepon(penghuni.noTelepon);
    setAlamat(penghuni.alamat);
    loadData();
  }, [penghuni, loadData]);

  const activeSewa = useMemo(
    () => sewas.find((s) => s.statusSewa === 'aktif') || null,
    [sewas]
  );
  const activeKamar = kamars[0] || null;
  const unpaidBills = useMemo(
    () => tagihans.filter((t) => t.statusTagihan !== 'lunas' && t.sisaTagihan > 0),
    [tagihans]
  );

  useEffect(() => {
    if (unpaidBills.length > 0 && (!selectedBillId || !unpaidBills.some((b) => b.idTagihan === selectedBillId))) {
      setSelectedBillId(unpaidBills[0].idTagihan);
      setNominalBayar(String(unpaidBills[0].sisaTagihan));
    }
  }, [unpaidBills, selectedBillId]);

  const chosenBill = useMemo(
    () => unpaidBills.find((b) => b.idTagihan === selectedBillId) || null,
    [unpaidBills, selectedBillId]
  );

  const paymentStep = useMemo(() => {
    if (!chosenBill) return 1;
    if (!nominalBayar || Number(nominalBayar) <= 0) return 2;
    if (!buktiFile) return 3;
    return 4;
  }, [chosenBill, nominalBayar, buktiFile]);

  const summary = useMemo(() => {
    const totalTagihan = tagihans.reduce((s, t) => s + t.nominal, 0);
    const totalDiterima = tagihans.reduce((s, t) => s + t.totalDibayar, 0);
    const totalSisa = tagihans.reduce((s, t) => s + t.sisaTagihan, 0);
    const lastPayment = pembayarans[0] || null;
    const openReports = laporans.filter((l) => l.statusPenanganan !== 'selesai').length;
    return { totalTagihan, totalDiterima, totalSisa, lastPayment, openReports };
  }, [tagihans, pembayarans, laporans]);

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await updatePenghuni(
        penghuni.idPenghuni,
        { namaPenghuni, noTelepon, alamat },
        false
      );
      showToast('success', 'Profil pribadi Anda berhasil disimpan.');
      await onRefreshIdentity();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (isOwnerPreview) return;
    if (!currentPass) {
      showToast('error', 'Ketik kata sandi lama Anda terlebih dahulu.');
      return;
    }
    if (newPass.length < 6) {
      showToast('error', 'Kata sandi baru minimal 6 huruf atau angka.');
      return;
    }
    if (newPass !== confirmPass) {
      showToast('error', 'Ketikan ulang kata sandi baru belum sama.');
      return;
    }

    setSavingPass(true);
    try {
      await changeMyPassword(currentPass, newPass);
      showToast('success', 'Kata sandi akun Anda berhasil diperbarui.');
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setSavingPass(false);
    }
  };

  const handleSubmitPayment = async () => {
    if (!chosenBill || !buktiFile) return;
    const num = Number(nominalBayar);
    if (Number.isNaN(num) || num <= 0 || num > chosenBill.sisaTagihan) {
      showToast('error', 'Nominal melebihi sisa tagihan atau tidak valid.');
      return;
    }

    setSubmittingPay(true);
    try {
      const buktiUrl = await uploadImageFile('bukti-pembayaran', buktiFile);
      await submitTransferPayment({
        idTagihan: chosenBill.idTagihan,
        nominalPembayaran: num,
        buktiPembayaran: buktiUrl,
        tanggalPembayaran: tanggalBayar,
      });
      showToast('success', 'Bukti transfer berhasil dikirim. Menunggu pemeriksaan pemilik kos.');
      setConfirmPayOpen(false);
      setBuktiFile(null);
      setSelectedBillId('');
      await loadData();
      setTagihanTab('riwayat');
      setSection('tagihan');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengirim pembayaran.');
    } finally {
      setSubmittingPay(false);
    }
  };

  const handleSubmitDamage = async (e) => {
    e.preventDefault();
    if (!activeSewa) {
      showToast('error', 'Anda belum memiliki kontrak sewa kamar aktif.');
      return;
    }
    if (judulKerusakan.trim().length < 3 || deskripsiKerusakan.trim().length < 5) {
      showToast('error', 'Judul dan penjelasan kerusakan wajib diisi.');
      return;
    }

    setSubmittingReport(true);
    try {
      let fotoUrl = null;
      if (fotoKerusakanFile) {
        fotoUrl = await uploadImageFile('foto-kerusakan', fotoKerusakanFile);
      }
      await submitDamageReport({
        idSewa: activeSewa.idSewa,
        judulLaporan: judulKerusakan,
        deskripsi: deskripsiKerusakan,
        fotoKerusakan: fotoUrl,
        tanggalLaporan: todayIsoDate(),
      });
      showToast('success', 'Laporan kerusakan berhasil dikirim ke pemilik kos.');
      setReportModalOpen(false);
      setJudulKerusakan('');
      setDeskripsiKerusakan('');
      setFotoKerusakanFile(null);
      await loadData();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengirim laporan kerusakan.');
    } finally {
      setSubmittingReport(false);
    }
  };

  const openPayBill = (bill) => {
    setSelectedBillId(bill.idTagihan);
    setNominalBayar(String(bill.sisaTagihan));
    setSection('pembayaran');
  };

  const goTagihan = (sub = 'tagihan') => {
    setTagihanTab(sub);
    setSection('tagihan');
  };

  const goKamarProfil = (sub = 'kamar') => {
    setKamarProfilTab(sub);
    setSection('kamar_profil');
  };

  const activeNavLabel = TENANT_NAV.find((n) => n.id === section)?.label || 'Beranda Saya';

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
              Portal Penghuni Kos
            </p>
            {TENANT_NAV.map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              const badgeCount = item.id === 'tagihan' ? unpaidBills.length : 0;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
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
              description="Lihat panduan cara bayar sewa dan lapor kerusakan kamar."
              buttonLabel="Buka Panduan"
              onOpenHelp={() => setHelpOpen(true)}
            />
            {isOwnerPreview && onExitPreview && (
              <button
                type="button"
                onClick={onExitPreview}
                className="w-full min-h-[44px] flex items-center justify-center gap-2 px-3 py-2 text-sm font-bold text-[#0B1B59] bg-[#EEF4FC] hover:bg-blue-100 rounded-xl"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Kembali ke Mode Pemilik</span>
              </button>
            )}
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

        {/* Main Content */}
        <div className="flex-1 flex flex-col min-w-0 bg-white">
          <header className="h-14 sm:h-20 bg-white/95 backdrop-blur-md border-b border-slate-100 px-3.5 sm:px-8 flex items-center justify-between gap-2.5 sticky top-0 z-20">
            <div className="flex items-center gap-2 min-w-0">
              <div className="h-7 overflow-hidden flex items-center lg:hidden shrink-0">
                <img
                  src="/assets/aistudio/KOSTLY_Home_Comfort_Logo_4bf07415.png"
                  alt="KOSTLY"
                  className="h-[52px] w-auto object-contain"
                />
              </div>
              <span className="text-slate-300 lg:hidden shrink-0" aria-hidden="true">
                /
              </span>
              <div className="flex items-center gap-2 text-base truncate">
                <span className="text-slate-500 hidden sm:inline">Penghuni Kos</span>
                <span className="text-slate-300 hidden sm:inline">/</span>
                <span className="font-bold text-slate-900 truncate text-sm sm:text-base">
                  {activeNavLabel}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isOwnerPreview && onExitPreview && (
                <button
                  type="button"
                  onClick={onExitPreview}
                  className="min-h-[38px] px-3 py-1.5 text-xs font-bold bg-[#EEF4FC] text-[#0B1B59] rounded-xl hover:bg-blue-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span className="sm:hidden">Kembali</span>
                  <span className="hidden sm:inline">Kembali ke Pemilik</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => setHelpOpen(true)}
                className="lg:hidden min-h-[38px] px-2.5 sm:px-3 py-1.5 text-xs font-bold text-[#0B1B59] bg-[#EEF4FC] rounded-xl inline-flex items-center gap-1 whitespace-nowrap"
              >
                <HelpCircle className="w-4 h-4" />
                <span>Panduan</span>
              </button>
              <button
                type="button"
                onClick={() => goKamarProfil('profil')}
                className="text-right hidden sm:block px-3.5 py-1.5 rounded-xl bg-[#EEF4FC] hover:bg-blue-100/80 transition-colors"
              >
                <p className="text-sm font-bold text-[#0B1B59] truncate max-w-[160px]">
                  {penghuni.namaPenghuni}
                </p>
                <p className="text-xs font-medium text-[#147AD6]">
                  {activeSewa ? `Kamar ${activeSewa.nomorKamar}` : 'Penghuni Kos'}
                </p>
              </button>
              {!isOwnerPreview && (
                <button
                  type="button"
                  onClick={onSignOut}
                  className="lg:hidden min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-600 hover:text-red-700 hover:bg-red-50"
                  aria-label="Keluar"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              )}
            </div>
          </header>

          <main className="flex-1 p-3.5 sm:p-8 max-w-[1260px] w-full mx-auto">
            {loading ? (
              <TableSkeleton rows={5} />
            ) : (
              <>
                {section === 'dashboard' && (
                  <div className="space-y-6">
                    {/* Deep Navy Tenant Summary Banner */}
                    <section className="relative overflow-hidden rounded-3xl bg-[#0B1B59] text-white p-5 sm:p-7 shadow-[0_18px_40px_-20px_rgba(11,27,89,0.55)] space-y-5">
                      <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#147AD6]/25 pointer-events-none" />
                      <div className="absolute right-16 -bottom-16 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />

                      <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                        <div className="space-y-1.5 min-w-0">
                          <p className="text-xs sm:text-sm font-medium text-blue-200">
                            {activeSewa
                              ? `Kamar ${activeSewa.nomorKamar} · ${formattedToday}`
                              : formattedToday}
                          </p>
                          <p className="text-sm font-semibold text-blue-100">
                            Halo, {penghuni.namaPenghuni} · Sisa Tagihan Saat Ini
                          </p>
                          <h1 className="text-2xl sm:text-4xl font-bold font-display tabular-nums tracking-tight">
                            {unpaidBills.length > 0
                              ? formatRupiah(summary.totalSisa)
                              : 'Semua Lunas'}
                          </h1>
                        </div>

                        <div className="relative shrink-0 w-full sm:w-auto">
                          {unpaidBills.length > 0 ? (
                            <button
                              type="button"
                              onClick={() => openPayBill(unpaidBills[0])}
                              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-sm font-bold bg-[#147AD6] text-white rounded-xl hover:bg-[#1987EB] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shadow-sm"
                            >
                              <span>Bayar Tagihan Sekarang</span>
                              <ArrowRight className="w-4 h-4 shrink-0" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => goKamarProfil('kamar')}
                              className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-sm font-bold bg-[#147AD6] text-white rounded-xl hover:bg-[#1987EB] transition-colors sm:whitespace-nowrap shadow-sm"
                            >
                              Lihat Info Kamar
                            </button>
                          )}
                        </div>
                      </div>

                      <div className="relative pt-4 border-t border-white/15 grid grid-cols-3 gap-2 sm:gap-4">
                        <button
                          type="button"
                          onClick={() => goKamarProfil('kamar')}
                          className="text-left hover:bg-white/10 rounded-xl p-2 -m-1 transition-colors"
                        >
                          <p className="text-[11px] sm:text-xs text-blue-200">Kamar Anda</p>
                          <p className="text-sm sm:text-lg font-bold font-display tabular-nums mt-0.5 truncate">
                            {activeSewa ? `Kamar ${activeSewa.nomorKamar}` : 'Belum Ada'}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => goTagihan('riwayat')}
                          className="text-left hover:bg-white/10 rounded-xl p-2 -m-1 transition-colors"
                        >
                          <p className="text-[11px] sm:text-xs text-blue-200">Sudah Diterima</p>
                          <p className="text-sm sm:text-lg font-bold font-display tabular-nums mt-0.5 truncate">
                            {formatRupiah(summary.totalDiterima)}
                          </p>
                        </button>
                        <button
                          type="button"
                          onClick={() => setSection('kerusakan')}
                          className="text-left hover:bg-white/10 rounded-xl p-2 -m-1 transition-colors"
                        >
                          <p className="text-[11px] sm:text-xs text-blue-200">Keluhan Aktif</p>
                          <p className="text-sm sm:text-lg font-bold font-display tabular-nums mt-0.5">
                            {summary.openReports} Laporan
                          </p>
                        </button>
                      </div>
                    </section>

                    {/* Clean Operation Grid (UI Kit Style) */}
                    <section className="space-y-3">
                      <h2 className="text-base sm:text-lg font-bold text-[#0B1B59]">Menu Cepat</h2>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-3.5">
                        <button
                          type="button"
                          onClick={() => setSection('pembayaran')}
                          className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-4 text-center flex flex-col items-center justify-center gap-2.5 min-h-[110px] transition-colors"
                        >
                          <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0B1B59] flex items-center justify-center">
                            <CreditCard className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">Kirim Transfer</p>
                            <p className="text-xs text-slate-500 mt-0.5">Unggah bukti bayar</p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => goTagihan('tagihan')}
                          className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-4 text-center flex flex-col items-center justify-center gap-2.5 min-h-[110px] transition-colors"
                        >
                          <div className="w-11 h-11 rounded-2xl bg-[#E8F4FD] text-[#147AD6] flex items-center justify-center">
                            <Receipt className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">Tagihan & Riwayat</p>
                            <p className="text-xs text-amber-700 font-semibold tabular-nums mt-0.5">
                              {unpaidBills.length} belum lunas
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => setSection('kerusakan')}
                          className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-4 text-center flex flex-col items-center justify-center gap-2.5 min-h-[110px] transition-colors"
                        >
                          <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0B1B59] flex items-center justify-center">
                            <Wrench className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">Lapor Kerusakan</p>
                            <p className="text-xs text-slate-500 tabular-nums mt-0.5">
                              {summary.openReports} keluhan aktif
                            </p>
                          </div>
                        </button>

                        <button
                          type="button"
                          onClick={() => goKamarProfil('kamar')}
                          className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-4 text-center flex flex-col items-center justify-center gap-2.5 min-h-[110px] transition-colors"
                        >
                          <div className="w-11 h-11 rounded-2xl bg-[#E8F4FD] text-[#147AD6] flex items-center justify-center">
                            <BedDouble className="w-5 h-5" />
                          </div>
                          <div>
                            <p className="text-sm font-bold text-slate-900">Kamar & Profil</p>
                            <p className="text-xs text-slate-500 mt-0.5">Info kamar & sandi</p>
                          </div>
                        </button>
                      </div>
                    </section>

                    {/* Active Bills & Tenant Profile Summary */}
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                      <div className="lg:col-span-7 bg-white border border-slate-200/80 rounded-3xl p-5 sm:p-6 space-y-4">
                        <div className="flex items-center justify-between">
                          <h2 className="text-lg font-bold text-[#0B1B59]">
                            Tagihan yang Belum Lunas
                          </h2>
                          <button
                            type="button"
                            onClick={() => goTagihan('tagihan')}
                            className="text-sm font-bold text-[#147AD6] hover:text-[#0B1B59] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
                          >
                            <span>Lihat Semua</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                        </div>

                        {unpaidBills.length === 0 ? (
                          <p className="text-[15px] text-slate-600 py-4 border-t border-slate-100">
                            Tidak ada tagihan yang perlu dibayar saat ini.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-100 border-t border-slate-100">
                            {unpaidBills.slice(0, 3).map((b) => (
                              <div
                                key={b.idTagihan}
                                className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                              >
                                <div className="min-w-0">
                                  <p className="text-base font-bold text-slate-900 font-display tabular-nums">
                                    Bulan {b.periodeTagihan}
                                  </p>
                                  <p className="text-sm text-slate-600 tabular-nums">
                                    Batas bayar {formatTanggal(b.tanggalJatuhTempo)} · Sisa{' '}
                                    <strong className="text-[#0B1B59]">
                                      {formatRupiah(b.sisaTagihan)}
                                    </strong>
                                  </p>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => openPayBill(b)}
                                  className="w-full sm:w-auto min-h-[42px] px-4 py-2 text-sm font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] whitespace-nowrap shrink-0 transition-colors"
                                >
                                  Bayar Sekarang
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      <div className="lg:col-span-5 space-y-5">
                        {/* Navy-Header Tenant Profile Card */}
                        <div className="bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-sm">
                          <div className="relative z-0 h-20 bg-[#0B1B59] p-4 flex justify-end items-start">
                            <div className="w-9 h-9 rounded-xl bg-white/15 text-white flex items-center justify-center">
                              <Home className="w-5 h-5" />
                            </div>
                          </div>
                          <div className="relative z-10 px-6 pb-5 -mt-8 space-y-4">
                            <div className="flex items-start gap-3.5">
                              <div className="w-15 h-15 rounded-2xl bg-[#147AD6] border-4 border-white text-white flex items-center justify-center text-xl font-bold shadow-sm shrink-0">
                                {penghuni.namaPenghuni.charAt(0).toUpperCase()}
                              </div>
                              <div className="min-w-0 pt-9">
                                <h2 className="text-base font-bold text-slate-900 truncate">
                                  {penghuni.namaPenghuni}
                                </h2>
                                <p className="text-xs text-slate-600 truncate">
                                  {activeSewa ? `Kamar ${activeSewa.nomorKamar}` : 'Penghuni Kos'}
                                </p>
                              </div>
                            </div>

                            <div className="space-y-2.5 text-sm">
                              <div className="p-3.5 rounded-2xl bg-[#EEF4FC] border border-blue-200/70 flex flex-wrap items-center justify-between gap-2">
                                <div>
                                  <p className="text-xs font-semibold text-[#0B1B59]">
                                    Pembayaran Terakhir
                                  </p>
                                  <p className="font-display font-bold text-slate-900 tabular-nums mt-0.5">
                                    {summary.lastPayment
                                      ? formatRupiah(summary.lastPayment.nominalPembayaran)
                                      : 'Belum ada pembayaran'}
                                  </p>
                                </div>
                                {summary.lastPayment && (
                                  <StatusLabel
                                    tone={
                                      summary.lastPayment.statusVerifikasi === 'diterima'
                                        ? 'success'
                                        : summary.lastPayment.statusVerifikasi === 'menunggu'
                                        ? 'warning'
                                        : 'danger'
                                    }
                                    label={
                                      summary.lastPayment.statusVerifikasi === 'diterima'
                                        ? 'Diterima'
                                        : summary.lastPayment.statusVerifikasi === 'menunggu'
                                        ? 'Menunggu'
                                        : 'Ditolak'
                                    }
                                  />
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => goKamarProfil('profil')}
                                className="w-full min-h-[42px] px-4 py-2 text-sm font-bold text-[#0B1B59] bg-[#F2F6FB] hover:bg-slate-200/70 rounded-xl transition-colors"
                              >
                                Ubah Profil & Kata Sandi
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {section === 'tagihan' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit">
                      <button
                        type="button"
                        onClick={() => setTagihanTab('tagihan')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          tagihanTab === 'tagihan'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Tagihan Bulanan ({tagihans.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setTagihanTab('riwayat')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          tagihanTab === 'riwayat'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Riwayat Bayar ({pembayarans.length})
                      </button>
                    </div>

                    {tagihanTab === 'tagihan' ? (
                      <div className="space-y-4">
                        <div>
                          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                            Tagihan Bulanan Saya
                          </h1>
                          <p className="text-[15px] text-slate-600 mt-1">
                            Daftar tagihan sewa kamar per bulan, jumlah yang sudah masuk, dan sisa bayar Anda.
                          </p>
                        </div>

                        {tagihans.length === 0 ? (
                          <EmptyState
                            title="Belum ada tagihan"
                            description="Tagihan sewa bulanan akan muncul di sini setelah dibuat oleh pemilik kos."
                          />
                        ) : (
                          <>
                            {/* Mobile Card List */}
                            <div className="md:hidden space-y-3">
                              {tagihans.map((t) => (
                                <div
                                  key={t.idTagihan}
                                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div>
                                      <p className="text-base font-bold text-slate-900 font-display tabular-nums">
                                        Bulan {t.periodeTagihan}
                                      </p>
                                      <p className="text-xs font-display tabular-nums text-slate-600">
                                        Batas bayar {formatTanggal(t.tanggalJatuhTempo)}
                                      </p>
                                    </div>
                                    <StatusLabel
                                      tone={
                                        t.statusTagihan === 'lunas'
                                          ? 'success'
                                          : t.statusTagihan === 'menunggu_verifikasi'
                                          ? 'warning'
                                          : t.statusTagihan === 'terlambat'
                                          ? 'danger'
                                          : 'neutral'
                                      }
                                      label={
                                        t.statusTagihan === 'lunas'
                                          ? 'Lunas'
                                          : t.statusTagihan === 'menunggu_verifikasi'
                                          ? 'Menunggu Dicek'
                                          : t.statusTagihan === 'terlambat'
                                          ? 'Terlambat'
                                          : 'Belum Dibayar'
                                      }
                                    />
                                  </div>
                                  <div className="space-y-1.5 text-sm pt-2.5 border-t border-slate-100">
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-slate-500">Total Tagihan</span>
                                      <span className="font-display tabular-nums font-semibold text-slate-900">
                                        {formatRupiah(t.nominal)}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                      <span className="text-slate-500">Sudah Masuk</span>
                                      <span className="font-display tabular-nums font-semibold text-emerald-700">
                                        {formatRupiah(t.totalDibayar)}
                                      </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                                      <span className="font-semibold text-slate-700">Sisa Bayar</span>
                                      <span className="font-display tabular-nums font-bold text-slate-900">
                                        {formatRupiah(t.sisaTagihan)}
                                      </span>
                                    </div>
                                  </div>
                                  {t.sisaTagihan > 0 && t.statusTagihan !== 'lunas' && (
                                    <button
                                      type="button"
                                      onClick={() => openPayBill(t)}
                                      className="w-full min-h-[44px] px-4 py-2 text-sm font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442]"
                                    >
                                      Bayar Tagihan Ini
                                    </button>
                                  )}
                                </div>
                              ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                  <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-700">
                                      <th className="py-3.5 px-5">Bulan</th>
                                      <th className="py-3.5 px-5">Batas Bayar</th>
                                      <th className="py-3.5 px-5 text-right">Total Tagihan</th>
                                      <th className="py-3.5 px-5 text-right">Sudah Masuk</th>
                                      <th className="py-3.5 px-5 text-right">Sisa Bayar</th>
                                      <th className="py-3.5 px-5">Status</th>
                                      <th className="py-3.5 px-5 text-right">Pilihan</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 text-[15px]">
                                    {tagihans.map((t) => (
                                      <tr key={t.idTagihan} className="hover:bg-slate-50/70">
                                        <td className="py-4 px-5 font-display tabular-nums font-bold text-slate-900">
                                          {t.periodeTagihan}
                                        </td>
                                        <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-700">
                                          {formatTanggal(t.tanggalJatuhTempo)}
                                        </td>
                                        <td className="py-4 px-5 text-right font-display tabular-nums text-slate-900">
                                          {formatRupiah(t.nominal)}
                                        </td>
                                        <td className="py-4 px-5 text-right font-display tabular-nums text-emerald-700 font-semibold">
                                          {formatRupiah(t.totalDibayar)}
                                        </td>
                                        <td className="py-4 px-5 text-right font-display tabular-nums font-bold text-slate-900">
                                          {formatRupiah(t.sisaTagihan)}
                                        </td>
                                        <td className="py-4 px-5">
                                          <StatusLabel
                                            tone={
                                              t.statusTagihan === 'lunas'
                                                ? 'success'
                                                : t.statusTagihan === 'menunggu_verifikasi'
                                                ? 'warning'
                                                : t.statusTagihan === 'terlambat'
                                                ? 'danger'
                                                : 'neutral'
                                            }
                                            label={
                                              t.statusTagihan === 'lunas'
                                                ? 'Lunas'
                                                : t.statusTagihan === 'menunggu_verifikasi'
                                                ? 'Menunggu Dicek'
                                                : t.statusTagihan === 'terlambat'
                                                ? 'Terlambat'
                                                : 'Belum Dibayar'
                                            }
                                          />
                                        </td>
                                        <td className="py-4 px-5 text-right">
                                          {t.sisaTagihan > 0 && t.statusTagihan !== 'lunas' ? (
                                            <button
                                              type="button"
                                              onClick={() => openPayBill(t)}
                                              className="min-h-[40px] px-4 py-2 text-sm font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] whitespace-nowrap"
                                            >
                                              Bayar
                                            </button>
                                          ) : (
                                            <span className="text-sm text-emerald-700 font-bold">
                                              Lunas
                                            </span>
                                          )}
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        <div>
                          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                            Riwayat Pembayaran Saya
                          </h1>
                          <p className="text-[15px] text-slate-600 mt-1">
                            Semua pembayaran transfer maupun tunai milik Anda beserta status pemeriksaannya.
                          </p>
                        </div>

                        {pembayarans.length === 0 ? (
                          <EmptyState
                            title="Belum ada riwayat pembayaran"
                            description="Pembayaran yang Anda kirim atau bayar tunai ke pemilik kos akan muncul di sini."
                          />
                        ) : (
                          <>
                            {/* Mobile Card List */}
                            <div className="md:hidden space-y-3">
                              {pembayarans.map((p) => (
                                <div
                                  key={p.idPembayaran}
                                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div>
                                      <p className="text-base font-bold text-slate-900 font-display tabular-nums">
                                        Bulan {p.periodeTagihan}
                                      </p>
                                      <p className="text-xs text-slate-600">
                                        {p.metodePembayaran === 'transfer' ? 'Transfer Bank' : 'Tunai'} ·{' '}
                                        <span className="font-display tabular-nums">
                                          {formatTanggal(p.tanggalPembayaran)}
                                        </span>
                                      </p>
                                    </div>
                                    <StatusLabel
                                      tone={
                                        p.statusVerifikasi === 'diterima'
                                          ? 'success'
                                          : p.statusVerifikasi === 'menunggu'
                                          ? 'warning'
                                          : 'danger'
                                      }
                                      label={
                                        p.statusVerifikasi === 'diterima'
                                          ? 'Diterima'
                                          : p.statusVerifikasi === 'menunggu'
                                          ? 'Menunggu Dicek'
                                          : 'Ditolak'
                                      }
                                    />
                                  </div>
                                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                                    <span className="font-display tabular-nums font-bold text-slate-900 text-base">
                                      {formatRupiah(p.nominalPembayaran)}
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setDetailPayment(p)}
                                      className="min-h-[40px] px-3.5 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5"
                                    >
                                      <Eye className="w-4 h-4" />
                                      <span>Lihat Detail</span>
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>

                            {/* Desktop Table */}
                            <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                              <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                  <thead>
                                    <tr className="border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-700">
                                      <th className="py-3.5 px-5">Tanggal</th>
                                      <th className="py-3.5 px-5">Bulan</th>
                                      <th className="py-3.5 px-5">Cara Bayar</th>
                                      <th className="py-3.5 px-5 text-right">Nominal</th>
                                      <th className="py-3.5 px-5">Status</th>
                                      <th className="py-3.5 px-5 text-right">Pilihan</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 text-[15px]">
                                    {pembayarans.map((p) => (
                                      <tr key={p.idPembayaran} className="hover:bg-slate-50/70">
                                        <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-700">
                                          {formatTanggal(p.tanggalPembayaran)}
                                        </td>
                                        <td className="py-4 px-5 font-display tabular-nums font-semibold text-slate-900">
                                          {p.periodeTagihan}
                                        </td>
                                        <td className="py-4 px-5 text-slate-800">
                                          {p.metodePembayaran === 'transfer' ? 'Transfer Bank' : 'Tunai'}
                                        </td>
                                        <td className="py-4 px-5 text-right font-display tabular-nums font-bold text-slate-900">
                                          {formatRupiah(p.nominalPembayaran)}
                                        </td>
                                        <td className="py-4 px-5">
                                          <StatusLabel
                                            tone={
                                              p.statusVerifikasi === 'diterima'
                                                ? 'success'
                                                : p.statusVerifikasi === 'menunggu'
                                                ? 'warning'
                                                : 'danger'
                                            }
                                            label={
                                              p.statusVerifikasi === 'diterima'
                                                ? 'Diterima'
                                                : p.statusVerifikasi === 'menunggu'
                                                ? 'Menunggu Dicek'
                                                : 'Ditolak'
                                            }
                                          />
                                        </td>
                                        <td className="py-4 px-5 text-right">
                                          <button
                                            type="button"
                                            onClick={() => setDetailPayment(p)}
                                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                                          >
                                            <Eye className="w-4 h-4" />
                                            <span>Lihat Detail</span>
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {section === 'pembayaran' && (
                  <div className="space-y-6 max-w-2xl">
                    <div>
                      <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                        Kirim Bukti Transfer Pembayaran
                      </h1>
                      <p className="text-[15px] text-slate-600 mt-1">
                        Bisa bayar penuh atau dicicil sebagian. Unggah foto bukti transfer agar segera diperiksa pemilik kos.
                      </p>
                    </div>

                    {unpaidBills.length === 0 ? (
                      <EmptyState
                        title="Semua tagihan Anda sudah lunas"
                        description="Tidak ada tagihan yang perlu dibayar saat ini."
                      />
                    ) : (
                      <>
                        <StepProgress
                          currentStep={paymentStep}
                          steps={[
                            { title: '1. Pilih Tagihan', subtitle: 'Bulan yang dibayar' },
                            { title: '2. Isi Nominal', subtitle: 'Penuh atau cicil' },
                            { title: '3. Foto Bukti', subtitle: 'Pilih dari galeri' },
                            { title: '4. Kirim', subtitle: 'Dicek pemilik' },
                          ]}
                        />

                        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-5">
                          <div>
                            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                              1. Pilih Bulan Tagihan
                            </label>
                            <select
                              value={selectedBillId}
                              onChange={(e) => {
                                const id = e.target.value;
                                setSelectedBillId(id);
                                const found = unpaidBills.find((b) => b.idTagihan === id);
                                if (found) setNominalBayar(String(found.sisaTagihan));
                              }}
                              className="w-full min-h-[48px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                            >
                              {unpaidBills.map((b) => (
                                <option key={b.idTagihan} value={b.idTagihan}>
                                  Bulan {b.periodeTagihan} — Sisa {formatRupiah(b.sisaTagihan)}
                                </option>
                              ))}
                            </select>
                          </div>

                          {chosenBill && (
                            <>
                              <div className="p-4 rounded-2xl bg-[#EEF4FF] border border-blue-200/80 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                                <div>
                                  <span className="text-slate-600 text-xs">Total Tagihan</span>
                                  <p className="font-display tabular-nums font-bold text-slate-900 mt-0.5">
                                    {formatRupiah(chosenBill.nominal)}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-slate-600 text-xs">Sudah Masuk</span>
                                  <p className="font-display tabular-nums font-bold text-emerald-700 mt-0.5">
                                    {formatRupiah(chosenBill.totalDibayar)}
                                  </p>
                                </div>
                                <div>
                                  <span className="text-slate-600 text-xs">Sisa Bayar</span>
                                  <p className="font-display tabular-nums font-bold text-slate-900 mt-0.5">
                                    {formatRupiah(chosenBill.sisaTagihan)}
                                  </p>
                                </div>
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                <div>
                                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    2. Jumlah yang Ditransfer (Rp)
                                  </label>
                                  <input
                                    type="number"
                                    min={1}
                                    max={chosenBill.sisaTagihan}
                                    value={nominalBayar}
                                    onChange={(e) => setNominalBayar(e.target.value)}
                                    className="w-full min-h-[48px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                                    required
                                  />
                                  <p className="text-xs text-slate-500 mt-1">
                                    Maksimal {formatRupiah(chosenBill.sisaTagihan)}
                                  </p>
                                </div>

                                <div>
                                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                    Tanggal Transfer
                                  </label>
                                  <input
                                    type="date"
                                    value={tanggalBayar}
                                    onChange={(e) => setTanggalBayar(e.target.value)}
                                    className="w-full min-h-[48px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                                    required
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                  3. Foto Bukti Transfer (JPG / PNG / WEBP)
                                </label>
                                <label className="min-h-[84px] flex flex-col sm:flex-row items-center justify-center gap-2.5 border-2 border-dashed border-slate-300 rounded-2xl p-5 cursor-pointer hover:border-[#0B1B59] hover:bg-[#EEF4FF]/50 transition-colors text-center">
                                  <Upload className="w-6 h-6 text-[#0B1B59] shrink-0" />
                                  <span className="text-sm font-semibold text-slate-800">
                                    {buktiFile
                                      ? `File terpilih: ${buktiFile.name}`
                                      : 'Tekan di sini untuk memilih foto bukti transfer'}
                                  </span>
                                  <input
                                    type="file"
                                    accept="image/jpeg,image/png,image/webp"
                                    className="hidden"
                                    onChange={(e) => setBuktiFile(e.target.files?.[0] || null)}
                                  />
                                </label>
                              </div>

                              <div className="flex justify-end pt-2">
                                <button
                                  type="button"
                                  onClick={() => {
                                    const num = Number(nominalBayar);
                                    if (
                                      Number.isNaN(num) ||
                                      num <= 0 ||
                                      num > chosenBill.sisaTagihan
                                    ) {
                                      showToast(
                                        'error',
                                        `Jumlah harus antara Rp1 hingga ${formatRupiah(chosenBill.sisaTagihan)}.`
                                      );
                                      return;
                                    }
                                    if (!buktiFile) {
                                      showToast(
                                        'error',
                                        'Mohon pilih foto bukti transfer terlebih dahulu.'
                                      );
                                      return;
                                    }
                                    setConfirmPayOpen(true);
                                  }}
                                  className="w-full sm:w-auto min-h-[50px] px-6 py-3 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors"
                                >
                                  Kirim Bukti Pembayaran
                                </button>
                              </div>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                )}

                {section === 'kerusakan' && (
                  <div className="space-y-6">
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                      <div>
                        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                          Laporan Kerusakan Kamar
                        </h1>
                        <p className="text-[15px] text-slate-600 mt-1">
                          Kirim keluhan jika ada fasilitas kamar yang rusak agar segera diperbaiki pemilik kos.
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!activeSewa}
                        onClick={() => setReportModalOpen(true)}
                        className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0 disabled:opacity-50"
                      >
                        <Plus className="w-5 h-5" />
                        <span>Buat Laporan Baru</span>
                      </button>
                    </div>

                    {laporans.length === 0 ? (
                      <EmptyState
                        title="Belum ada laporan kerusakan"
                        description="Tekan tombol di bawah jika ada AC, keran air, lampu, atau pintu kamar yang perlu diperbaiki."
                        actionLabel={activeSewa ? 'Buat Laporan Baru' : undefined}
                        onAction={activeSewa ? () => setReportModalOpen(true) : undefined}
                      />
                    ) : (
                      <>
                        {/* Mobile Card List */}
                        <div className="md:hidden space-y-3">
                          {laporans.map((l) => (
                            <div
                              key={l.idLaporan}
                              className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="text-base font-bold text-slate-900">{l.judulLaporan}</p>
                                  <p className="text-xs font-display tabular-nums text-slate-500 mt-0.5">
                                    {formatTanggal(l.tanggalLaporan)}
                                  </p>
                                </div>
                                <StatusLabel
                                  tone={
                                    l.statusPenanganan === 'selesai'
                                      ? 'success'
                                      : l.statusPenanganan === 'diproses'
                                      ? 'neutral'
                                      : 'warning'
                                  }
                                  label={
                                    l.statusPenanganan === 'selesai'
                                      ? 'Sudah Selesai'
                                      : l.statusPenanganan === 'diproses'
                                      ? 'Sedang Diproses'
                                      : 'Menunggu'
                                  }
                                />
                              </div>
                              <p className="text-sm text-slate-700 line-clamp-2">{l.deskripsi}</p>
                              <button
                                type="button"
                                onClick={() => setDetailLaporan(l)}
                                className="w-full min-h-[42px] px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
                              >
                                <Eye className="w-4 h-4" />
                                <span>Lihat Detail</span>
                              </button>
                            </div>
                          ))}
                        </div>

                        {/* Desktop Table */}
                        <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
                          <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse">
                              <thead>
                                <tr className="border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-700">
                                  <th className="py-3.5 px-5">Tanggal Lapor</th>
                                  <th className="py-3.5 px-5">Judul Keluhan</th>
                                  <th className="py-3.5 px-5">Status</th>
                                  <th className="py-3.5 px-5 text-right">Pilihan</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-[15px]">
                                {laporans.map((l) => (
                                  <tr key={l.idLaporan} className="hover:bg-slate-50/70">
                                    <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-700">
                                      {formatTanggal(l.tanggalLaporan)}
                                    </td>
                                    <td className="py-4 px-5">
                                      <p className="font-bold text-slate-900">{l.judulLaporan}</p>
                                      <p className="text-sm text-slate-600 truncate max-w-md">
                                        {l.deskripsi}
                                      </p>
                                    </td>
                                    <td className="py-4 px-5">
                                      <StatusLabel
                                        tone={
                                          l.statusPenanganan === 'selesai'
                                            ? 'success'
                                            : l.statusPenanganan === 'diproses'
                                            ? 'neutral'
                                            : 'warning'
                                        }
                                        label={
                                          l.statusPenanganan === 'selesai'
                                            ? 'Sudah Selesai'
                                            : l.statusPenanganan === 'diproses'
                                            ? 'Sedang Diproses'
                                            : 'Menunggu'
                                        }
                                      />
                                    </td>
                                    <td className="py-4 px-5 text-right">
                                      <button
                                        type="button"
                                        onClick={() => setDetailLaporan(l)}
                                        className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                                      >
                                        <Eye className="w-4 h-4" />
                                        <span>Lihat Detail</span>
                                      </button>
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      </>
                    )}
                  </div>
                )}

                {section === 'kamar_profil' && (
                  <div className="space-y-6">
                    <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-100 rounded-2xl w-full sm:w-fit">
                      <button
                        type="button"
                        onClick={() => setKamarProfilTab('kamar')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          kamarProfilTab === 'kamar'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Kamar & Sewa
                      </button>
                      <button
                        type="button"
                        onClick={() => setKamarProfilTab('profil')}
                        className={`min-h-[44px] px-2.5 sm:px-5 py-2 text-xs sm:text-[15px] font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                          kamarProfilTab === 'profil'
                            ? 'bg-[#0B1B59] text-white shadow-sm'
                            : 'text-slate-700 hover:text-slate-900'
                        }`}
                      >
                        Profil & Kata Sandi
                      </button>
                    </div>

                    {kamarProfilTab === 'kamar' ? (
                      <div className="space-y-6">
                        <div>
                          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                            Informasi Kamar & Sewa Saya
                          </h1>
                          <p className="text-[15px] text-slate-600 mt-1">
                            Rincian fasilitas kamar yang Anda tempati dan tanggal masa kontrak sewa.
                          </p>
                        </div>

                        {!activeSewa ? (
                          <EmptyState
                            title="Belum ada kamar yang disewa"
                            description="Informasi kamar akan muncul setelah pemilik kos membuat kontrak sewa untuk Anda."
                          />
                        ) : (
                          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                            <div className="lg:col-span-7 bg-white border border-slate-200 rounded-3xl p-6 space-y-5">
                              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100">
                                <div>
                                  <p className="text-xs font-semibold text-slate-500">Nomor Kamar</p>
                                  <h2 className="text-2xl font-bold text-slate-900 font-display tabular-nums">
                                    Kamar {activeSewa.nomorKamar}
                                  </h2>
                                </div>
                                <div className="sm:text-right">
                                  <p className="text-xs font-semibold text-slate-500">
                                    Harga per Bulan
                                  </p>
                                  <p className="text-xl font-bold text-[#0B1B59] font-display tabular-nums">
                                    {formatRupiah(activeSewa.hargaSewa)}
                                  </p>
                                </div>
                              </div>

                              <div>
                                <p className="text-sm font-bold text-slate-700 mb-1">
                                  Fasilitas Kamar
                                </p>
                                <p className="text-[15px] text-slate-900 leading-relaxed">
                                  {activeKamar?.fasilitas || 'Sesuai perjanjian sewa kamar'}
                                </p>
                              </div>

                              <div>
                                <p className="text-sm font-bold text-slate-700 mb-1">Keterangan</p>
                                <p className="text-[15px] text-slate-700 leading-relaxed">
                                  {activeKamar?.deskripsi || '-'}
                                </p>
                              </div>
                            </div>

                            <div className="lg:col-span-5 bg-[#F8FAFC] border border-slate-200 rounded-3xl p-6 space-y-4">
                              <h3 className="text-lg font-bold text-slate-900">
                                Kontrak Sewa Aktif
                              </h3>
                              <dl className="space-y-3.5 text-[15px]">
                                <div className="flex flex-wrap justify-between items-center gap-2">
                                  <dt className="text-slate-600">Status Sewa</dt>
                                  <dd>
                                    <StatusLabel tone="success" label="Sedang Aktif" />
                                  </dd>
                                </div>
                                <div className="flex flex-wrap justify-between gap-2">
                                  <dt className="text-slate-600">Tanggal Mulai</dt>
                                  <dd className="font-display font-semibold text-slate-900 tabular-nums">
                                    {formatTanggal(activeSewa.tanggalMulai)}
                                  </dd>
                                </div>
                                <div className="flex flex-wrap justify-between gap-2">
                                  <dt className="text-slate-600">Tanggal Berakhir</dt>
                                  <dd className="font-display font-semibold text-slate-900 tabular-nums">
                                    {formatTanggal(activeSewa.tanggalAkhir)}
                                  </dd>
                                </div>
                                <div className="flex flex-wrap justify-between gap-2">
                                  <dt className="text-slate-600">Jatuh Tempo Bulanan</dt>
                                  <dd className="font-display tabular-nums font-semibold text-slate-900">
                                    Tiap tanggal {activeSewa.tanggalJatuhTempo}
                                  </dd>
                                </div>
                              </dl>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                        <div className="lg:col-span-7 space-y-4">
                          <div>
                            <h1 className="text-2xl font-bold text-slate-900 tracking-tight">
                              Profil Saya
                            </h1>
                            <p className="text-[15px] text-slate-600 mt-1">
                              Perbarui nama atau nomor HP Anda apabila ada perubahan.
                            </p>
                          </div>

                          <form
                            onSubmit={handleSaveProfile}
                            className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-4"
                          >
                            {akun && (
                              <div className="p-4 rounded-2xl bg-[#EEF4FF] border border-blue-200/80 flex flex-wrap items-center justify-between gap-2 text-sm">
                                <div className="min-w-0">
                                  <span className="text-slate-600 text-xs">Username Akun</span>
                                  <p className="font-display font-bold text-slate-900 break-all">
                                    {akun.username}
                                  </p>
                                </div>
                                <StatusLabel
                                  tone={akun.statusAkun === 'aktif' ? 'success' : 'warning'}
                                  label={
                                    akun.statusAkun === 'aktif'
                                      ? 'Akun Aktif'
                                      : akun.statusAkun === 'belum_aktif'
                                      ? 'Belum Aktivasi'
                                      : 'Nonaktif'
                                  }
                                />
                              </div>
                            )}

                            <div>
                              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Nama Lengkap
                              </label>
                              <input
                                type="text"
                                value={namaPenghuni}
                                onChange={(e) => setNamaPenghuni(e.target.value)}
                                className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                                required
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Nomor HP / WhatsApp
                              </label>
                              <input
                                type="text"
                                value={noTelepon}
                                onChange={(e) => setNoTelepon(e.target.value)}
                                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                                required
                              />
                            </div>

                            <div>
                              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Alamat Asal
                              </label>
                              <textarea
                                rows={3}
                                value={alamat}
                                onChange={(e) => setAlamat(e.target.value)}
                                className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                                required
                              />
                            </div>

                            <div className="flex justify-end pt-2">
                              <button
                                type="submit"
                                disabled={savingProfile || isOwnerPreview}
                                className="w-full sm:w-auto min-h-[48px] px-6 py-3 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] inline-flex items-center justify-center gap-2 disabled:opacity-60"
                              >
                                <Save className="w-4 h-4" />
                                <span>{savingProfile ? 'Menyimpan...' : 'Simpan Profil'}</span>
                              </button>
                            </div>
                          </form>
                        </div>

                        <div className="lg:col-span-5 space-y-4">
                          <div>
                            <h2 className="text-xl font-bold text-slate-900 tracking-tight">
                              Keamanan Kata Sandi
                            </h2>
                            <p className="text-[15px] text-slate-600 mt-1">
                              Ganti kata sandi akun penghuni kapan saja jika diperlukan.
                            </p>
                          </div>

                          <form
                            onSubmit={handleChangePassword}
                            className="bg-[#F8FAFC] border border-slate-200 rounded-3xl p-6 space-y-4"
                          >
                            {isOwnerPreview && (
                              <p className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-xl p-3">
                                Mode pratinjau pemilik aktif. Pengubahan kata sandi hanya bisa dilakukan saat login sebagai penghuni.
                              </p>
                            )}
                            <div>
                              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Kata Sandi Lama
                              </label>
                              <input
                                type="password"
                                value={currentPass}
                                onChange={(e) => setCurrentPass(e.target.value)}
                                placeholder="Ketik kata sandi saat ini"
                                disabled={isOwnerPreview}
                                className="w-full min-h-[46px] px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59] disabled:opacity-60"
                                required
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Kata Sandi Baru
                              </label>
                              <input
                                type="password"
                                value={newPass}
                                onChange={(e) => setNewPass(e.target.value)}
                                placeholder="Minimal 6 huruf atau angka"
                                disabled={isOwnerPreview}
                                className="w-full min-h-[46px] px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59] disabled:opacity-60"
                                required
                              />
                            </div>
                            <div>
                              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                                Ketik Ulang Kata Sandi Baru
                              </label>
                              <input
                                type="password"
                                value={confirmPass}
                                onChange={(e) => setConfirmPass(e.target.value)}
                                placeholder="Samakan kata sandi baru"
                                disabled={isOwnerPreview}
                                className="w-full min-h-[46px] px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59] disabled:opacity-60"
                                required
                              />
                            </div>
                            <button
                              type="submit"
                              disabled={savingPass || isOwnerPreview}
                              className="w-full min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
                            >
                              <KeyRound className="w-4 h-4" />
                              <span>{savingPass ? 'Memperbarui...' : 'Ubah Kata Sandi'}</span>
                            </button>
                          </form>
                        </div>
                      </div>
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
        aria-label="Navigasi Penghuni"
        className="lg:hidden fixed bottom-0 inset-x-0 bg-[#0B1B59] border-t border-white/10 grid grid-cols-5 items-center min-h-[62px] py-1.5 px-1.5 z-30 shadow-[0_-8px_24px_-12px_rgba(11,27,89,0.4)]"
      >
        {TENANT_NAV.map((item) => {
          const Icon = item.icon;
          const active = section === item.id;
          const badge = item.id === 'tagihan' ? unpaidBills.length : 0;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSection(item.id)}
              className={`relative min-h-[48px] flex flex-col items-center justify-center px-0.5 py-1 text-[10px] sm:text-[11px] leading-tight font-bold rounded-xl transition-colors ${
                active ? 'text-white bg-white/15' : 'text-blue-200/75 hover:text-white'
              }`}
            >
              <Icon className="w-5 h-5 mb-0.5 shrink-0" />
              <span className="truncate max-w-full">{item.shortLabel}</span>
              {badge > 0 && (
                <span className="absolute top-1 right-1.5 sm:right-2 min-w-[16px] h-4 px-1 rounded-full bg-[#147AD6] text-white text-[10px] font-display font-bold tabular-nums flex items-center justify-center border border-[#0B1B59]">
                  {badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Confirm Payment Modal */}
      <ConfirmModal
        open={confirmPayOpen}
        title="Kirim Bukti Pembayaran?"
        message={`Kirim pembayaran sebesar ${formatRupiah(Number(nominalBayar || 0))} untuk Bulan ${chosenBill?.periodeTagihan || ''}? Pemilik kos akan memeriksa foto bukti transfer Anda.`}
        confirmLabel="Ya, Kirim Sekarang"
        loading={submittingPay}
        onConfirm={handleSubmitPayment}
        onClose={() => setConfirmPayOpen(false)}
      />

      {/* Payment Detail Modal */}
      <Modal
        open={Boolean(detailPayment)}
        title="Rincian Pembayaran"
        onClose={() => setDetailPayment(null)}
      >
        {detailPayment && (
          <div className="space-y-4 text-[15px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pb-3 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Bulan Tagihan</p>
                <p className="font-display tabular-nums font-bold text-slate-900">{detailPayment.periodeTagihan}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Nominal</p>
                <p className="font-display tabular-nums font-bold text-slate-900">
                  {formatRupiah(detailPayment.nominalPembayaran)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <StatusLabel
                  tone={
                    detailPayment.statusVerifikasi === 'diterima'
                      ? 'success'
                      : detailPayment.statusVerifikasi === 'menunggu'
                      ? 'warning'
                      : 'danger'
                  }
                  label={
                    detailPayment.statusVerifikasi === 'diterima'
                      ? 'Diterima'
                      : detailPayment.statusVerifikasi === 'menunggu'
                      ? 'Menunggu Dicek'
                      : 'Ditolak'
                  }
                />
              </div>
              <div>
                <p className="text-xs text-slate-500">Catatan Pemilik</p>
                <p className="text-slate-800">{detailPayment.catatanVerifikasi || '-'}</p>
              </div>
            </div>
            {detailPayment.buktiPembayaran && (
              <ProtectedImage
                src={detailPayment.buktiPembayaran}
                alt="Bukti pembayaran Anda"
                className="w-full max-h-72 object-contain rounded-2xl border border-slate-200 bg-slate-50"
              />
            )}
          </div>
        )}
      </Modal>

      {/* New Damage Report Modal */}
      <Modal
        open={reportModalOpen}
        title="Buat Laporan Kerusakan Kamar"
        onClose={() => setReportModalOpen(false)}
      >
        <form onSubmit={handleSubmitDamage} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Bagian yang Rusak
            </label>
            <input
              type="text"
              value={judulKerusakan}
              onChange={(e) => setJudulKerusakan(e.target.value)}
              placeholder="Contoh: AC kurang dingin / Keran air bocor"
              className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Penjelasan Singkat
            </label>
            <textarea
              rows={3}
              value={deskripsiKerusakan}
              onChange={(e) => setDeskripsiKerusakan(e.target.value)}
              placeholder="Ceritakan kerusakannya secara singkat..."
              className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Foto Kerusakan (Boleh Kosong)
            </label>
            <label className="min-h-[72px] flex items-center justify-center gap-2.5 border-2 border-dashed border-slate-300 rounded-2xl p-4 cursor-pointer hover:border-[#0B1B59] hover:bg-[#EEF4FF]/50 text-center">
              <Upload className="w-5 h-5 text-[#0B1B59] shrink-0" />
              <span className="text-sm font-semibold text-slate-800">
                {fotoKerusakanFile ? fotoKerusakanFile.name : 'Tekan untuk pilih foto kerusakan'}
              </span>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => setFotoKerusakanFile(e.target.files?.[0] || null)}
              />
            </label>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setReportModalOpen(false)}
              className="min-h-[46px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submittingReport}
              className="min-h-[46px] px-6 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] disabled:opacity-60"
            >
              {submittingReport ? 'Mengirim...' : 'Kirim Laporan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Damage Detail Modal */}
      <Modal
        open={Boolean(detailLaporan)}
        title={detailLaporan ? detailLaporan.judulLaporan : ''}
        onClose={() => setDetailLaporan(null)}
      >
        {detailLaporan && (
          <div className="space-y-4 text-[15px]">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <span className="text-sm font-display tabular-nums text-slate-600">
                Dilaporkan {formatTanggal(detailLaporan.tanggalLaporan)}
              </span>
              <StatusLabel
                tone={
                  detailLaporan.statusPenanganan === 'selesai'
                    ? 'success'
                    : detailLaporan.statusPenanganan === 'diproses'
                    ? 'neutral'
                    : 'warning'
                }
                label={
                  detailLaporan.statusPenanganan === 'selesai'
                    ? 'Sudah Selesai'
                    : detailLaporan.statusPenanganan === 'diproses'
                    ? 'Sedang Diproses'
                    : 'Menunggu'
                }
              />
            </div>

            <p className="text-slate-900 leading-relaxed">{detailLaporan.deskripsi}</p>

            {detailLaporan.fotoKerusakan && (
              <ProtectedImage
                src={detailLaporan.fotoKerusakan}
                alt="Foto kerusakan"
                className="w-full max-h-72 object-contain rounded-2xl border border-slate-200 bg-slate-50"
              />
            )}

            <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-1">
              <p className="text-sm font-bold text-slate-800">Tanggapan Pemilik Kos</p>
              <p className="text-sm text-slate-700">
                {detailLaporan.catatanPenanganan || 'Belum ada catatan penanganan.'}
              </p>
              {detailLaporan.tanggalSelesai && (
                <p className="text-xs font-display tabular-nums font-semibold text-emerald-700">
                  Selesai pada {formatTanggal(detailLaporan.tanggalSelesai)}
                </p>
              )}
            </div>
          </div>
        )}
      </Modal>

      <HelpGuideModal
        open={helpOpen}
        title="Panduan Penghuni Kos"
        intro="Menu telah diringkas menjadi 5 bagian yang mudah diingat. Berikut langkah-langkah utamanya:"
        items={TENANT_GUIDE_ITEMS}
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}
