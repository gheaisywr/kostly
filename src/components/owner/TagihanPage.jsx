import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus } from 'lucide-react';
import { createTagihan, updateTagihan } from '../../services/kosService';
import { currentPeriode, formatRupiah, formatTanggal, todayIsoDate } from '../../types/kos';
import { EmptyState, Modal, StatusLabel, useToast } from '../common/UIPrimitives';

export function TagihanPage({ tagihans, sewas, pembayarans, onRefresh }) {
  const { showToast } = useToast();
  const [filterStatus, setFilterStatus] = useState('semua');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [idSewa, setIdSewa] = useState('');
  const [periodeTagihan, setPeriodeTagihan] = useState(currentPeriode());
  const [tanggalTagihan, setTanggalTagihan] = useState(todayIsoDate());
  const [tanggalJatuhTempo, setTanggalJatuhTempo] = useState(todayIsoDate());
  const [nominal, setNominal] = useState('');

  const activeSewas = useMemo(() => sewas.filter((s) => s.statusSewa === 'aktif'), [sewas]);

  const filtered = useMemo(() => {
    return tagihans.filter((t) => {
      if (filterStatus === 'belum_lunas') return t.statusTagihan !== 'lunas';
      if (filterStatus !== 'semua') return t.statusTagihan === filterStatus;
      return true;
    });
  }, [tagihans, filterStatus]);

  const openCreate = () => {
    setEditing(null);
    const first = activeSewas[0];
    setIdSewa(first?.idSewa || '');
    setPeriodeTagihan(currentPeriode());
    setTanggalTagihan(todayIsoDate());
    const dueDay = String(first?.tanggalJatuhTempo || 10).padStart(2, '0');
    setTanggalJatuhTempo(`${currentPeriode()}-${dueDay}`);
    setNominal(first ? String(first.hargaSewa) : '1500000');
    setFormOpen(true);
  };

  const handleSewaChange = (sewaId) => {
    setIdSewa(sewaId);
    const chosen = activeSewas.find((s) => s.idSewa === sewaId);
    if (chosen) {
      setNominal(String(chosen.hargaSewa));
      const dueDay = String(Math.min(28, Math.max(1, chosen.tanggalJatuhTempo || 10))).padStart(2, '0');
      setTanggalJatuhTempo(`${periodeTagihan}-${dueDay}`);
    }
  };

  const handlePeriodeChange = (nextPeriode) => {
    setPeriodeTagihan(nextPeriode);
    if (!editing && /^\d{4}-\d{2}$/.test(nextPeriode)) {
      const chosen = activeSewas.find((s) => s.idSewa === idSewa);
      const dueDay = String(Math.min(28, Math.max(1, chosen?.tanggalJatuhTempo || 10))).padStart(2, '0');
      setTanggalJatuhTempo(`${nextPeriode}-${dueDay}`);
    }
  };

  const openEdit = (t) => {
    setEditing(t);
    setIdSewa(t.idSewa);
    setPeriodeTagihan(t.periodeTagihan);
    setTanggalTagihan(t.tanggalTagihan);
    setTanggalJatuhTempo(t.tanggalJatuhTempo);
    setNominal(String(t.nominal));
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const num = Number(nominal);
    if (Number.isNaN(num) || num <= 0) {
      showToast('error', 'Nominal tagihan harus lebih dari 0.');
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        await updateTagihan(editing.idTagihan, {
          periodeTagihan,
          tanggalTagihan,
          tanggalJatuhTempo,
          nominal: num,
        });
        showToast('success', 'Tagihan berhasil diperbarui.');
      } else {
        await createTagihan({
          idSewa,
          periodeTagihan,
          tanggalTagihan,
          tanggalJatuhTempo,
          nominal: num,
        });
        showToast('success', 'Tagihan baru berhasil dibuat.');
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menyimpan tagihan.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusMeta = (status) => {
    if (status === 'lunas') return { tone: 'success', label: 'Sudah Lunas' };
    if (status === 'menunggu_verifikasi')
      return { tone: 'warning', label: 'Menunggu Dicek' };
    if (status === 'terlambat') return { tone: 'danger', label: 'Lewat Jatuh Tempo' };
    return { tone: 'neutral', label: 'Belum Dibayar' };
  };

  const detailPayments = useMemo(() => {
    if (!detailTarget) return [];
    return pembayarans.filter((p) => p.idTagihan === detailTarget.idTagihan);
  }, [detailTarget, pembayarans]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Tagihan Bulanan</h1>
          <p className="text-[15px] text-slate-600 mt-1">
            Buat dan pantau tagihan sewa kamar setiap bulan. Sisa tagihan berkurang otomatis saat pembayaran diterima.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Buat Tagihan Baru</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
        {[
          { id: 'semua', label: 'Semua' },
          { id: 'belum_lunas', label: 'Belum Lunas' },
          { id: 'belum_dibayar', label: 'Belum Dibayar' },
          { id: 'menunggu_verifikasi', label: 'Menunggu Dicek' },
          { id: 'terlambat', label: 'Terlambat' },
          { id: 'lunas', label: 'Lunas' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setFilterStatus(tab.id)}
            className={`min-h-[40px] px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
              filterStatus === tab.id
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada tagihan pada pilihan ini"
          description="Tekan tombol di bawah untuk membuat tagihan sewa kamar bulanan."
          actionLabel="Buat Tagihan Baru"
          onAction={openCreate}
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((t) => {
              const st = statusMeta(t.statusTagihan);
              return (
                <div
                  key={t.idTagihan}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 truncate">{t.namaPenghuni}</p>
                      <p className="text-xs font-display tabular-nums text-slate-600">
                        Kamar {t.nomorKamar} · Bulan {t.periodeTagihan}
                      </p>
                    </div>
                    <StatusLabel tone={st.tone} label={st.label} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <p className="text-slate-500">Total Tagihan</p>
                      <p className="font-display tabular-nums font-semibold text-slate-900 text-sm mt-0.5">
                        {formatRupiah(t.nominal)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Sisa Bayar</p>
                      <p className="font-display tabular-nums font-bold text-slate-900 text-sm mt-0.5">
                        {formatRupiah(t.sisaTagihan)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Sudah Masuk</p>
                      <p className="font-display tabular-nums font-semibold text-emerald-700 text-sm mt-0.5">
                        {formatRupiah(t.totalDibayar)}
                      </p>
                    </div>
                    <div>
                      <p className="text-slate-500">Jatuh Tempo</p>
                      <p className="font-display tabular-nums text-slate-800 text-sm mt-0.5">
                        {formatTanggal(t.tanggalJatuhTempo)}
                      </p>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDetailTarget(t)}
                      className="min-h-[42px] px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(t)}
                      className="min-h-[42px] px-3 py-2 text-xs font-semibold text-[#0B1B59] bg-[#EEF4FC] hover:bg-[#0B1B59] hover:text-white rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Ubah</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block bg-white border border-slate-200 rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-sm font-bold text-slate-700">
                  <th className="py-3.5 px-5">Penghuni & Kamar</th>
                  <th className="py-3.5 px-5">Bulan</th>
                  <th className="py-3.5 px-5">Jatuh Tempo</th>
                  <th className="py-3.5 px-5 text-right">Total Tagihan</th>
                  <th className="py-3.5 px-5 text-right">Sudah Masuk</th>
                  <th className="py-3.5 px-5 text-right">Sisa Bayar</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Pilihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filtered.map((t) => {
                  const st = statusMeta(t.statusTagihan);
                  return (
                    <tr key={t.idTagihan} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-bold text-slate-900">{t.namaPenghuni}</p>
                        <p className="text-xs text-slate-600 font-display tabular-nums">Kamar {t.nomorKamar}</p>
                      </td>
                      <td className="py-4 px-5 font-display tabular-nums text-slate-800 whitespace-nowrap">
                        {t.periodeTagihan}
                      </td>
                      <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-600 whitespace-nowrap">
                        {formatTanggal(t.tanggalJatuhTempo)}
                      </td>
                      <td className="py-4 px-5 text-right font-display tabular-nums text-slate-900 whitespace-nowrap">
                        {formatRupiah(t.nominal)}
                      </td>
                      <td className="py-4 px-5 text-right font-display tabular-nums text-emerald-700 font-semibold whitespace-nowrap">
                        {formatRupiah(t.totalDibayar)}
                      </td>
                      <td className="py-4 px-5 text-right font-display tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatRupiah(t.sisaTagihan)}
                      </td>
                      <td className="py-4 px-5">
                        <StatusLabel tone={st.tone} label={st.label} />
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(t)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Eye className="w-4 h-4" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#0B1B59] bg-[#EEF4FC] hover:bg-[#0B1B59] hover:text-white rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                            <span>Ubah</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
        </>
      )}

      {/* Create / Edit Modal */}
      <Modal
        open={formOpen}
        title={editing ? `Ubah Tagihan ${editing.periodeTagihan}` : 'Buat Tagihan Bulanan'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Pilih Kamar & Penghuni (Sewa Aktif)
              </label>
              <select
                value={idSewa}
                onChange={(e) => handleSewaChange(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              >
                {activeSewas.length === 0 && <option value="">Belum ada sewa aktif</option>}
                {activeSewas.map((s) => (
                  <option key={s.idSewa} value={s.idSewa}>
                    Kamar {s.nomorKamar} — {s.namaPenghuni} ({formatRupiah(s.hargaSewa)})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Untuk Bulan
              </label>
              <input
                type="month"
                value={periodeTagihan}
                onChange={(e) => handlePeriodeChange(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Jumlah Tagihan (Rp)
              </label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={nominal}
                onChange={(e) => setNominal(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Tanggal Terbit Tagihan
              </label>
              <input
                type="date"
                value={tanggalTagihan}
                onChange={(e) => setTanggalTagihan(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Batas Tanggal Bayar
              </label>
              <input
                type="date"
                value={tanggalJatuhTempo}
                onChange={(e) => setTanggalJatuhTempo(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="min-h-[46px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || (!editing && activeSewas.length === 0)}
              className="min-h-[46px] px-6 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Tagihan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailTarget)}
        title={detailTarget ? `Rincian Tagihan Bulan ${detailTarget.periodeTagihan}` : ''}
        onClose={() => setDetailTarget(null)}
        maxWidth="max-w-xl"
      >
        {detailTarget && (
          <div className="space-y-5 text-[15px]">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Total Tagihan</p>
                <p className="font-bold text-slate-900 font-display tabular-nums">
                  {formatRupiah(detailTarget.nominal)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Sudah Masuk</p>
                <p className="font-bold text-emerald-700 font-display tabular-nums">
                  {formatRupiah(detailTarget.totalDibayar)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Sisa Bayar</p>
                <p className="font-bold text-slate-900 font-display tabular-nums">
                  {formatRupiah(detailTarget.sisaTagihan)}
                </p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-sm font-bold text-slate-800">Catatan Pembayaran untuk Tagihan Ini</h4>
              {detailPayments.length === 0 ? (
                <p className="text-sm text-slate-600">Belum ada pembayaran pada tagihan ini.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                  {detailPayments.map((p) => (
                    <div key={p.idPembayaran} className="px-4 py-3 flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="font-display font-bold text-slate-900 tabular-nums">
                          {formatRupiah(p.nominalPembayaran)}
                        </p>
                        <p className="text-xs text-slate-600 capitalize">
                          {p.metodePembayaran} · {formatTanggal(p.tanggalPembayaran)}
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
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
