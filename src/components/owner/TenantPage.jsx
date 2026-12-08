import React, { useMemo, useState } from 'react';
import { Copy, Eye, Pencil, Plus, Search } from 'lucide-react';
import { registerTenantWithActivation, updatePenghuni } from '../../services/kosService';
import { formatTanggal } from '../../types/kos';
import { EmptyState, Modal, StatusLabel, useToast } from '../common/UIPrimitives';

export function TenantPage({ penghunis, akuns, sewas, onRefresh }) {
  const { showToast } = useToast();
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('semua');

  const [registerOpen, setRegisterOpen] = useState(false);
  const [createdKode, setCreatedKode] = useState(null);
  const [editing, setEditing] = useState(null);
  const [detailTarget, setDetailTarget] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const [namaPenghuni, setNamaPenghuni] = useState('');
  const [noTelepon, setNoTelepon] = useState('');
  const [alamat, setAlamat] = useState('');
  const [username, setUsername] = useState('');
  const [masaBerlakuHari, setMasaBerlakuHari] = useState('7');
  const [statusPenghuni, setStatusPenghuni] = useState('aktif');

  const akunById = useMemo(() => {
    const map = new Map();
    akuns.forEach((a) => map.set(a.idAkun, a));
    return map;
  }, [akuns]);

  const filtered = useMemo(() => {
    return penghunis.filter((p) => {
      if (statusFilter !== 'semua' && p.statusPenghuni !== statusFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          p.namaPenghuni.toLowerCase().includes(q) ||
          p.noTelepon.toLowerCase().includes(q) ||
          p.alamat.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [penghunis, statusFilter, search]);

  const openRegister = () => {
    setNamaPenghuni('');
    setNoTelepon('');
    setAlamat('');
    setUsername('');
    setMasaBerlakuHari('7');
    setCreatedKode(null);
    setRegisterOpen(true);
  };

  const openEdit = (p) => {
    setEditing(p);
    setNamaPenghuni(p.namaPenghuni);
    setNoTelepon(p.noTelepon);
    setAlamat(p.alamat);
    setStatusPenghuni(p.statusPenghuni);
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    if (namaPenghuni.trim().length < 2) {
      showToast('error', 'Nama penghuni minimal 2 huruf.');
      return;
    }
    if (username.trim().length < 3) {
      showToast('error', 'Username awal minimal 3 huruf/angka.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await registerTenantWithActivation({
        namaPenghuni,
        noTelepon,
        alamat,
        username,
        masaBerlakuHari: Number(masaBerlakuHari) || 7,
      });
      setCreatedKode(res.kodeAktivasi);
      showToast('success', 'Penghuni berhasil didaftarkan beserta kode aktivasi.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mendaftarkan penghuni.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSubmitting(true);
    try {
      await updatePenghuni(
        editing.idPenghuni,
        { namaPenghuni, noTelepon, alamat, statusPenghuni },
        true
      );
      showToast('success', 'Data penghuni berhasil diperbarui.');
      setEditing(null);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui penghuni.');
    } finally {
      setSubmitting(false);
    }
  };

  const copyText = async (text) => {
    try {
      await navigator.clipboard.writeText(text);
      showToast('info', 'Kode aktivasi disalin. Siap dikirim lewat WhatsApp.');
    } catch {
      showToast('info', `Salin kode ini secara manual: ${text}`);
    }
  };

  const detailSewaHistory = useMemo(() => {
    if (!detailTarget) return [];
    return sewas.filter((s) => s.idPenghuni === detailTarget.idPenghuni);
  }, [detailTarget, sewas]);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Data Penghuni Kos</h1>
          <p className="text-[15px] text-slate-600 mt-1">
            Daftarkan penghuni baru agar mendapat Kode Aktivasi untuk masuk ke aplikasi penghuni.
          </p>
        </div>
        <button
          type="button"
          onClick={openRegister}
          className="w-full sm:w-auto min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-2 sm:whitespace-nowrap shrink-0"
        >
          <Plus className="w-5 h-5 shrink-0" />
          <span>Tambah Penghuni Baru</span>
        </button>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
          {['semua', 'aktif', 'calon', 'keluar'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`min-h-[40px] px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap capitalize ${
                statusFilter === st
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {st === 'semua'
                ? 'Semua'
                : st === 'calon'
                ? 'Calon Penghuni'
                : st === 'keluar'
                ? 'Sudah Keluar'
                : 'Aktif'}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-80">
          <Search className="w-5 h-5 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, telepon, atau alamat..."
            className="w-full min-h-[44px] pl-11 pr-4 py-2 text-[15px] bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada data penghuni"
          description="Tekan tombol di bawah untuk mendaftarkan penghuni baru sekaligus membuat kode masuknya."
          actionLabel="Tambah Penghuni Baru"
          onAction={openRegister}
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((p) => {
              const akun = akunById.get(p.idAkun);
              return (
                <div
                  key={p.idPenghuni}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 truncate">{p.namaPenghuni}</p>
                      <p className="text-xs font-display tabular-nums text-slate-600 mt-0.5">
                        {p.noTelepon}
                      </p>
                    </div>
                    <StatusLabel
                      tone={
                        p.statusPenghuni === 'aktif'
                          ? 'success'
                          : p.statusPenghuni === 'calon'
                          ? 'warning'
                          : 'neutral'
                      }
                      label={
                        p.statusPenghuni === 'aktif'
                          ? 'Aktif'
                          : p.statusPenghuni === 'calon'
                          ? 'Calon Penghuni'
                          : 'Sudah Keluar'
                      }
                    />
                  </div>
                  <p className="text-xs text-slate-600 line-clamp-2">{p.alamat}</p>
                  {akun && (
                    <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-100 text-xs flex flex-wrap items-center justify-between gap-1.5">
                      <span className="font-semibold text-slate-800 break-all">{akun.username}</span>
                      <span className="text-slate-600 font-mono">
                        {akun.statusAkun === 'aktif'
                          ? 'Sudah aktif masuk'
                          : akun.statusAkun === 'belum_aktif'
                          ? `Kode: ${akun.kodeAktivasi || '-'}`
                          : 'Nonaktif'}
                      </span>
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => setDetailTarget(p)}
                      className="min-h-[42px] px-3 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
                    >
                      <Eye className="w-4 h-4" />
                      <span>Detail</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(p)}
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
                  <th className="py-3.5 px-5">Nama & Alamat Asal</th>
                  <th className="py-3.5 px-5">No. Telepon / WA</th>
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5">Akun & Kode Masuk</th>
                  <th className="py-3.5 px-5 text-right">Pilihan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filtered.map((p) => {
                  const akun = akunById.get(p.idAkun);
                  return (
                    <tr key={p.idPenghuni} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-bold text-slate-900">{p.namaPenghuni}</p>
                        <p className="text-sm text-slate-600 truncate max-w-xs">{p.alamat}</p>
                      </td>
                      <td className="py-4 px-5 font-display tabular-nums text-slate-800 whitespace-nowrap">
                        {p.noTelepon}
                      </td>
                      <td className="py-4 px-5">
                        <StatusLabel
                          tone={
                            p.statusPenghuni === 'aktif'
                              ? 'success'
                              : p.statusPenghuni === 'calon'
                              ? 'warning'
                              : 'neutral'
                          }
                          label={
                            p.statusPenghuni === 'aktif'
                              ? 'Aktif'
                              : p.statusPenghuni === 'calon'
                              ? 'Calon Penghuni'
                              : 'Sudah Keluar'
                          }
                        />
                      </td>
                      <td className="py-4 px-5 text-sm">
                        {akun ? (
                          <div className="space-y-0.5">
                            <p className="font-semibold text-slate-900">{akun.username}</p>
                            <p className="text-xs text-slate-600">
                              {akun.statusAkun === 'aktif'
                                ? 'Sudah aktif masuk'
                                : akun.statusAkun === 'belum_aktif'
                                ? `Kode: ${akun.kodeAktivasi || '-'}`
                                : 'Akun nonaktif'}
                            </p>
                          </div>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setDetailTarget(p)}
                            className="min-h-[38px] px-3 py-1.5 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                          >
                            <Eye className="w-4 h-4" />
                            <span>Detail</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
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

      {/* Register Tenant + Activation Code Modal */}
      <Modal
        open={registerOpen}
        title="Daftarkan Penghuni Baru"
        onClose={() => setRegisterOpen(false)}
      >
        {createdKode ? (
          <div className="space-y-5">
            <div className="p-4 sm:p-5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-3">
              <p className="text-base font-bold text-emerald-900">
                Penghuni Berhasil Didaftarkan!
              </p>
              <p className="text-sm text-emerald-900 leading-relaxed">
                Kirimkan kode di bawah ini ke <strong>{namaPenghuni}</strong> (misalnya lewat WhatsApp) agar dia bisa mengaktifkan akun penghuninya:
              </p>
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white border border-emerald-300 rounded-xl px-4 py-3">
                <span className="text-xl font-bold font-mono tracking-wider text-slate-900 text-center sm:text-left">
                  {createdKode}
                </span>
                <button
                  type="button"
                  onClick={() => copyText(createdKode)}
                  className="min-h-[42px] px-4 py-2 text-sm font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] inline-flex items-center justify-center gap-2 whitespace-nowrap"
                >
                  <Copy className="w-4 h-4" />
                  <span>Salin Kode</span>
                </button>
              </div>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setRegisterOpen(false)}
                className="min-h-[46px] px-6 py-2.5 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442]"
              >
                Selesai
              </button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Nama Lengkap Penghuni
              </label>
              <input
                type="text"
                value={namaPenghuni}
                onChange={(e) => setNamaPenghuni(e.target.value)}
                placeholder="Nama sesuai KTP"
                className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Nomor HP / WhatsApp
                </label>
                <input
                  type="text"
                  value={noTelepon}
                  onChange={(e) => setNoTelepon(e.target.value)}
                  placeholder="0812xxxxxxxx"
                  className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  Nama Akun Singkat (Username)
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Contoh: budi_a101"
                  className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                  required
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">Alamat Asal</label>
              <textarea
                rows={2}
                value={alamat}
                onChange={(e) => setAlamat(e.target.value)}
                placeholder="Alamat rumah asal penghuni"
                className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Masa Berlaku Kode Aktivasi
              </label>
              <select
                value={masaBerlakuHari}
                onChange={(e) => setMasaBerlakuHari(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              >
                <option value="3">3 Hari</option>
                <option value="7">7 Hari (Disarankan)</option>
                <option value="14">14 Hari</option>
                <option value="30">30 Hari</option>
              </select>
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setRegisterOpen(false)}
                className="min-h-[46px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="min-h-[46px] px-6 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] disabled:opacity-60"
              >
                {submitting ? 'Memproses...' : 'Simpan & Buat Kode'}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        title={editing ? `Ubah Data ${editing.namaPenghuni}` : ''}
        onClose={() => setEditing(null)}
      >
        <form onSubmit={handleUpdate} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Nama Lengkap</label>
            <input
              type="text"
              value={namaPenghuni}
              onChange={(e) => setNamaPenghuni(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">No. Telepon</label>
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
                Status Penghuni
              </label>
              <select
                value={statusPenghuni}
                onChange={(e) => setStatusPenghuni(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              >
                <option value="calon">Calon Penghuni</option>
                <option value="aktif">Aktif</option>
                <option value="keluar">Sudah Keluar</option>
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Alamat Asal</label>
            <textarea
              rows={2}
              value={alamat}
              onChange={(e) => setAlamat(e.target.value)}
              className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>
          <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="min-h-[46px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] px-6 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Simpan Perubahan'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Detail & Rental History Modal */}
      <Modal
        open={Boolean(detailTarget)}
        title={detailTarget ? `Profil & Riwayat Sewa — ${detailTarget.namaPenghuni}` : ''}
        onClose={() => setDetailTarget(null)}
        maxWidth="max-w-xl"
      >
        {detailTarget && (
          <div className="space-y-5 text-[15px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Nomor Telepon</p>
                <p className="font-display tabular-nums font-semibold text-slate-900">{detailTarget.noTelepon}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Status</p>
                <p className="font-semibold text-slate-900">
                  {detailTarget.statusPenghuni === 'aktif'
                    ? 'Aktif'
                    : detailTarget.statusPenghuni === 'calon'
                    ? 'Calon Penghuni'
                    : 'Sudah Keluar'}
                </p>
              </div>
              <div className="sm:col-span-2">
                <p className="text-xs text-slate-500">Alamat Asal</p>
                <p className="text-slate-900">{detailTarget.alamat}</p>
              </div>
            </div>

            <div className="space-y-2.5">
              <h4 className="text-sm font-bold text-slate-800">Riwayat Kamar yang Pernah Disewa</h4>
              {detailSewaHistory.length === 0 ? (
                <p className="text-sm text-slate-600">Penghuni ini belum memiliki kontrak sewa kamar.</p>
              ) : (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-2xl">
                  {detailSewaHistory.map((s) => (
                    <div key={s.idSewa} className="px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div>
                        <p className="font-bold text-slate-900">Kamar {s.nomorKamar}</p>
                        <p className="text-xs text-slate-600 tabular-nums">
                          {formatTanggal(s.tanggalMulai)} – {formatTanggal(s.tanggalAkhir)}
                        </p>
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
