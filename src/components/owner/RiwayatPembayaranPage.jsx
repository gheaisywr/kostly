import React, { useMemo, useState } from 'react';
import { Eye } from 'lucide-react';
import { formatRupiah, formatTanggal } from '../../types/kos';
import { EmptyState, Modal, ProtectedImage, StatusLabel } from '../common/UIPrimitives';

export function RiwayatPembayaranPage({ pembayarans, penghunis }) {
  const [tenantFilter, setTenantFilter] = useState('semua');
  const [periodeFilter, setPeriodeFilter] = useState('semua');
  const [metodeFilter, setMetodeFilter] = useState('semua');
  const [statusFilter, setStatusFilter] = useState('semua');
  const [detailTarget, setDetailTarget] = useState(null);

  const periodes = useMemo(() => {
    const s = new Set();
    pembayarans.forEach((p) => {
      if (p.periodeTagihan) s.add(p.periodeTagihan);
    });
    return Array.from(s).sort().reverse();
  }, [pembayarans]);

  const filtered = useMemo(() => {
    return pembayarans.filter((p) => {
      if (tenantFilter !== 'semua' && p.idPenghuni !== tenantFilter) return false;
      if (periodeFilter !== 'semua' && p.periodeTagihan !== periodeFilter) return false;
      if (metodeFilter !== 'semua' && p.metodePembayaran !== metodeFilter) return false;
      if (statusFilter !== 'semua' && p.statusVerifikasi !== statusFilter) return false;
      return true;
    });
  }, [pembayarans, tenantFilter, periodeFilter, metodeFilter, statusFilter]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Riwayat Pembayaran</h1>
        <p className="text-[15px] text-slate-600 mt-1">
          Catatan lengkap semua uang masuk (transfer dan tunai) dari seluruh penghuni.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Penghuni</label>
          <select
            value={tenantFilter}
            onChange={(e) => setTenantFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 text-[15px] border border-slate-300 rounded-xl bg-white"
          >
            <option value="semua">Semua Penghuni</option>
            {penghunis.map((p) => (
              <option key={p.idPenghuni} value={p.idPenghuni}>
                {p.namaPenghuni}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Bulan Tagihan</label>
          <select
            value={periodeFilter}
            onChange={(e) => setPeriodeFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 text-[15px] border border-slate-300 rounded-xl bg-white"
          >
            <option value="semua">Semua Bulan</option>
            {periodes.map((per) => (
              <option key={per} value={per}>
                {per}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Cara Bayar</label>
          <select
            value={metodeFilter}
            onChange={(e) => setMetodeFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 text-[15px] border border-slate-300 rounded-xl bg-white"
          >
            <option value="semua">Semua Cara</option>
            <option value="transfer">Transfer Bank</option>
            <option value="tunai">Tunai Langsung</option>
          </select>
        </div>

        <div>
          <label className="block text-sm font-semibold text-slate-700 mb-1.5">Status</label>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="w-full min-h-[44px] px-3.5 py-2 text-[15px] border border-slate-300 rounded-xl bg-white"
          >
            <option value="semua">Semua Status</option>
            <option value="diterima">Diterima</option>
            <option value="menunggu">Menunggu Dicek</option>
            <option value="ditolak">Ditolak</option>
          </select>
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada catatan pembayaran yang cocok"
          description="Coba ubah pilihan penghuni, bulan, atau status di atas untuk melihat transaksi lain."
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((p) => (
              <div
                key={p.idPembayaran}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900 truncate">{p.namaPenghuni}</p>
                    <p className="text-xs font-display tabular-nums text-slate-600">
                      Kamar {p.nomorKamar} · Bulan {p.periodeTagihan}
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
                        ? 'Menunggu'
                        : 'Ditolak'
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-slate-500">Nominal</p>
                    <p className="font-display tabular-nums font-bold text-slate-900 text-sm mt-0.5">
                      {formatRupiah(p.nominalPembayaran)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Cara Bayar & Tanggal</p>
                    <p className="text-slate-800 font-medium text-sm mt-0.5">
                      {p.metodePembayaran === 'transfer' ? 'Transfer Bank' : 'Tunai'}
                    </p>
                    <p className="text-xs font-display tabular-nums text-slate-500">
                      {formatTanggal(p.tanggalPembayaran)}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailTarget(p)}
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
                  <th className="py-3.5 px-5">Tanggal</th>
                  <th className="py-3.5 px-5">Penghuni & Kamar</th>
                  <th className="py-3.5 px-5">Bulan</th>
                  <th className="py-3.5 px-5">Cara Bayar</th>
                  <th className="py-3.5 px-5 text-right">Nominal</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Pilihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filtered.map((p) => (
                  <tr key={p.idPembayaran} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-700 whitespace-nowrap">
                      {formatTanggal(p.tanggalPembayaran)}
                    </td>
                    <td className="py-4 px-5">
                      <p className="font-bold text-slate-900">{p.namaPenghuni}</p>
                      <p className="text-xs text-slate-600 font-display tabular-nums">Kamar {p.nomorKamar}</p>
                    </td>
                    <td className="py-4 px-5 font-display tabular-nums text-slate-800">{p.periodeTagihan}</td>
                    <td className="py-4 px-5 text-slate-800">
                      {p.metodePembayaran === 'transfer' ? 'Transfer Bank' : 'Tunai'}
                    </td>
                    <td className="py-4 px-5 text-right font-display tabular-nums font-bold text-slate-900 whitespace-nowrap">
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
                            ? 'Menunggu'
                            : 'Ditolak'
                        }
                      />
                    </td>
                    <td className="py-4 px-5 text-right">
                      <button
                        type="button"
                        onClick={() => setDetailTarget(p)}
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

      <Modal
        open={Boolean(detailTarget)}
        title="Detail Catatan Pembayaran"
        onClose={() => setDetailTarget(null)}
      >
        {detailTarget && (
          <div className="space-y-4 text-[15px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Status Pembayaran</p>
                <StatusLabel
                  tone={
                    detailTarget.statusVerifikasi === 'diterima'
                      ? 'success'
                      : detailTarget.statusVerifikasi === 'menunggu'
                      ? 'warning'
                      : 'danger'
                  }
                  label={
                    detailTarget.statusVerifikasi === 'diterima'
                      ? 'Diterima'
                      : detailTarget.statusVerifikasi === 'menunggu'
                      ? 'Menunggu Dicek'
                      : 'Ditolak'
                  }
                />
              </div>
              <div>
                <p className="text-xs text-slate-500">Cara Bayar</p>
                <p className="font-semibold text-slate-900">
                  {detailTarget.metodePembayaran === 'transfer' ? 'Transfer Bank' : 'Tunai'}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Penghuni & Kamar</p>
                <p className="font-bold text-slate-900">
                  {detailTarget.namaPenghuni} · {detailTarget.nomorKamar}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Jumlah Dibayar</p>
                <p className="font-display tabular-nums font-bold text-slate-900">
                  {formatRupiah(detailTarget.nominalPembayaran)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Tanggal Diperiksa</p>
                <p className="font-display tabular-nums text-slate-800">{formatTanggal(detailTarget.tanggalVerifikasi)}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Catatan</p>
                <p className="text-slate-800">{detailTarget.catatanVerifikasi || '-'}</p>
              </div>
            </div>

            {detailTarget.buktiPembayaran && (
              <div className="space-y-2">
                <p className="text-sm font-semibold text-slate-800">Foto Bukti Transfer</p>
                <ProtectedImage
                  src={detailTarget.buktiPembayaran}
                  alt="Bukti pembayaran"
                  className="w-full max-h-72 object-contain rounded-2xl border border-slate-200 bg-slate-50"
                />
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
