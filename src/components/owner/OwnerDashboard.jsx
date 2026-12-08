import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Banknote,
  BedDouble,
  CalendarDays,
  CheckCircle2,
  Database,
  Eye,
  HelpCircle,
  Home,
  Receipt,
  UserPlus,
  Wrench,
} from 'lucide-react';
import { seedInitialKosData } from '../../services/kosService';
import { formatRupiah, formatTanggal } from '../../types/kos';
import { StatusLabel, useToast } from '../common/UIPrimitives';

const HARI_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const BULAN_ID = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

export function OwnerDashboard({
  ownerProfile,
  kamars,
  penghunis,
  tagihans,
  pembayarans,
  laporans,
  onNavigate,
  onOpenHelp,
  onPreviewTenant,
  onRefresh,
}) {
  const { showToast } = useToast();
  const [seeding, setSeeding] = useState(false);
  const [selectedPeriode, setSelectedPeriode] = useState('semua');

  const today = useMemo(() => new Date(), []);
  const formattedToday = useMemo(() => {
    return today.toLocaleDateString('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    });
  }, [today]);

  const calendarCells = useMemo(() => {
    const year = today.getFullYear();
    const month = today.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const cells = [];
    for (let i = 0; i < firstDay; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return {
      monthLabel: `${BULAN_ID[month]} ${year}`,
      todayDate: today.getDate(),
      cells,
    };
  }, [today]);

  const stats = useMemo(() => {
    const totalKamar = kamars.length;
    const kamarKosong = kamars.filter((k) => k.statusKamar === 'kosong').length;
    const kamarTerisi = kamars.filter((k) => k.statusKamar === 'terisi').length;
    const kamarPerbaikan = kamars.filter((k) => k.statusKamar === 'perbaikan').length;

    const totalTenantAktif = penghunis.filter((p) => p.statusPenghuni === 'aktif').length;
    const tagihanBelumLunas = tagihans.filter((t) => t.statusTagihan !== 'lunas');
    const totalBelumLunasNominal = tagihanBelumLunas.reduce((sum, t) => sum + t.sisaTagihan, 0);

    const pembayaranDiterima = pembayarans.filter((p) => p.statusVerifikasi === 'diterima');
    const totalPembayaranDiterima = pembayaranDiterima.reduce(
      (sum, p) => sum + p.nominalPembayaran,
      0
    );
    const pendingPayments = pembayarans.filter((p) => p.statusVerifikasi === 'menunggu');
    const pendingReports = laporans.filter((l) => l.statusPenanganan !== 'selesai');

    return {
      totalKamar,
      kamarKosong,
      kamarTerisi,
      kamarPerbaikan,
      totalTenantAktif,
      belumLunasCount: tagihanBelumLunas.length,
      totalBelumLunasNominal,
      totalPembayaranDiterima,
      pendingPayments,
      pendingReports,
    };
  }, [kamars, penghunis, tagihans, pembayarans, laporans]);

  const periodeOptions = useMemo(() => {
    const set = new Set();
    pembayarans.forEach((p) => {
      if (p.periodeTagihan) set.add(p.periodeTagihan);
    });
    return Array.from(set).sort().reverse();
  }, [pembayarans]);

  const periodSummary = useMemo(() => {
    const filtered =
      selectedPeriode === 'semua'
        ? pembayarans
        : pembayarans.filter((p) => p.periodeTagihan === selectedPeriode);

    const diterima = filtered.filter((p) => p.statusVerifikasi === 'diterima');
    const transferTotal = diterima
      .filter((p) => p.metodePembayaran === 'transfer')
      .reduce((sum, p) => sum + p.nominalPembayaran, 0);
    const tunaiTotal = diterima
      .filter((p) => p.metodePembayaran === 'tunai')
      .reduce((sum, p) => sum + p.nominalPembayaran, 0);

    return {
      count: diterima.length,
      transferTotal,
      tunaiTotal,
      grandTotal: transferTotal + tunaiTotal,
    };
  }, [pembayarans, selectedPeriode]);

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedInitialKosData();
      showToast('success', 'Data contoh awal berhasil ditambahkan.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengisi data contoh.');
    } finally {
      setSeeding(false);
    }
  };

  const primaryAction = useMemo(() => {
    if (stats.pendingPayments.length > 0) {
      return {
        label: `Periksa ${stats.pendingPayments.length} Transfer`,
        action: () => onNavigate('keuangan', 'verifikasi'),
      };
    }
    if (stats.pendingReports.length > 0) {
      return {
        label: `Lihat ${stats.pendingReports.length} Keluhan`,
        action: () => onNavigate('kerusakan'),
      };
    }
    return {
      label: 'Lihat Tagihan Bulanan',
      action: () => onNavigate('keuangan', 'tagihan'),
    };
  }, [stats.pendingPayments.length, stats.pendingReports.length, onNavigate]);

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 sm:gap-6 items-start">
      {/* Main Column */}
      <div className="xl:col-span-8 space-y-5 sm:space-y-6">
        {/* Deep Navy Financial & Operational Banner (Inspired by UI Kit Home Card) */}
        <section className="relative overflow-hidden rounded-3xl bg-[#0B1B59] text-white p-5 sm:p-7 shadow-[0_18px_40px_-20px_rgba(11,27,89,0.55)] space-y-5">
          <div className="absolute -right-12 -top-12 w-48 h-48 rounded-full bg-[#147AD6]/25 pointer-events-none" />
          <div className="absolute right-16 -bottom-16 w-40 h-40 rounded-full bg-white/5 pointer-events-none" />

          <div className="relative flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1.5 min-w-0">
              <p className="text-xs sm:text-sm font-medium text-blue-200">{formattedToday}</p>
              <p className="text-sm font-semibold text-blue-100">
                Total Uang Sewa Diterima · {ownerProfile?.namaOwner || 'Pemilik Kos'}
              </p>
              <h1 className="text-2xl sm:text-4xl font-bold font-display tabular-nums tracking-tight">
                {formatRupiah(stats.totalPembayaranDiterima)}
              </h1>
            </div>

            <div className="relative shrink-0 w-full sm:w-auto">
              {kamars.length === 0 ? (
                <button
                  type="button"
                  disabled={seeding}
                  onClick={handleSeed}
                  className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-sm font-bold bg-[#147AD6] text-white rounded-xl hover:bg-[#1987EB] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap disabled:opacity-60 shadow-sm"
                >
                  <Database className="w-4 h-4 shrink-0" />
                  <span>{seeding ? 'Menyiapkan...' : 'Isi Data Contoh'}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={primaryAction.action}
                  className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-sm font-bold bg-[#147AD6] text-white rounded-xl hover:bg-[#1987EB] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shadow-sm"
                >
                  <span>{primaryAction.label}</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </button>
              )}
            </div>
          </div>

          <div className="relative pt-4 border-t border-white/15 grid grid-cols-3 gap-2 sm:gap-4">
            <button
              type="button"
              onClick={() => onNavigate('kamar_sewa', 'kamar')}
              className="text-left hover:bg-white/10 rounded-xl p-2 -m-1 transition-colors"
            >
              <p className="text-[11px] sm:text-xs text-blue-200">Kamar Terisi</p>
              <p className="text-sm sm:text-lg font-bold font-display tabular-nums mt-0.5">
                {stats.kamarTerisi} / {stats.totalKamar}
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('penghuni_kode', 'tenant')}
              className="text-left hover:bg-white/10 rounded-xl p-2 -m-1 transition-colors"
            >
              <p className="text-[11px] sm:text-xs text-blue-200">Penghuni Aktif</p>
              <p className="text-sm sm:text-lg font-bold font-display tabular-nums mt-0.5">
                {stats.totalTenantAktif} Orang
              </p>
            </button>
            <button
              type="button"
              onClick={() => onNavigate('keuangan', 'tagihan')}
              className="text-left hover:bg-white/10 rounded-xl p-2 -m-1 transition-colors"
            >
              <p className="text-[11px] sm:text-xs text-blue-200">Belum Dibayar</p>
              <p className="text-sm sm:text-lg font-bold font-display tabular-nums text-amber-300 mt-0.5 truncate">
                {formatRupiah(stats.totalBelumLunasNominal)}
              </p>
            </button>
          </div>
        </section>

        {/* Clean "Operasi" Action Tile Grid (3x2 Mobile Thumb Grid, 6-col/3x2 Desktop) */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base sm:text-lg font-bold text-[#0B1B59]">Menu Utama</h2>
            <button
              type="button"
              onClick={onOpenHelp}
              className="text-sm font-bold text-[#147AD6] hover:text-[#0B1B59] hover:underline inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <HelpCircle className="w-4 h-4" />
              <span>Cara Pakai</span>
            </button>
          </div>

          <div className="grid grid-cols-3 lg:grid-cols-6 gap-2.5 sm:gap-3.5">
            <button
              type="button"
              onClick={() => onNavigate('keuangan', 'verifikasi')}
              className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[104px] transition-colors"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0B1B59] flex items-center justify-center">
                <CheckCircle2 className="w-5 h-5" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">Cek Transfer</p>
                <p className="text-[11px] text-amber-700 font-semibold tabular-nums mt-0.5 truncate">
                  {stats.pendingPayments.length} menunggu
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('keuangan', 'tunai')}
              className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[104px] transition-colors"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#E8F4FD] text-[#147AD6] flex items-center justify-center">
                <Banknote className="w-5 h-5" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">Catat Tunai</p>
                <p className="text-[11px] text-slate-500 mt-0.5 truncate">Bayar langsung</p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kamar_sewa', 'kamar')}
              className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[104px] transition-colors"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0B1B59] flex items-center justify-center">
                <BedDouble className="w-5 h-5" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">Kamar Kos</p>
                <p className="text-[11px] text-emerald-700 font-semibold tabular-nums mt-0.5 truncate">
                  {stats.kamarKosong} kosong
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('penghuni_kode', 'tenant')}
              className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[104px] transition-colors"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#E8F4FD] text-[#147AD6] flex items-center justify-center">
                <UserPlus className="w-5 h-5" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">Penghuni</p>
                <p className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">
                  {stats.totalTenantAktif} aktif
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('keuangan', 'tagihan')}
              className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[104px] transition-colors"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#EEF4FC] text-[#0B1B59] flex items-center justify-center">
                <Receipt className="w-5 h-5" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">Tagihan</p>
                <p className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">
                  {stats.belumLunasCount} belum lunas
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kerusakan')}
              className="bg-white border border-slate-200/80 hover:border-[#147AD6] shadow-[0_8px_20px_-14px_rgba(11,27,89,0.22)] rounded-2xl p-3 sm:p-4 text-center flex flex-col items-center justify-center gap-2 min-h-[104px] transition-colors"
            >
              <div className="w-11 h-11 rounded-2xl bg-[#E8F4FD] text-[#147AD6] flex items-center justify-center">
                <Wrench className="w-5 h-5" />
              </div>
              <div className="min-w-0 w-full">
                <p className="text-xs sm:text-sm font-bold text-slate-900 truncate">Keluhan</p>
                <p className="text-[11px] text-slate-500 tabular-nums mt-0.5 truncate">
                  {stats.pendingReports.length} aktif
                </p>
              </div>
            </button>
          </div>
        </section>

        {/* Financial Summary & Room Occupancy */}
        <section className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold text-[#0B1B59]">Ringkasan Uang Masuk</h2>
              <p className="text-sm text-slate-600">
                Uang sewa yang sudah diterima (transfer maupun tunai)
              </p>
            </div>
            <select
              value={selectedPeriode}
              onChange={(e) => setSelectedPeriode(e.target.value)}
              className="min-h-[42px] px-3.5 py-2 text-sm font-semibold border border-[#DCE5F2] rounded-xl bg-[#F4F7FC] text-slate-800 focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
            >
              <option value="semua">Semua Bulan</option>
              {periodeOptions.map((per) => (
                <option key={per} value={per}>
                  Bulan {per}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div className="p-4 rounded-2xl bg-[#EEF4FC] border border-blue-200/70 space-y-1">
              <span className="text-xs sm:text-sm font-semibold text-[#0B1B59]">Total Uang Masuk</span>
              <p className="text-xl font-bold text-[#0B1B59] font-display tabular-nums">
                {formatRupiah(periodSummary.grandTotal)}
              </p>
              <span className="text-xs text-slate-600 tabular-nums">
                {periodSummary.count} pembayaran sah
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-[#E8F4FD] border border-sky-200/70 space-y-1">
              <span className="text-xs sm:text-sm font-semibold text-[#147AD6]">Lewat Transfer Bank</span>
              <p className="text-xl font-bold text-slate-900 font-display tabular-nums">
                {formatRupiah(periodSummary.transferTotal)}
              </p>
              <span className="text-xs text-slate-600">Sudah diperiksa pemilik</span>
            </div>
            <div className="p-4 rounded-2xl bg-[#F8FAFD] border border-slate-200 space-y-1">
              <span className="text-xs sm:text-sm font-semibold text-slate-700">Bayar Tunai Langsung</span>
              <p className="text-xl font-bold text-slate-900 font-display tabular-nums">
                {formatRupiah(periodSummary.tunaiTotal)}
              </p>
              <span className="text-xs text-slate-600">Dicatat oleh pemilik</span>
            </div>
          </div>

          <div className="pt-3 space-y-2.5 border-t border-slate-100">
            <div className="flex items-center justify-between text-sm">
              <span className="font-bold text-slate-800">Tingkat Keterisian Kamar</span>
              <span className="font-display font-bold tabular-nums text-[#0B1B59]">
                {stats.totalKamar > 0
                  ? `${Math.round((stats.kamarTerisi / stats.totalKamar) * 100)}% terisi`
                  : '0% terisi'}
              </span>
            </div>
            <div className="h-3 w-full bg-[#EEF3FA] rounded-full overflow-hidden flex">
              {stats.totalKamar > 0 && (
                <>
                  <div
                    style={{ width: `${(stats.kamarTerisi / stats.totalKamar) * 100}%` }}
                    className="bg-[#0B1B59] h-full"
                    title="Terisi"
                  />
                  <div
                    style={{ width: `${(stats.kamarPerbaikan / stats.totalKamar) * 100}%` }}
                    className="bg-[#147AD6] h-full"
                    title="Perbaikan"
                  />
                </>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm text-slate-600">
              <span>Terisi: {stats.kamarTerisi}</span>
              <span>Kosong: {stats.kamarKosong}</span>
              <span>Perbaikan: {stats.kamarPerbaikan}</span>
            </div>
          </div>
        </section>

        {/* Action Queues — Clean List Row Style */}
        <section className="grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6">
          <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0B1B59]">Transfer Perlu Dicek</h2>
              <button
                type="button"
                onClick={() => onNavigate('keuangan', 'verifikasi')}
                className="text-sm font-bold text-[#147AD6] hover:text-[#0B1B59] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Buka Semua</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {stats.pendingPayments.length === 0 ? (
              <p className="text-sm text-slate-600 py-4 border-t border-slate-100">
                Tidak ada bukti transfer yang menunggu diperiksa.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {stats.pendingPayments.slice(0, 3).map((p) => (
                  <button
                    key={p.idPembayaran}
                    type="button"
                    onClick={() => onNavigate('keuangan', 'verifikasi')}
                    className="w-full py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#F8FAFD] rounded-xl px-1 -mx-1 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#EEF4FC] text-[#0B1B59] font-bold flex items-center justify-center shrink-0 font-display">
                        {p.namaPenghuni.charAt(0).toUpperCase()}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                          {p.namaPenghuni} · Kamar {p.nomorKamar}
                        </p>
                        <p className="text-xs text-slate-500 font-display tabular-nums">
                          Bulan {p.periodeTagihan} · {formatTanggal(p.tanggalPembayaran)}
                        </p>
                      </div>
                    </div>
                    <div className="text-right shrink-0 space-y-0.5">
                      <p className="text-sm font-bold text-[#0B1B59] font-display tabular-nums">
                        {formatRupiah(p.nominalPembayaran)}
                      </p>
                      <StatusLabel tone="warning" label="Menunggu" />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="bg-white border border-slate-200/80 rounded-2xl sm:rounded-3xl p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-[#0B1B59]">Keluhan Kerusakan Kamar</h2>
              <button
                type="button"
                onClick={() => onNavigate('kerusakan')}
                className="text-sm font-bold text-[#147AD6] hover:text-[#0B1B59] hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>Buka Semua</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            {stats.pendingReports.length === 0 ? (
              <p className="text-sm text-slate-600 py-4 border-t border-slate-100">
                Semua keluhan kerusakan sudah selesai diperbaiki.
              </p>
            ) : (
              <div className="divide-y divide-slate-100 border-t border-slate-100">
                {stats.pendingReports.slice(0, 3).map((l) => (
                  <button
                    key={l.idLaporan}
                    type="button"
                    onClick={() => onNavigate('kerusakan')}
                    className="w-full py-3.5 text-left flex items-center justify-between gap-3 hover:bg-[#F8FAFD] rounded-xl px-1 -mx-1 transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[#E8F4FD] text-[#147AD6] flex items-center justify-center shrink-0">
                        <Wrench className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm sm:text-[15px] font-bold text-slate-900 truncate">
                          {l.judulLaporan}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          Kamar {l.nomorKamar} · {l.namaPenghuni}
                        </p>
                      </div>
                    </div>
                    <div className="shrink-0">
                      <StatusLabel
                        tone={l.statusPenanganan === 'menunggu' ? 'warning' : 'neutral'}
                        label={l.statusPenanganan === 'menunggu' ? 'Menunggu' : 'Diproses'}
                      />
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>
      </div>

      {/* Right Column: Profile Card, Calendar & Daily Reminders */}
      <aside className="xl:col-span-4 space-y-5 sm:space-y-6">
        {/* Profile Card with Deep Navy Header */}
        <div className="bg-white border border-slate-200/80 rounded-3xl overflow-hidden shadow-sm">
          <div className="relative z-0 h-20 bg-[#0B1B59] p-4 flex justify-end items-start">
            <div className="w-10 h-10 rounded-2xl bg-white/15 text-white flex items-center justify-center">
              <Home className="w-5 h-5" />
            </div>
          </div>
          <div className="relative z-10 px-6 pb-6 -mt-8 space-y-4">
            <div className="flex items-start gap-3.5">
              <div className="w-16 h-16 rounded-2xl bg-[#147AD6] border-4 border-white text-white flex items-center justify-center text-2xl font-bold shadow-sm shrink-0">
                {(ownerProfile?.namaOwner || 'P').charAt(0).toUpperCase()}
              </div>
              <div className="min-w-0 pt-10">
                <h2 className="text-lg font-bold text-slate-900 truncate">
                  {ownerProfile?.namaOwner || 'Pemilik Kos'}
                </h2>
                <p className="text-sm text-slate-600 font-display tabular-nums truncate">
                  {ownerProfile?.noTelepon || 'Pengelola KOSTLY'}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => onNavigate('laporan_profil', 'profil')}
                className="min-h-[42px] px-3 py-2 text-sm font-bold text-[#0B1B59] bg-[#F2F6FB] hover:bg-slate-200/70 rounded-xl transition-colors"
              >
                Ubah Profil
              </button>
              <button
                type="button"
                onClick={onOpenHelp}
                className="min-h-[42px] px-3 py-2 text-sm font-bold text-white bg-[#147AD6] hover:bg-[#0F69BD] rounded-xl transition-colors"
              >
                Panduan
              </button>
            </div>

            {penghunis.length > 0 && (
              <div className="pt-3 border-t border-slate-100 space-y-2">
                <p className="text-xs font-bold text-slate-700 flex items-center gap-1.5">
                  <Eye className="w-3.5 h-3.5 text-[#147AD6]" />
                  <span>Coba Tampilan Layar Penghuni</span>
                </p>
                <select
                  value=""
                  onChange={(e) => {
                    const target = penghunis.find((p) => p.idPenghuni === e.target.value);
                    if (target) onPreviewTenant(target);
                  }}
                  className="w-full min-h-[42px] px-3 py-2 text-sm font-medium text-slate-800 bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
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
          </div>
        </div>

        {/* Mini Calendar Card */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-[#0B1B59] flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-[#147AD6]" />
              <span>{calendarCells.monthLabel}</span>
            </h2>
            <span className="text-xs font-semibold text-slate-500">Kalender</span>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {HARI_ID.map((h) => (
              <div key={h} className="text-xs font-semibold text-slate-500 py-1">
                {h}
              </div>
            ))}
            {calendarCells.cells.map((day, idx) => {
              const isToday = day === calendarCells.todayDate;
              return (
                <div
                  key={idx}
                  className={`h-8 flex items-center justify-center text-xs font-display font-semibold tabular-nums rounded-full ${
                    day === null
                      ? ''
                      : isToday
                      ? 'bg-[#0B1B59] text-white font-bold'
                      : 'text-slate-700 hover:bg-[#EEF4FC]'
                  }`}
                >
                  {day ?? ''}
                </div>
              );
            })}
          </div>
        </div>

        {/* Daily Reminders Card */}
        <div className="bg-white border border-slate-200/80 rounded-3xl p-5 sm:p-6 space-y-3.5">
          <h2 className="text-base font-bold text-[#0B1B59]">Pengingat Hari Ini</h2>

          <div className="space-y-2.5">
            <button
              type="button"
              onClick={() => onNavigate('keuangan', 'verifikasi')}
              className="w-full p-3.5 rounded-2xl bg-[#F4F8FE] border border-slate-200/80 text-left flex items-center justify-between gap-3 hover:border-[#147AD6] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#0B1B59] text-white flex items-center justify-center shrink-0">
                  <CheckCircle2 className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Periksa Transfer Masuk</p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {stats.pendingPayments.length} pembayaran menunggu
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('kerusakan')}
              className="w-full p-3.5 rounded-2xl bg-[#F4F8FE] border border-slate-200/80 text-left flex items-center justify-between gap-3 hover:border-[#147AD6] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#147AD6] text-white flex items-center justify-center shrink-0">
                  <Wrench className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Perbaikan Kamar</p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {stats.pendingReports.length} keluhan aktif
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>

            <button
              type="button"
              onClick={() => onNavigate('keuangan', 'tagihan')}
              className="w-full p-3.5 rounded-2xl bg-[#F4F8FE] border border-slate-200/80 text-left flex items-center justify-between gap-3 hover:border-[#147AD6] transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-slate-800 text-white flex items-center justify-center shrink-0">
                  <Receipt className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900 truncate">Tagihan Belum Lunas</p>
                  <p className="text-xs text-slate-600 tabular-nums">
                    {stats.belumLunasCount} tagihan berjalan
                  </p>
                </div>
              </div>
              <ArrowRight className="w-4 h-4 text-slate-400 shrink-0" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
