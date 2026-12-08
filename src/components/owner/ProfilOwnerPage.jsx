import React, { useEffect, useState } from 'react';
import { KeyRound, Save } from 'lucide-react';
import { changeMyPassword, updateOwnerProfile } from '../../services/kosService';
import { useToast } from '../common/UIPrimitives';

export function ProfilOwnerPage({ profile, onRefresh }) {
  const { showToast } = useToast();
  const [namaOwner, setNamaOwner] = useState(profile?.namaOwner || '');
  const [noTelepon, setNoTelepon] = useState(profile?.noTelepon || '');
  const [alamat, setAlamat] = useState(profile?.alamat || '');
  const [email, setEmail] = useState(profile?.email || '');
  const [saving, setSaving] = useState(false);

  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [savingPass, setSavingPass] = useState(false);

  useEffect(() => {
    if (profile) {
      setNamaOwner(profile.namaOwner || '');
      setNoTelepon(profile.noTelepon || '');
      setAlamat(profile.alamat || '');
      setEmail(profile.email || '');
    }
  }, [profile]);

  if (!profile) {
    return (
      <div className="bg-white border border-slate-200 rounded-2xl p-6 text-base text-slate-600">
        Sedang memuat profil pemilik...
      </div>
    );
  }

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOwnerProfile(profile.idOwner, { namaOwner, noTelepon, alamat, email });
      showToast('success', 'Profil pemilik kos berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui profil.');
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (!currentPass) {
      showToast('error', 'Ketik kata sandi lama Anda terlebih dahulu.');
      return;
    }
    if (newPass.length < 6) {
      showToast('error', 'Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (newPass !== confirmPass) {
      showToast('error', 'Ketikan ulang kata sandi baru belum sama.');
      return;
    }

    setSavingPass(true);
    try {
      await changeMyPassword(currentPass, newPass);
      showToast('success', 'Kata sandi akun Pemilik Kos berhasil diperbarui.');
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memperbarui kata sandi.');
    } finally {
      setSavingPass(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <div className="lg:col-span-7 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Data Pemilik Kos</h2>
          <p className="text-[15px] text-slate-600 mt-1">
            Ubah nama pengelola, nomor WhatsApp/telepon, dan alamat rumah kos Anda.
          </p>
        </div>

        <form onSubmit={handleSave} className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-5">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Nama Pemilik / Pengelola Kos
            </label>
            <input
              type="text"
              value={namaOwner}
              onChange={(e) => setNamaOwner(e.target.value)}
              className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Nomor Telepon / WA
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
                Email / Kontak Cadangan
              </label>
              <input
                type="text"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">Alamat Lengkap Kos</label>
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
              disabled={saving}
              className="w-full sm:w-auto min-h-[48px] px-6 py-3 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
            >
              <Save className="w-4 h-4" />
              <span>{saving ? 'Menyimpan...' : 'Simpan Profil'}</span>
            </button>
          </div>
        </form>
      </div>

      <div className="lg:col-span-5 space-y-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">Keamanan Kata Sandi</h2>
          <p className="text-[15px] text-slate-600 mt-1">
            Ganti kata sandi akun Pemilik Kos kapan saja jika diperlukan.
          </p>
        </div>

        <form onSubmit={handleChangePassword} className="bg-[#F8FAFC] border border-slate-200 rounded-3xl p-6 space-y-4">
          <div>
            <label className="block text-sm font-semibold text-slate-800 mb-1.5">
              Kata Sandi Lama
            </label>
            <input
              type="password"
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              placeholder="Ketik kata sandi saat ini"
              className="w-full min-h-[46px] px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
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
              className="w-full min-h-[46px] px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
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
              className="w-full min-h-[46px] px-4 py-2.5 text-base bg-white border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              required
            />
          </div>
          <button
            type="submit"
            disabled={savingPass}
            className="w-full min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-colors inline-flex items-center justify-center gap-2 disabled:opacity-60"
          >
            <KeyRound className="w-4 h-4" />
            <span>{savingPass ? 'Memperbarui...' : 'Ubah Kata Sandi'}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
