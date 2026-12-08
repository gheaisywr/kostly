import React, { useMemo, useState } from 'react';
import { CheckCircle2, Plus, XCircle } from 'lucide-react';
import { createSewa, endSewa } from '../../services/kosService';
import { formatRupiah, formatTanggal, todayIsoDate } from '../../types/kos';
import { ConfirmModal, EmptyState, Modal, StatusLabel, useToast } from '../common/UIPrimitives';

export function SewaPage({ sewas, kamars, penghunis, onRefresh }) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState('semua');
  const [createOpen, setCreateOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [idPenghuni, setIdPenghuni] = useState('');
  const [idKamar, setIdKamar] = useState('');
  const [tanggalMulai, setTanggalMulai] = useState(todayIsoDate());
  const [tanggalAkhir, setTanggalAkhir] = useState(() => {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  });
  const [tanggalJatuhTempo, setTanggalJatuhTempo] = useState('10');

  const [endTarget, setEndTarget] = useState(null);

  const availableKamars = useMemo(
    () => kamars.filter((k) => k.statusKamar === 'kosong' && !k.activeSewaId),
    [kamars]
  );

  const eligiblePenghunis = useMemo(
    () => penghunis.filter((p) => p.statusPenghuni !== 'keluar'),
    [penghunis]
  );

  const filtered = useMemo(() => {
    return sewas.filter((s) => (filter === 'semua' ? true : s.statusSewa === filter));
  }, [sewas, filter]);

  const activePenghuniMap = useMemo(() => {
    const map = new Map();
    sewas.forEach((s) => {
      if (s.statusSewa === 'aktif') map.set(s.idPenghuni, s.nomorKamar);
    });
    return map;
  }, [sewas]);

  const sortedEligiblePenghunis = useMemo(() => {
    return [...eligiblePenghunis].sort((a, b) => {
      const aHas = activePenghuniMap.has(a.idPenghuni) ? 1 : 0;
      const bHas = activePenghuniMap.has(b.idPenghuni) ? 1 : 0;
      return aHas - bHas;
    });
  }, [eligiblePenghunis, activePenghuniMap]);

  const openCreate = () => {
    setIdPenghuni(sortedEligiblePenghunis[0]?.idPenghuni || '');
    setIdKamar(availableKamars[0]?.idKamar || '');
    setTanggalMulai(todayIsoDate());
    const nextYear = new Date();
    nextYear.setFullYear(nextYear.getFullYear() + 1);
    setTanggalAkhir(nextYear.toISOString().slice(0, 10));
    setTanggalJatuhTempo('10');
    setCreateOpen(true);
  };

  const handleCreate = async (e) => {
    e.preventDefault();
    if (!idPenghuni || !idKamar) {
      showToast('error', 'Pilih penghuni dan kamar yang masih kosong.');
      return;
    }
    if (tanggalAkhir <= tanggalMulai) {
      showToast('error', 'Tanggal selesai sewa harus setelah tanggal mulai.');
      return;
    }

    setSubmitting(true);
    try {
      await createSewa({
        idPenghuni,
        idKamar,
        tanggalMulai,
        tanggalAkhir,
        tanggalJatuhTempo: Number(tanggalJatuhTempo) || 10,
      });
      showToast('success', 'Kontrak sewa berhasil dibuat dan kamar otomatis ditandai Terisi.');
      setCreateOpen(false);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal membuat kontrak sewa.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleEndSewa = async () => {
    if (!endTarget) return;
    setSubmitting(true);
    try {
      await endSewa(endTarget.sewa.idSewa, endTarget.action);
      showToast(
        'success',
        `Sewa Kamar ${endTarget.sewa.nomorKamar} ditandai ${endTarget.action}. Kamar kini Kosong kembali.`
      );
      setEndTarget(null);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui status sewa.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Kontrak Sewa Kamar</h1>
          <p className="text-[15px] text-slate-600 mt-1">
            Pasangkan penghuni dengan kamar yang masih kosong. Sistem mencegah 1 kamar disewa dua orang bersamaan.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Buat Kontrak Sewa</span>
        </button>
      </div>

      <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
        {['semua', 'aktif', 'selesai', 'dibatalkan'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[40px] px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap capitalize ${
              filter === tab
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada kontrak sewa"
          description="Pilih penghuni dan kamar berstatus Kosong untuk memulai catatan sewa baru."
          actionLabel="Buat Kontrak Sewa"
          onAction={openCreate}
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((s) => (
              <div
                key={s.idSewa}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900">
                      Kamar <span className="font-display tabular-nums">{s.nomorKamar}</span>
                    </p>
                    <p className="text-sm text-slate-700 truncate">{s.namaPenghuni}</p>
                  </div>
                  <StatusLabel
                    tone={
                      s.statusSewa === 'aktif'
                        ? 'success'
                        : s.statusSewa === 'selesai'
                        ? 'neutral'
                        : 'danger'
                    }
                    label={
                      s.statusSewa === 'aktif'
                        ? 'Sedang Aktif'
                        : s.statusSewa === 'selesai'
                        ? 'Selesai'
                        : 'Dibatalkan'
                    }
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 text-xs pt-2 border-t border-slate-100">
                  <div>
                    <p className="text-slate-500">Harga Sewa</p>
                    <p className="font-display tabular-nums font-bold text-slate-900 text-sm mt-0.5">
                      {formatRupiah(s.hargaSewa)}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Jatuh Tempo</p>
                    <p className="font-display tabular-nums font-semibold text-slate-900 text-sm mt-0.5">
                      Tiap tgl {s.tanggalJatuhTempo}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <p className="text-slate-500">Masa Sewa</p>
                    <p className="font-display tabular-nums text-slate-800 text-sm mt-0.5">
                      {formatTanggal(s.tanggalMulai)} – {formatTanggal(s.tanggalAkhir)}
                    </p>
                  </div>
                </div>
                {s.statusSewa === 'aktif' && (
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setEndTarget({ sewa: s, action: 'selesai' })}
                      className="min-h-[42px] px-3 py-2 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 inline-flex items-center justify-center gap-1.5"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Selesaikan</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setEndTarget({ sewa: s, action: 'dibatalkan' })}
                      className="min-h-[42px] px-3 py-2 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 inline-flex items-center justify-center gap-1.5"
                    >
                      <XCircle className="w-4 h-4" />
                      <span>Batalkan</span>
                    </button>
                  </div>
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
                  <th className="py-3.5 px-5">Kamar & Penghuni</th>
                  <th className="py-3.5 px-5">Masa Sewa</th>
                  <th className="py-3.5 px-5 text-right">Harga per Bulan</th>
                  <th className="py-3.5 px-5">Jatuh Tempo</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Pilihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filtered.map((s) => (
                  <tr key={s.idSewa} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-5">
                      <p className="font-bold text-slate-900">
                        Kamar <span className="font-display tabular-nums">{s.nomorKamar}</span>
                      </p>
                      <p className="text-sm text-slate-600">{s.namaPenghuni}</p>
                    </td>
                    <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-700 whitespace-nowrap">
                      {formatTanggal(s.tanggalMulai)} – {formatTanggal(s.tanggalAkhir)}
                    </td>
                    <td className="py-4 px-5 text-right font-display tabular-nums font-semibold text-slate-900 whitespace-nowrap">
                      {formatRupiah(s.hargaSewa)}
                    </td>
                    <td className="py-4 px-5 text-sm tabular-nums text-slate-700 whitespace-nowrap">
                      Tiap tanggal {s.tanggalJatuhTempo}
                    </td>
                    <td className="py-4 px-5">
                      <StatusLabel
                        tone={
                          s.statusSewa === 'aktif'
                            ? 'success'
                            : s.statusSewa === 'selesai'
                            ? 'neutral'
                            : 'danger'
                        }
                        label={
                          s.statusSewa === 'aktif'
                            ? 'Sedang Aktif'
                            : s.statusSewa === 'selesai'
                            ? 'Selesai'
                            : 'Dibatalkan'
                        }
                      />
                    </td>
                    <td className="py-4 px-5 text-right">
                      {s.statusSewa === 'aktif' ? (
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEndTarget({ sewa: s, action: 'selesai' })}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-bold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl hover:bg-emerald-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <CheckCircle2 className="w-4 h-4" />
                            <span>Selesaikan</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setEndTarget({ sewa: s, action: 'dibatalkan' })}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-bold text-red-700 bg-red-50 border border-red-200 rounded-xl hover:bg-red-100 inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <XCircle className="w-4 h-4" />
                            <span>Batalkan</span>
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs font-medium text-slate-500">Arsip Riwayat</span>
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

      {/* Create Sewa Modal */}
      <Modal open={createOpen} title="Buat Kontrak Sewa Baru" onClose={() => setCreateOpen(false)}>
        <form onSubmit={handleCreate} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              1. Pilih Penghuni
            </label>
            <select
              value={idPenghuni}
              onChange={(e) => setIdPenghuni(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            >
              {sortedEligiblePenghunis.length === 0 && (
                <option value="">Belum ada penghuni terdaftar</option>
              )}
              {sortedEligiblePenghunis.map((p) => {
                const room = activePenghuniMap.get(p.idPenghuni);
                return (
                  <option key={p.idPenghuni} value={p.idPenghuni}>
                    {p.namaPenghuni} {room ? `(Sedang menyewa Kamar ${room})` : `(${p.noTelepon})`}
                  </option>
                );
              })}
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              2. Pilih Kamar yang Kosong
            </label>
            <select
              value={idKamar}
              onChange={(e) => setIdKamar(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            >
              {availableKamars.length === 0 && <option value="">Semua kamar sudah terisi</option>}
              {availableKamars.map((k) => (
                <option key={k.idKamar} value={k.idKamar}>
                  Kamar {k.nomorKamar} — {formatRupiah(k.hargaSewa)}/bln
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Tanggal Mulai Masuk
              </label>
              <input
                type="date"
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Perkiraan Tanggal Selesai
              </label>
              <input
                type="date"
                value={tanggalAkhir}
                onChange={(e) => setTanggalAkhir(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Tanggal Jatuh Tempo Bayar Tiap Bulan (1–28)
            </label>
            <input
              type="number"
              min={1}
              max={28}
              value={tanggalJatuhTempo}
              onChange={(e) => setTanggalJatuhTempo(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>

          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setCreateOpen(false)}
              className="min-h-[46px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting || availableKamars.length === 0 || eligiblePenghunis.length === 0}
              className="min-h-[46px] px-6 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Kontrak Sewa'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmModal
        open={Boolean(endTarget)}
        title={endTarget?.action === 'selesai' ? 'Selesaikan Sewa Kamar?' : 'Batalkan Sewa Kamar?'}
        message={`Sewa Kamar ${endTarget?.sewa.nomorKamar || ''} oleh ${endTarget?.sewa.namaPenghuni || ''} akan ditandai ${endTarget?.action}. Catatan riwayat tetap disimpan dan kamar otomatis menjadi Kosong kembali.`}
        confirmLabel={endTarget?.action === 'selesai' ? 'Ya, Tandai Selesai' : 'Ya, Batalkan Sewa'}
        danger={endTarget?.action === 'dibatalkan'}
        loading={submitting}
        onConfirm={handleEndSewa}
        onClose={() => setEndTarget(null)}
      />
    </div>
  );
}
