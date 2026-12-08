import React, { useMemo, useState } from 'react';
import { Eye, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { createKamar, deleteKamar, updateKamar } from '../../services/kosService';
import { formatRupiah } from '../../types/kos';
import { ConfirmModal, EmptyState, Modal, StatusLabel, useToast } from '../common/UIPrimitives';

export function KamarPage({ kamars, onRefresh }) {
  const { showToast } = useToast();
  const [filterStatus, setFilterStatus] = useState('semua');
  const [search, setSearch] = useState('');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailKamar, setDetailKamar] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [nomorKamar, setNomorKamar] = useState('');
  const [hargaSewa, setHargaSewa] = useState('1500000');
  const [fasilitas, setFasilitas] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [statusKamar, setStatusKamar] = useState('kosong');

  const filtered = useMemo(() => {
    return kamars.filter((k) => {
      if (filterStatus !== 'semua' && k.statusKamar !== filterStatus) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          k.nomorKamar.toLowerCase().includes(q) ||
          k.fasilitas.toLowerCase().includes(q) ||
          k.deskripsi.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [kamars, filterStatus, search]);

  const openCreate = () => {
    setEditing(null);
    setNomorKamar('');
    setHargaSewa('1500000');
    setFasilitas('AC, Kasur, Lemari, Meja, Kamar Mandi Dalam, Wi-Fi');
    setDeskripsi('');
    setStatusKamar('kosong');
    setFormOpen(true);
  };

  const openEdit = (k) => {
    setEditing(k);
    setNomorKamar(k.nomorKamar);
    setHargaSewa(String(k.hargaSewa));
    setFasilitas(k.fasilitas);
    setDeskripsi(k.deskripsi);
    setStatusKamar(k.statusKamar);
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    const numericPrice = Number(hargaSewa);
    if (!nomorKamar.trim()) {
      showToast('error', 'Nomor kamar wajib diisi.');
      return;
    }
    if (Number.isNaN(numericPrice) || numericPrice <= 0) {
      showToast('error', 'Harga sewa harus berupa angka yang benar.');
      return;
    }

    setSubmitting(true);
    try {
      if (editing) {
        await updateKamar(editing.idKamar, {
          nomorKamar,
          hargaSewa: numericPrice,
          fasilitas,
          deskripsi,
          statusKamar,
        });
        showToast('success', `Data kamar ${nomorKamar} berhasil diperbarui.`);
      } else {
        await createKamar({
          nomorKamar,
          hargaSewa: numericPrice,
          fasilitas,
          deskripsi,
          statusKamar,
        });
        showToast('success', `Kamar ${nomorKamar} berhasil ditambahkan.`);
      }
      setFormOpen(false);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menyimpan data kamar.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      await deleteKamar(deleteTarget.idKamar);
      showToast('success', `Kamar ${deleteTarget.nomorKamar} berhasil dihapus.`);
      setDeleteTarget(null);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal menghapus kamar.');
    } finally {
      setSubmitting(false);
    }
  };

  const statusTone = (status) => {
    if (status === 'kosong') return { tone: 'success', label: 'Kosong' };
    if (status === 'terisi') return { tone: 'neutral', label: 'Terisi' };
    return { tone: 'warning', label: 'Perbaikan' };
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Daftar Kamar Kos</h1>
          <p className="text-[15px] text-slate-600 mt-1">
            Catat semua kamar, harga sewa per bulan, dan apakah kamar sedang kosong atau terisi.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Tambah Kamar Baru</span>
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
          {['semua', 'kosong', 'terisi', 'perbaikan'].map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setFilterStatus(tab)}
              className={`min-h-[40px] px-3 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap capitalize ${
                filterStatus === tab
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab === 'semua' ? 'Semua Kamar' : tab}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor atau fasilitas kamar..."
            className="w-full min-h-[44px] pl-11 pr-4 py-2 text-[15px] bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada kamar yang cocok"
          description="Tekan tombol di bawah untuk menambah kamar baru atau ubah kata pencarian."
          actionLabel="Tambah Kamar Baru"
          onAction={openCreate}
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((k) => {
              const st = statusTone(k.statusKamar);
              return (
                <div
                  key={k.idKamar}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 font-display tabular-nums">
                        Kamar {k.nomorKamar}
                      </p>
                      <p className="text-sm font-bold text-[#0B1B59] font-display tabular-nums mt-0.5">
                        {formatRupiah(k.hargaSewa)} / bulan
                      </p>
                    </div>
                    <StatusLabel tone={st.tone} label={st.label} />
                  </div>
                  <p className="text-sm text-slate-700 leading-relaxed line-clamp-2">
                    {k.fasilitas}
                  </p>
                  <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDetailKamar(k)}
                      className="min-h-[42px] px-2 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center justify-center gap-1"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(k)}
                      className="min-h-[42px] px-2 py-2 text-xs font-semibold text-[#0B1B59] bg-[#EEF4FC] hover:bg-[#0B1B59] hover:text-white rounded-xl inline-flex items-center justify-center gap-1"
                    >
                      <Pencil className="w-4 h-4" />
                      <span>Ubah</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(k)}
                      className="min-h-[42px] px-2 py-2 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl inline-flex items-center justify-center gap-1"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span>Hapus</span>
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
                  <th className="py-3.5 px-5">Nomor Kamar</th>
                  <th className="py-3.5 px-5">Fasilitas</th>
                  <th className="py-3.5 px-5 text-right">Harga per Bulan</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Pilihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filtered.map((k) => {
                  const st = statusTone(k.statusKamar);
                  return (
                    <tr key={k.idKamar} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5 font-bold text-slate-900 font-display tabular-nums whitespace-nowrap">
                        {k.nomorKamar}
                      </td>
                      <td className="py-4 px-5 text-slate-700 max-w-md truncate">{k.fasilitas}</td>
                      <td className="py-4 px-5 text-right font-display tabular-nums font-bold text-slate-900 whitespace-nowrap">
                        {formatRupiah(k.hargaSewa)}
                      </td>
                      <td className="py-4 px-5">
                        <StatusLabel tone={st.tone} label={st.label} />
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailKamar(k)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Eye className="w-4 h-4" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(k)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-[#0B1B59] bg-[#EEF4FC] hover:bg-[#0B1B59] hover:text-white rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                            <span>Ubah</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(k)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-red-700 bg-red-50 hover:bg-red-100 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Trash2 className="w-4 h-4" />
                            <span>Hapus</span>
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
        title={editing ? `Ubah Data Kamar ${editing.nomorKamar}` : 'Tambah Kamar Baru'}
        onClose={() => setFormOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Nomor Kamar
              </label>
              <input
                type="text"
                value={nomorKamar}
                onChange={(e) => setNomorKamar(e.target.value)}
                placeholder="Contoh: A-101"
                className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Harga Sewa / Bulan (Rp)
              </label>
              <input
                type="number"
                min={10000}
                step={10000}
                value={hargaSewa}
                onChange={(e) => setHargaSewa(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Status Kamar</label>
            <select
              value={statusKamar}
              onChange={(e) => setStatusKamar(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
            >
              <option value="kosong">Kosong (Siap Disewa)</option>
              <option value="terisi">Terisi</option>
              <option value="perbaikan">Sedang Perbaikan</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Fasilitas di Dalam Kamar
            </label>
            <textarea
              rows={2}
              value={fasilitas}
              onChange={(e) => setFasilitas(e.target.value)}
              placeholder="AC, Kasur, Lemari, Kamar Mandi Dalam, Wi-Fi..."
              className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Catatan Tambahan (Opsional)
            </label>
            <textarea
              rows={3}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Contoh: Lantai 1 dekat teras depan..."
              className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
            />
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
              disabled={submitting}
              className="min-h-[46px] px-6 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Kamar'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail Modal */}
      <Modal
        open={Boolean(detailKamar)}
        title={detailKamar ? `Rincian Kamar ${detailKamar.nomorKamar}` : ''}
        onClose={() => setDetailKamar(null)}
      >
        {detailKamar && (
          <div className="space-y-4 text-[15px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Nomor Kamar</p>
                <p className="font-bold text-slate-900 font-display tabular-nums text-lg">{detailKamar.nomorKamar}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Harga Sewa</p>
                <p className="font-bold text-slate-900 font-display tabular-nums">
                  {formatRupiah(detailKamar.hargaSewa)} / bulan
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <StatusLabel
                  tone={statusTone(detailKamar.statusKamar).tone}
                  label={statusTone(detailKamar.statusKamar).label}
                />
              </div>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">Fasilitas</p>
              <p className="text-slate-900 leading-relaxed">{detailKamar.fasilitas}</p>
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-500 mb-1">Catatan</p>
              <p className="text-slate-700 leading-relaxed">{detailKamar.deskripsi || '-'}</p>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(deleteTarget)}
        title="Hapus Data Kamar?"
        message={`Apakah Bapak/Ibu yakin ingin menghapus Kamar ${deleteTarget?.nomorKamar || ''}? Jika kamar ini pernah disewa, sistem akan menolaknya agar riwayat tetap aman.`}
        confirmLabel="Ya, Hapus Kamar"
        danger
        loading={submitting}
        onConfirm={handleDelete}
        onClose={() => setDeleteTarget(null)}
      />
    </div>
  );
}
