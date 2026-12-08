import React, { useMemo, useState } from 'react';
import { Copy, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { regenerateActivationCode, toggleTenantAccountStatus } from '../../services/kosService';
import { formatTimestamp } from '../../types/kos';
import { ConfirmModal, EmptyState, StatusLabel, useToast } from '../common/UIPrimitives';

export function AkunTenantPage({ akuns, penghunis, onRefresh }) {
  const { showToast } = useToast();
  const [filter, setFilter] = useState('semua');
  const [toggleTarget, setToggleTarget] = useState(null);
  const [regenTarget, setRegenTarget] = useState(null);
  const [loading, setLoading] = useState(false);

  const penghuniById = useMemo(() => {
    const map = new Map();
    penghunis.forEach((p) => map.set(p.idPenghuni, p));
    return map;
  }, [penghunis]);

  const filtered = useMemo(() => {
    return akuns.filter((a) => (filter === 'semua' ? true : a.statusAkun === filter));
  }, [akuns, filter]);

  const handleToggleStatus = async () => {
    if (!toggleTarget) return;
    const nextStatus = toggleTarget.statusAkun === 'aktif' ? 'nonaktif' : 'aktif';
    setLoading(true);
    try {
      await toggleTenantAccountStatus({
        idAkun: toggleTarget.idAkun,
        newStatus: nextStatus,
      });
      showToast(
        'success',
        `Akun ${toggleTarget.username} berhasil diubah menjadi ${nextStatus === 'aktif' ? 'Aktif' : 'Nonaktif'}.`
      );
      setToggleTarget(null);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    } finally {
      setLoading(false);
    }
  };

  const handleRegen = async () => {
    if (!regenTarget) return;
    setLoading(true);
    try {
      const newKode = await regenerateActivationCode({
        idAkun: regenTarget.idAkun,
        masaBerlakuHari: 7,
      });
      showToast('success', `Kode aktivasi baru dibuat: ${newKode}`);
      setRegenTarget(null);
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal membuat kode baru.');
    } finally {
      setLoading(false);
    }
  };

  const copyCode = async (code) => {
    try {
      await navigator.clipboard.writeText(code);
      showToast('info', `Kode ${code} disalin. Siap dikirim ke penghuni.`);
    } catch {
      showToast('info', `Salin kode ini secara manual: ${code}`);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Akun & Kode Masuk Penghuni</h1>
        <p className="text-[15px] text-slate-600 mt-1">
          Lihat kode aktivasi penghuni baru, buat kode baru jika masa berlaku habis, atau nonaktifkan akun penghuni yang sudah keluar.
        </p>
      </div>

      <div className="grid grid-cols-2 sm:inline-flex items-center gap-1.5 p-1.5 bg-slate-200/70 rounded-2xl w-full sm:w-fit">
        {['semua', 'belum_aktif', 'aktif', 'nonaktif'].map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`min-h-[40px] px-2.5 sm:px-4 py-1.5 text-xs sm:text-sm font-semibold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
              filter === tab
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {tab === 'semua'
              ? 'Semua'
              : tab === 'belum_aktif'
              ? 'Belum Aktivasi'
              : tab === 'aktif'
              ? 'Sudah Aktif'
              : 'Dinonaktifkan'}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          title="Belum ada akun penghuni di kategori ini"
          description="Akun penghuni dibuat otomatis saat Bapak/Ibu mendaftarkan penghuni baru di menu Data Penghuni."
        />
      ) : (
        <>
          {/* Mobile Card List */}
          <div className="md:hidden space-y-3">
            {filtered.map((a) => {
              const p = a.idPenghuni ? penghuniById.get(a.idPenghuni) : undefined;
              return (
                <div
                  key={a.idAkun}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 truncate">
                        {p?.namaPenghuni || a.username}
                      </p>
                      <p className="text-xs text-slate-600 truncate">{a.username}</p>
                    </div>
                    <StatusLabel
                      tone={
                        a.statusAkun === 'aktif'
                          ? 'success'
                          : a.statusAkun === 'belum_aktif'
                          ? 'warning'
                          : 'danger'
                      }
                      label={
                        a.statusAkun === 'aktif'
                          ? 'Aktif'
                          : a.statusAkun === 'belum_aktif'
                          ? 'Menunggu Aktivasi'
                          : 'Nonaktif'
                      }
                    />
                  </div>

                  {a.kodeAktivasi ? (
                    <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-slate-50 border border-slate-200">
                      <span className="font-mono font-bold text-slate-900 text-sm break-all">
                        {a.kodeAktivasi}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyCode(a.kodeAktivasi)}
                        className="min-h-[36px] px-3 py-1 text-xs font-semibold bg-white border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg inline-flex items-center gap-1"
                      >
                        <Copy className="w-3.5 h-3.5" />
                        <span>Salin</span>
                      </button>
                    </div>
                  ) : (
                    <p className="text-xs font-display tabular-nums text-slate-600">
                      {a.statusAkun === 'belum_aktif'
                        ? `Batas: ${formatTimestamp(a.aktivasiKadaluarsa)}`
                        : `Aktif: ${formatTimestamp(a.tanggalAktivasi)}`}
                    </p>
                  )}

                  <div className="pt-2 border-t border-slate-100">
                    {a.statusAkun === 'belum_aktif' ? (
                      <button
                        type="button"
                        onClick={() => setRegenTarget(a)}
                        className="w-full min-h-[42px] px-3.5 py-2 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-4 h-4" />
                        <span>Buat Kode Baru</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setToggleTarget(a)}
                        className={`w-full min-h-[42px] px-3.5 py-2 text-xs font-bold rounded-xl border inline-flex items-center justify-center gap-1.5 ${
                          a.statusAkun === 'aktif'
                            ? 'text-red-700 border-red-200 bg-red-50 hover:bg-red-100'
                            : 'text-emerald-800 border-emerald-200 bg-emerald-50 hover:bg-emerald-100'
                        }`}
                      >
                        {a.statusAkun === 'aktif' ? (
                          <>
                            <ShieldAlert className="w-4 h-4" />
                            <span>Nonaktifkan Akun</span>
                          </>
                        ) : (
                          <>
                            <ShieldCheck className="w-4 h-4" />
                            <span>Aktifkan Lagi</span>
                          </>
                        )}
                      </button>
                    )}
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
                  <th className="py-3.5 px-5">Nama & Username</th>
                  <th className="py-3.5 px-5">Status Akun</th>
                  <th className="py-3.5 px-5">Kode Aktivasi</th>
                  <th className="py-3.5 px-5">Batas Waktu / Tanggal Aktif</th>
                  <th className="py-3.5 px-5 text-right">Pengaturan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-[15px]">
                {filtered.map((a) => {
                  const p = a.idPenghuni ? penghuniById.get(a.idPenghuni) : undefined;
                  return (
                    <tr key={a.idAkun} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-bold text-slate-900">{p?.namaPenghuni || a.username}</p>
                        <p className="text-xs text-slate-600">
                          {a.username}
                          {a.email ? ` · ${a.email}` : ''}
                        </p>
                      </td>
                      <td className="py-4 px-5">
                        <StatusLabel
                          tone={
                            a.statusAkun === 'aktif'
                              ? 'success'
                              : a.statusAkun === 'belum_aktif'
                              ? 'warning'
                              : 'danger'
                          }
                          label={
                            a.statusAkun === 'aktif'
                              ? 'Aktif'
                              : a.statusAkun === 'belum_aktif'
                              ? 'Menunggu Aktivasi'
                              : 'Nonaktif'
                          }
                        />
                      </td>
                      <td className="py-4 px-5">
                        {a.kodeAktivasi ? (
                          <div className="inline-flex items-center gap-2">
                            <span className="font-mono font-bold text-slate-900 text-base">
                              {a.kodeAktivasi}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyCode(a.kodeAktivasi)}
                              className="min-h-[34px] px-2.5 py-1 text-xs font-semibold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg inline-flex items-center gap-1"
                            >
                              <Copy className="w-3.5 h-3.5" />
                              <span>Salin</span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-sm text-slate-500">Sudah dipakai</span>
                        )}
                      </td>
                      <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-700">
                        {a.statusAkun === 'belum_aktif'
                          ? `Batas: ${formatTimestamp(a.aktivasiKadaluarsa)}`
                          : `Aktif: ${formatTimestamp(a.tanggalAktivasi)}`}
                      </td>
                      <td className="py-4 px-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          {a.statusAkun === 'belum_aktif' ? (
                            <button
                              type="button"
                              onClick={() => setRegenTarget(a)}
                              className="min-h-[38px] px-3.5 py-1.5 text-xs font-bold text-slate-800 bg-slate-100 hover:bg-slate-200 rounded-xl inline-flex items-center gap-1.5 whitespace-nowrap"
                            >
                              <RefreshCw className="w-4 h-4" />
                              <span>Buat Kode Baru</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setToggleTarget(a)}
                              className={`min-h-[38px] px-3.5 py-1.5 text-xs font-bold rounded-xl border inline-flex items-center gap-1.5 whitespace-nowrap ${
                                a.statusAkun === 'aktif'
                                  ? 'text-red-700 border-red-200 bg-red-50 hover:bg-red-100'
                                  : 'text-emerald-800 border-emerald-200 bg-emerald-50 hover:bg-emerald-100'
                              }`}
                            >
                              {a.statusAkun === 'aktif' ? (
                                <>
                                  <ShieldAlert className="w-4 h-4" />
                                  <span>Nonaktifkan</span>
                                </>
                              ) : (
                                <>
                                  <ShieldCheck className="w-4 h-4" />
                                  <span>Aktifkan Lagi</span>
                                </>
                              )}
                            </button>
                          )}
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

      <ConfirmModal
        open={Boolean(toggleTarget)}
        title={toggleTarget?.statusAkun === 'aktif' ? 'Nonaktifkan Akun Ini?' : 'Aktifkan Kembali Akun?'}
        message={
          toggleTarget?.statusAkun === 'aktif'
            ? `Jika dinonaktifkan, akun ${toggleTarget?.username} tidak akan bisa masuk ke portal penghuni lagi.`
            : `Akun ${toggleTarget?.username} akan dibuka kembali aksesnya.`
        }
        confirmLabel={toggleTarget?.statusAkun === 'aktif' ? 'Ya, Nonaktifkan' : 'Ya, Aktifkan'}
        danger={toggleTarget?.statusAkun === 'aktif'}
        loading={loading}
        onConfirm={handleToggleStatus}
        onClose={() => setToggleTarget(null)}
      />

      <ConfirmModal
        open={Boolean(regenTarget)}
        title="Buat Kode Aktivasi Baru?"
        message={`Kode lama untuk ${regenTarget?.username} akan diganti dengan kode baru yang berlaku selama 7 hari ke depan.`}
        confirmLabel="Ya, Buat Kode Baru"
        loading={loading}
        onConfirm={handleRegen}
        onClose={() => setRegenTarget(null)}
      />
    </div>
  );
}
