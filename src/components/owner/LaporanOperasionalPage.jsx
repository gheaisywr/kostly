import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { formatRupiah, formatTanggal } from '../../types/kos';

export function LaporanOperasionalPage({
  kamars,
  penghunis,
  sewas,
  tagihans,
  pembayarans,
  laporans,
}) {
  const [jenis, setJenis] = useState('pembayaran');
  const [periodeFilter, setPeriodeFilter] = useState('semua');

  const availablePeriods = useMemo(() => {
    const s = new Set();
    tagihans.forEach((t) => s.add(t.periodeTagihan));
    pembayarans.forEach((p) => s.add(p.periodeTagihan));
    return Array.from(s).sort().reverse();
  }, [tagihans, pembayarans]);

  const labelStatusTagihan = (s) =>
    s === 'lunas'
      ? 'Lunas'
      : s === 'menunggu_verifikasi'
      ? 'Menunggu Dicek'
      : s === 'terlambat'
      ? 'Terlambat'
      : 'Belum Dibayar';

  const labelStatusVerifikasi = (s) =>
    s === 'diterima' ? 'Diterima' : s === 'menunggu' ? 'Menunggu Dicek' : 'Ditolak';

  const labelStatusPenanganan = (s) =>
    s === 'selesai' ? 'Sudah Selesai' : s === 'diproses' ? 'Sedang Diproses' : 'Menunggu';

  const reportData = useMemo(() => {
    switch (jenis) {
      case 'kamar':
        return {
          headers: ['Nomor Kamar', 'Harga Sewa', 'Status', 'Fasilitas'],
          rows: kamars.map((k) => [
            k.nomorKamar,
            formatRupiah(k.hargaSewa),
            k.statusKamar === 'kosong' ? 'Kosong' : k.statusKamar === 'terisi' ? 'Terisi' : 'Perbaikan',
            k.fasilitas,
          ]),
        };
      case 'tenant':
        return {
          headers: ['Nama Penghuni', 'No. Telepon', 'Alamat', 'Status'],
          rows: penghunis
            .filter((p) => p.statusPenghuni === 'aktif')
            .map((p) => [p.namaPenghuni, p.noTelepon, p.alamat, 'Aktif']),
        };
      case 'sewa':
        return {
          headers: ['Kamar', 'Penghuni', 'Mulai', 'Akhir', 'Harga Sewa', 'Status'],
          rows: sewas
            .filter((s) =>
              periodeFilter === 'semua' ? true : s.tanggalMulai.startsWith(periodeFilter)
            )
            .map((s) => [
              s.nomorKamar,
              s.namaPenghuni,
              formatTanggal(s.tanggalMulai),
              formatTanggal(s.tanggalAkhir),
              formatRupiah(s.hargaSewa),
              s.statusSewa === 'aktif' ? 'Aktif' : s.statusSewa === 'selesai' ? 'Selesai' : 'Dibatalkan',
            ]),
        };
      case 'tagihan':
        return {
          headers: ['Bulan', 'Kamar', 'Penghuni', 'Total Tagihan', 'Diterima', 'Sisa', 'Status'],
          rows: tagihans
            .filter((t) => (periodeFilter === 'semua' ? true : t.periodeTagihan === periodeFilter))
            .map((t) => [
              t.periodeTagihan,
              t.nomorKamar,
              t.namaPenghuni,
              formatRupiah(t.nominal),
              formatRupiah(t.totalDibayar),
              formatRupiah(t.sisaTagihan),
              labelStatusTagihan(t.statusTagihan),
            ]),
        };
      case 'pembayaran':
        return {
          headers: ['Tanggal', 'Bulan', 'Penghuni', 'Kamar', 'Cara Bayar', 'Nominal', 'Status'],
          rows: pembayarans
            .filter((p) => (periodeFilter === 'semua' ? true : p.periodeTagihan === periodeFilter))
            .map((p) => [
              formatTanggal(p.tanggalPembayaran),
              p.periodeTagihan,
              p.namaPenghuni,
              p.nomorKamar,
              p.metodePembayaran === 'transfer' ? 'Transfer Bank' : 'Tunai',
              formatRupiah(p.nominalPembayaran),
              labelStatusVerifikasi(p.statusVerifikasi),
            ]),
        };
      case 'tunggakan':
        return {
          headers: ['Bulan', 'Penghuni', 'Kamar', 'Batas Bayar', 'Sisa Tunggakan', 'Status'],
          rows: tagihans
            .filter(
              (t) =>
                t.sisaTagihan > 0 &&
                t.statusTagihan !== 'lunas' &&
                (periodeFilter === 'semua' ? true : t.periodeTagihan === periodeFilter)
            )
            .map((t) => [
              t.periodeTagihan,
              t.namaPenghuni,
              t.nomorKamar,
              formatTanggal(t.tanggalJatuhTempo),
              formatRupiah(t.sisaTagihan),
              labelStatusTagihan(t.statusTagihan),
            ]),
        };
      case 'kerusakan':
        return {
          headers: ['Tanggal', 'Kamar', 'Penghuni', 'Keluhan', 'Status', 'Tanggal Selesai'],
          rows: laporans
            .filter((l) =>
              periodeFilter === 'semua' ? true : l.tanggalLaporan.startsWith(periodeFilter)
            )
            .map((l) => [
              formatTanggal(l.tanggalLaporan),
              l.nomorKamar,
              l.namaPenghuni,
              l.judulLaporan,
              labelStatusPenanganan(l.statusPenanganan),
              formatTanggal(l.tanggalSelesai),
            ]),
        };
    }
  }, [jenis, periodeFilter, kamars, penghunis, sewas, tagihans, pembayarans, laporans]);

  const handleDownloadCsv = () => {
    const escapeCsv = (val) => `"${String(val).replace(/"/g, '""')}"`;
    const csvContent = [
      reportData.headers.map(escapeCsv).join(','),
      ...reportData.rows.map((r) => r.map(escapeCsv).join(',')),
    ].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `laporan-${jenis}-${periodeFilter}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Rekap Laporan Kos</h1>
          <p className="text-[15px] text-slate-600 mt-1">
            Lihat ringkasan laporan berdasarkan catatan asli dan unduh file Excel/CSV jika diperlukan.
          </p>
        </div>
        <button
          type="button"
          onClick={handleDownloadCsv}
          disabled={reportData.rows.length === 0}
          className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0 disabled:opacity-50"
        >
          <Download className="w-5 h-5 shrink-0" />
          <span>Simpan ke Excel (CSV)</span>
        </button>
      </div>

      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full lg:w-auto">
          {[
            { id: 'kamar', label: 'Kamar' },
            { id: 'tenant', label: 'Penghuni Aktif' },
            { id: 'sewa', label: 'Kontrak Sewa' },
            { id: 'tagihan', label: 'Tagihan' },
            { id: 'pembayaran', label: 'Pembayaran' },
            { id: 'tunggakan', label: 'Tunggakan' },
            { id: 'kerusakan', label: 'Kerusakan' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setJenis(item.id)}
              className={`min-h-[40px] px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                jenis === item.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {!['kamar', 'tenant'].includes(jenis) && (
          <select
            value={periodeFilter}
            onChange={(e) => setPeriodeFilter(e.target.value)}
            className="min-h-[44px] px-4 py-2 text-sm font-semibold bg-white border border-slate-300 rounded-xl text-slate-800"
          >
            <option value="semua">Semua Bulan</option>
            {availablePeriods.map((p) => (
              <option key={p} value={p}>
                Bulan {p}
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-600">
          <span className="tabular-nums">Menampilkan {reportData.rows.length} baris data</span>
          <span className="tabular-nums">Bulan: {periodeFilter === 'semua' ? 'Semua' : periodeFilter}</span>
        </div>

        {/* Mobile Card List */}
        <div className="md:hidden divide-y divide-slate-100">
          {reportData.rows.length === 0 ? (
            <p className="py-10 px-4 text-center text-slate-600 text-sm">
              Tidak ada catatan pada pilihan laporan ini.
            </p>
          ) : (
            reportData.rows.map((row, idx) => (
              <div key={idx} className="p-4 space-y-2">
                {row.map((cell, cIdx) => (
                  <div key={cIdx} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-0.5 text-sm">
                    <span className="text-xs font-semibold text-slate-500 shrink-0">
                      {reportData.headers[cIdx]}
                    </span>
                    <span className="text-right text-slate-900 font-medium font-display tabular-nums break-words max-w-full">
                      {cell}
                    </span>
                  </div>
                ))}
              </div>
            ))
          )}
        </div>

        {/* Desktop Table */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-700">
                {reportData.headers.map((h) => (
                  <th key={h} className="py-3.5 px-5 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[15px]">
              {reportData.rows.length === 0 ? (
                <tr>
                  <td colSpan={reportData.headers.length} className="py-10 text-center text-slate-600">
                    Tidak ada catatan pada pilihan laporan ini.
                  </td>
                </tr>
              ) : (
                reportData.rows.map((row, idx) => (
                  <tr key={idx} className="hover:bg-slate-50/70">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="py-4 px-5 text-slate-800 tabular-nums">
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
