import React, { useMemo, useState } from 'react';
import { Eye, Wrench } from 'lucide-react';
import { updateDamageReportStatus } from '../../services/kosService';
import { formatTanggal } from '../../types/kos';
import { EmptyState, Modal, ProtectedImage, StatusLabel, useToast } from '../common/UIPrimitives';

export function KerusakanOwnerPage({ laporans, onRefresh }) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState('semua');
  const [selected, setSelected] = useState(null);
  const [statusBaru, setStatusBaru] = useState('diproses');
  const [catatan, setCatatan] = useState('');
  const [saving, setSaving] = useState(false);

  const filtered = useMemo(() => {
    return laporans.filter((l) => (filter === 'semua' ? true : l.statusPenanganan === filter));
  }, [laporans, filter]);

  const openHandle = (item) => {
    setSelected(item);
    setStatusBaru(item.statusPenanganan === 'menunggu' ? 'diproses' : item.statusPenanganan);
    setCatatan(item.catatanPenanganan || '');
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!selected) return;
    setSaving(true);
    try {
      await updateDamageReportStatus({
        idLaporan: selected.idLaporan,
        statusPenanganan: statusBaru,
        catatanPenanganan: catatan,
      });
      showToast('success', 'Status penanganan kerusakan berhasil diperbarui.');
      setSelected(null);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui laporan.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Laporan Kerusakan Kamar</h1>
        <p className="text-[15px] text-slate-600 mt-1">
          Lihat keluhan fasilitas yang dikirim penghuni, periksa fotonya, dan catat status perbaikannya.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
        {['semua', 'menunggu', 'diproses', 'selesai'].map((tab) => (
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
            {tab === 'semua' ? 'Semua' : tab}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Tidak ada laporan kerusakan pada pilihan ini"
          description="Jika ada penghuni mengirim laporan kerusakan kamar, daftarnya akan tampil di sini."
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((l) => (
              <div
                key={l.idLaporan}
                className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-base font-bold text-slate-900">{l.judulLaporan}</p>
                    <p className="text-xs text-slate-600">
                      Kamar <span className="font-display tabular-nums">{l.nomorKamar}</span> ·{' '}
                      {l.namaPenghuni}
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
                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                  <span className="text-xs font-display tabular-nums text-slate-500">
                    {formatTanggal(l.tanggalLaporan)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openHandle(l)}
                    className={`min-h-[42px] px-4 py-2 text-sm font-bold rounded-xl inline-flex items-center gap-1.5 ${
                      l.statusPenanganan === 'selesai'
                        ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                        : 'text-white bg-[#0B1B59] hover:bg-[#081442]'
                    }`}
                  >
                    {l.statusPenanganan === 'selesai' ? (
                      <>
                        <Eye className="w-4 h-4" />
                        <span>Lihat Hasil</span>
                      </>
                    ) : (
                      <>
                        <Wrench className="w-4 h-4" />
                        <span>Tangani</span>
                      </>
                    )}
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
                  <th className="py-3.5 px-5">Tanggal Lapor</th>
                  <th className="py-3.5 px-5">Kamar & Penghuni</th>
                  <th className="py-3.5 px-5">Keluhan Kerusakan</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Tindakan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filtered.map((l) => (
                  <tr key={l.idLaporan} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-700 whitespace-nowrap">
                      {formatTanggal(l.tanggalLaporan)}
                    </td>
                    <td className="py-4 px-5">
                      <p className="font-bold text-slate-900 font-display tabular-nums">Kamar {l.nomorKamar}</p>
                      <p className="text-sm text-slate-600">{l.namaPenghuni}</p>
                    </td>
                    <td className="py-4 px-5">
                      <p className="font-semibold text-slate-900">{l.judulLaporan}</p>
                      <p className="text-sm text-slate-600 max-w-md truncate">{l.deskripsi}</p>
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
                        onClick={() => openHandle(l)}
                        className={`min-h-[40px] px-4 py-2 text-sm font-bold rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap ${
                          l.statusPenanganan === 'selesai'
                            ? 'text-slate-700 bg-slate-100 hover:bg-slate-200'
                            : 'text-white bg-[#0B1B59] hover:bg-[#081442]'
                        }`}
                      >
                        {l.statusPenanganan === 'selesai' ? (
                          <>
                            <Eye className="w-4 h-4" />
                            <span>Lihat Hasil</span>
                          </>
                        ) : (
                          <>
                            <Wrench className="w-4 h-4" />
                            <span>Tangani</span>
                          </>
                        )}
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
        open={Boolean(selected)}
        title={selected ? `Penanganan: ${selected.judulLaporan}` : ''}
        onClose={() => setSelected(null)}
        maxWidth="max-w-xl"
      >
        {selected && (
          <form onSubmit={handleSave} className="space-y-4 text-[15px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pb-3 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Kamar & Penghuni</p>
                <p className="font-bold text-slate-900">
                  Kamar {selected.nomorKamar} · {selected.namaPenghuni}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Tanggal Lapor</p>
                <p className="font-display tabular-nums text-slate-800">{formatTanggal(selected.tanggalLaporan)}</p>
              </div>
            </div>

            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1.5">Penjelasan dari Penghuni</p>
              <p className="text-slate-900 leading-relaxed bg-slate-50 border border-slate-200 rounded-2xl p-4">
                {selected.deskripsi}
              </p>
            </div>

            {selected.fotoKerusakan && (
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-500">Foto Kerusakan</p>
                <ProtectedImage
                  src={selected.fotoKerusakan}
                  alt="Foto kerusakan"
                  className="w-full max-h-72 object-contain rounded-2xl border border-slate-200 bg-slate-50"
                />
              </div>
            )}

            {selected.statusPenanganan === 'selesai' ? (
              <div className="space-y-4">
                <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                  <p className="text-sm font-bold text-emerald-900">
                    Selesai Diperbaiki pada {formatTanggal(selected.tanggalSelesai)}
                  </p>
                  <p className="text-sm text-emerald-900">{selected.catatanPenanganan || '-'}</p>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="w-full sm:w-auto min-h-[44px] px-5 py-2 text-sm font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Ubah Status Penanganan
                  </label>
                  <select
                    value={statusBaru}
                    onChange={(e) => setStatusBaru(e.target.value)}
                    className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white"
                  >
                    <option value="menunggu">Menunggu</option>
                    <option value="diproses">Sedang Diproses / Tukang Dipanggil</option>
                    <option value="selesai">Sudah Selesai Diperbaiki</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    Catatan Perbaikan
                  </label>
                  <textarea
                    rows={3}
                    value={catatan}
                    onChange={(e) => setCatatan(e.target.value)}
                    placeholder="Contoh: Tukang AC datang hari Sabtu dan sudah dingin kembali..."
                    className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                  />
                </div>

                <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="min-h-[46px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    className="min-h-[46px] px-6 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] disabled:opacity-60"
                  >
                    {saving ? 'Menyimpan...' : 'Simpan Status'}
                  </button>
                </div>
              </>
            )}
          </form>
        )}
      </Modal>
    </div>
  );
}
