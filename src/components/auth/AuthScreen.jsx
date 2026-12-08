import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Eye,
  EyeOff,
  HelpCircle,
  KeyRound,
  Lock,
  LogIn,
  ShieldCheck,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { isValidUsername, normalizeUsername } from '../../lib/apiClient';
import {
  activateTenantAccount,
  claimFirstOwnerAccount,
  isOwnerAccountClaimed,
  loginWithUsername,
  lookupActivationCode,
} from '../../services/kosService';
import { formatTimestamp } from '../../types/kos';
import {
  HelpGuideModal,
  StepProgress,
  useToast,
} from '../common/UIPrimitives';

const AUTH_GUIDE_ITEMS = [
  {
    step: '1',
    title: 'Cara Masuk Pemilik Kos & Penghuni Lama',
    description:
      'Cukup ketik Username dan Kata Sandi Anda di tab "Masuk ke Akun", lalu tekan tombol "Masuk Sekarang".',
  },
  {
    step: '2',
    title: 'Jika Baru Pertama Kali Menyiapkan Kos (Pemilik)',
    description:
      'Jika belum pernah membuat akun Pemilik Kos, pilih tombol "Buat Akun Pemilik" untuk menentukan Username dan Kata Sandi pengelola utama.',
  },
  {
    step: '3',
    title: 'Untuk Penghuni Baru (Aktivasi Pertama Kali)',
    description:
      'Pilih tab "Aktivasi Penghuni", masukkan Kode Aktivasi dari Pemilik Kos (contoh: KOS-DEMO01), lalu buat Username dan Kata Sandi Anda sendiri.',
  },
];

export function AuthScreen({ initialTab = 'login', onBackToHome, onAuthSuccess }) {
  const { showToast } = useToast();
  const [tab, setTab] = useState(initialTab);
  const [loading, setLoading] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [ownerClaimed, setOwnerClaimed] = useState(true);
  const [checkingClaim, setCheckingClaim] = useState(true);
  const [authFormError, setAuthFormError] = useState(null);

  useEffect(() => {
    setTab(initialTab);
    setAuthFormError(null);
  }, [initialTab]);

  const switchTab = (nextTab) => {
    setTab(nextTab);
    setAuthFormError(null);
  };

  // Login state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [showLoginPass, setShowLoginPass] = useState(false);

  // First-time Owner setup state
  const [ownerNama, setOwnerNama] = useState('');
  const [ownerUsername, setOwnerUsername] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [ownerConfirmPass, setOwnerConfirmPass] = useState('');
  const [ownerTelepon, setOwnerTelepon] = useState('');
  const [ownerAlamat, setOwnerAlamat] = useState('');
  const [showOwnerPass, setShowOwnerPass] = useState(false);

  // Tenant activation state
  const [kode, setKode] = useState('');
  const [kodeInfo, setKodeInfo] = useState(null);
  const [kodeError, setKodeError] = useState(null);
  const [tenantUsername, setTenantUsername] = useState('');
  const [tenantPassword, setTenantPassword] = useState('');
  const [tenantConfirmPassword, setTenantConfirmPassword] = useState('');
  const [showTenantPass, setShowTenantPass] = useState(false);

  useEffect(() => {
    let mounted = true;
    isOwnerAccountClaimed()
      .then((claimed) => {
        if (mounted) setOwnerClaimed(claimed);
      })
      .finally(() => {
        if (mounted) setCheckingClaim(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const handleLogin = async (e) => {
    e.preventDefault();
    setAuthFormError(null);

    if (!loginUsername.trim()) {
      const msg = 'Ketik Username Anda terlebih dahulu.';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }
    if (!loginPassword) {
      const msg = 'Ketik Kata Sandi Anda terlebih dahulu.';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }

    setLoading(true);
    try {
      const session = await loginWithUsername(loginUsername, loginPassword);
      onAuthSuccess(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal masuk ke sistem.';
      setAuthFormError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCreateOwner = async (e) => {
    e.preventDefault();
    setAuthFormError(null);

    if (ownerNama.trim().length < 2) {
      const msg = 'Nama Pemilik Kos minimal 2 huruf.';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }
    if (!isValidUsername(ownerUsername)) {
      const msg = 'Username minimal 3 huruf/angka (contoh: pemilik atau ibu_rahma).';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }
    if (ownerPassword.length < 6) {
      const msg = 'Kata sandi minimal 6 huruf atau angka.';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }
    if (ownerPassword !== ownerConfirmPass) {
      const msg = 'Ketikan ulang kata sandi belum sama.';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }

    const cleanUsername = normalizeUsername(ownerUsername);
    setLoading(true);
    try {
      const session = await claimFirstOwnerAccount({
        namaOwner: ownerNama,
        username: cleanUsername,
        password: ownerPassword,
        noTelepon: ownerTelepon || '081234567890',
        alamat: ownerAlamat || 'Alamat Kos Utama',
      });
      showToast('success', 'Akun Pemilik Kos berhasil dibuat. Selamat datang!');
      setOwnerClaimed(true);
      onAuthSuccess(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat akun Pemilik Kos.';
      setAuthFormError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const handleCheckKode = async (e) => {
    e.preventDefault();
    setAuthFormError(null);
    setKodeError(null);
    setKodeInfo(null);

    if (!kode.trim()) {
      setKodeError('Masukkan kode aktivasi yang diberikan oleh Pemilik Kos.');
      return;
    }

    setLoading(true);
    try {
      const info = await lookupActivationCode(kode);
      if (!info) {
        setKodeError('Kode aktivasi tidak ditemukan. Mohon periksa kembali huruf dan angkanya.');
        return;
      }
      if (info.status !== 'belum_aktif') {
        setKodeError('Kode aktivasi ini sudah pernah dipakai atau dinonaktifkan.');
        return;
      }
      if (new Date(info.aktivasiKadaluarsa).getTime() <= Date.now()) {
        setKodeError('Masa berlaku kode sudah habis. Minta kode baru kepada Pemilik Kos.');
        return;
      }
      setKodeInfo(info);
      if (info.suggestedUsername && !tenantUsername) {
        setTenantUsername(info.suggestedUsername);
      }
    } catch (err) {
      setKodeError(err instanceof Error ? err.message : 'Gagal memeriksa kode aktivasi.');
    } finally {
      setLoading(false);
    }
  };

  const handleCompleteActivation = async (e) => {
    e.preventDefault();
    if (!kodeInfo) return;
    setAuthFormError(null);

    if (!isValidUsername(tenantUsername)) {
      const msg = 'Username minimal 3 huruf/angka (contoh: budi_a101).';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }
    if (tenantPassword.length < 6) {
      const msg = 'Kata sandi minimal 6 huruf atau angka.';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }
    if (tenantPassword !== tenantConfirmPassword) {
      const msg = 'Ketikan ulang kata sandi belum sama.';
      setAuthFormError(msg);
      showToast('error', msg);
      return;
    }

    const cleanUsername = normalizeUsername(tenantUsername);
    setLoading(true);
    try {
      const session = await activateTenantAccount({
        kode: kodeInfo.kode,
        username: cleanUsername,
        password: tenantPassword,
      });
      showToast('success', 'Akun penghuni berhasil diaktifkan. Selamat datang!');
      onAuthSuccess(session);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gagal mengaktifkan akun penghuni.';
      setAuthFormError(msg);
      showToast('error', msg);
    } finally {
      setLoading(false);
    }
  };

  const activationStep = !kodeInfo ? 1 : 2;

  return (
    <div className="min-h-screen bg-[#F2F6FB] flex flex-col justify-center p-2.5 sm:p-6 lg:p-10 overflow-x-clip">
      <div className="max-w-lg w-full mx-auto bg-white rounded-2xl sm:rounded-[28px] shadow-[0_24px_60px_-28px_rgba(11,27,89,0.2)] border border-slate-200/70 overflow-x-clip">
        {/* Top Header */}
        <header className="px-3.5 sm:px-6 h-14 sm:h-16 border-b border-slate-100 flex items-center justify-between gap-2 bg-white rounded-t-2xl sm:rounded-t-[28px]">
          <div className="h-8 sm:h-10 overflow-hidden flex items-center min-w-0 shrink-0">
            <img
              src="/assets/aistudio/KOSTLY_Home_Comfort_Logo_4bf07415.png"
              alt="KOSTLY — Kelola Kos, Lebih Praktis"
              className="h-[58px] sm:h-[74px] w-auto object-contain"
            />
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            {onBackToHome && (
              <button
                type="button"
                onClick={onBackToHome}
                className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-slate-700 bg-[#F2F6FB] border border-slate-200 rounded-xl hover:bg-slate-200/70 transition-colors inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-4 h-4 shrink-0" />
                <span>Beranda</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="min-h-[38px] sm:min-h-[40px] px-2.5 sm:px-3.5 py-1.5 text-xs sm:text-sm font-semibold text-[#0B1B59] bg-[#EEF4FC] border border-blue-200/80 rounded-xl hover:bg-[#0B1B59] hover:text-white transition-colors inline-flex items-center gap-1 sm:gap-1.5 whitespace-nowrap shrink-0"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span>Panduan</span>
            </button>
          </div>
        </header>

        <main className="p-4 sm:p-7">
          {/* Direct Sign-In & Activation Form */}
          <section>
            <div className="w-full space-y-5">
              {/* Segmented Tabs */}
              <div className="grid grid-cols-2 gap-1.5 p-1.5 bg-[#EEF3FA] rounded-2xl">
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className={`min-h-[44px] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                    tab === 'login'
                      ? 'bg-[#0B1B59] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#0B1B59]'
                  }`}
                >
                  Masuk ke Akun
                </button>
                <button
                  type="button"
                  onClick={() => switchTab('aktivasi')}
                  className={`min-h-[44px] px-2.5 sm:px-4 py-2 text-xs sm:text-sm font-bold rounded-xl transition-colors text-center leading-tight sm:whitespace-nowrap ${
                    tab === 'aktivasi'
                      ? 'bg-[#0B1B59] text-white shadow-sm'
                      : 'text-slate-700 hover:text-[#0B1B59]'
                  }`}
                >
                  Aktivasi Penghuni
                </button>
              </div>

              {authFormError && (
                <div
                  role="alert"
                  className="p-4 rounded-2xl border border-red-300 bg-red-50 text-red-950 flex items-start gap-2.5"
                >
                  <AlertCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
                  <p className="text-sm font-bold leading-relaxed">{authFormError}</p>
                </div>
              )}

              {tab === 'login' && (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <h1 className="text-xl sm:text-2xl font-bold text-[#0B1B59]">
                      Masuk ke Akun
                    </h1>
                    <p className="text-sm sm:text-[15px] text-slate-600">
                      Masukkan username dan kata sandi Anda.
                    </p>
                  </div>

                  {!checkingClaim && !ownerClaimed && (
                    <div className="p-4 rounded-2xl bg-[#EEF4FC] border border-blue-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                      <div className="space-y-0.5">
                        <p className="text-sm font-bold text-[#0B1B59]">
                          Baru pertama kali membuka aplikasi?
                        </p>
                        <p className="text-xs text-slate-600">
                          Pemilik Kos belum terdaftar. Buat akun pengelola sekarang.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => switchTab('buat_owner')}
                        className="min-h-[42px] px-4 py-2 text-sm font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0"
                      >
                        <UserPlus className="w-4 h-4" />
                        <span>Buat Akun Pemilik</span>
                      </button>
                    </div>
                  )}

                  <form onSubmit={handleLogin} className="space-y-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        Username
                      </label>
                      <input
                        type="text"
                        value={loginUsername}
                        onChange={(e) => setLoginUsername(e.target.value)}
                        placeholder="Ketik username (contoh: pemilik atau budi_a101)"
                        autoComplete="username"
                        className="w-full min-h-[48px] px-4 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6] transition-colors"
                        required
                      />
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        Kata Sandi
                      </label>
                      <div className="relative">
                        <input
                          type={showLoginPass ? 'text' : 'password'}
                          value={loginPassword}
                          onChange={(e) => setLoginPassword(e.target.value)}
                          placeholder="Ketik kata sandi Anda"
                          autoComplete="current-password"
                          className="w-full min-h-[48px] pl-4 pr-24 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6] transition-colors"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowLoginPass((v) => !v)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[36px] px-3 text-xs font-bold text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-lg inline-flex items-center gap-1"
                        >
                          {showLoginPass ? (
                            <>
                              <EyeOff className="w-4 h-4" />
                              <span>Tutup</span>
                            </>
                          ) : (
                            <>
                              <Eye className="w-4 h-4" />
                              <span>Lihat</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    <div className="space-y-2.5 pt-1">
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[50px] px-5 py-3 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60 shadow-sm"
                      >
                        <LogIn className="w-5 h-5" />
                        <span>{loading ? 'Sedang Memeriksa...' : 'Masuk Sekarang'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => switchTab('aktivasi')}
                        className="w-full min-h-[48px] px-5 py-2.5 text-sm sm:text-[15px] font-bold bg-[#147AD6] text-white rounded-xl hover:bg-[#0F69BD] transition-colors flex items-center justify-center gap-2"
                      >
                        <KeyRound className="w-4 h-4" />
                        <span>Penghuni Baru? Aktifkan Kode Masuk</span>
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {tab === 'buat_owner' && (
                <div className="space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold text-[#0B1B59]">Buat Akun Pemilik Kos</h2>
                      <p className="text-sm text-slate-600 mt-0.5">
                        Pengaturan 1 kali untuk pengelola utama kos.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => switchTab('login')}
                      className="text-sm font-bold text-[#147AD6] hover:underline sm:whitespace-nowrap"
                    >
                      Kembali Masuk
                    </button>
                  </div>

                  <form onSubmit={handleCreateOwner} className="space-y-4">
                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        Nama Pemilik / Pengelola Kos
                      </label>
                      <input
                        type="text"
                        value={ownerNama}
                        onChange={(e) => setOwnerNama(e.target.value)}
                        placeholder="Contoh: Ibu Rahma"
                        className="w-full min-h-[46px] px-4 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                        required
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          Buat Username Masuk
                        </label>
                        <input
                          type="text"
                          value={ownerUsername}
                          onChange={(e) => setOwnerUsername(e.target.value)}
                          placeholder="Contoh: pemilik"
                          className="w-full min-h-[46px] px-4 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                          required
                        />
                        {ownerUsername.trim() && (
                          <p className="text-xs text-slate-600 mt-1">
                            Dipakai masuk:{' '}
                            <strong className="font-display">{normalizeUsername(ownerUsername)}</strong>
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          No. HP / WhatsApp
                        </label>
                        <input
                          type="text"
                          value={ownerTelepon}
                          onChange={(e) => setOwnerTelepon(e.target.value)}
                          placeholder="0812xxxxxxxx"
                          className="w-full min-h-[46px] px-4 py-2.5 text-base font-display tabular-nums bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-sm font-bold text-slate-800 mb-1.5">
                        Alamat Rumah Kos
                      </label>
                      <input
                        type="text"
                        value={ownerAlamat}
                        onChange={(e) => setOwnerAlamat(e.target.value)}
                        placeholder="Contoh: Jl. Melati No. 12"
                        className="w-full min-h-[46px] px-4 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          Buat Kata Sandi
                        </label>
                        <div className="relative">
                          <input
                            type={showOwnerPass ? 'text' : 'password'}
                            value={ownerPassword}
                            onChange={(e) => setOwnerPassword(e.target.value)}
                            placeholder="Minimal 6 karakter"
                            className="w-full min-h-[46px] pl-4 pr-16 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowOwnerPass((v) => !v)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 px-2 py-1 text-xs font-bold text-slate-600 hover:text-slate-900"
                          >
                            {showOwnerPass ? 'Tutup' : 'Lihat'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          Ketik Ulang Kata Sandi
                        </label>
                        <input
                          type={showOwnerPass ? 'text' : 'password'}
                          value={ownerConfirmPass}
                          onChange={(e) => setOwnerConfirmPass(e.target.value)}
                          placeholder="Samakan kata sandi"
                          className="w-full min-h-[46px] px-4 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                          required
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={loading}
                      className="w-full min-h-[50px] px-5 py-3 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                    >
                      <ShieldCheck className="w-5 h-5" />
                      <span>{loading ? 'Sedang Menyimpan...' : 'Simpan & Masuk sebagai Pemilik'}</span>
                    </button>
                  </form>
                </div>
              )}

              {tab === 'aktivasi' && (
                <div className="space-y-5">
                  <div className="space-y-1">
                    <h2 className="text-xl sm:text-2xl font-bold text-[#0B1B59]">
                      Verifikasi Kode Penghuni
                    </h2>
                    <p className="text-sm sm:text-[15px] text-slate-600">
                      Masukkan Kode Aktivasi dari Pemilik Kos lalu buat Username dan Kata Sandi Anda.
                    </p>
                  </div>

                  <StepProgress
                    currentStep={activationStep}
                    steps={[
                      { title: '1. Kode Aktivasi', subtitle: 'Dari pemilik kos' },
                      { title: '2. Buat Akun', subtitle: 'Username & sandi' },
                    ]}
                  />

                  {!kodeInfo ? (
                    <form onSubmit={handleCheckKode} className="space-y-4">
                      <div className="bg-white border border-slate-200/80 rounded-2xl p-4 sm:p-5 space-y-3">
                        <label className="block text-sm font-bold text-slate-800 text-center">
                          Masukkan Kode Aktivasi Anda
                        </label>
                        <input
                          type="text"
                          value={kode}
                          onChange={(e) => setKode(e.target.value.toUpperCase())}
                          placeholder="KOS-DEMO01"
                          className="w-full min-h-[56px] px-4 py-3 text-xl font-mono font-bold tracking-[0.16em] text-center uppercase bg-[#F4F7FC] border-2 border-[#C8D8EE] rounded-xl text-[#0B1B59] focus:bg-white focus:border-[#147AD6] focus:outline-none"
                          required
                        />
                        {kodeError && (
                          <p className="text-sm text-red-700 font-semibold text-center">{kodeError}</p>
                        )}
                      </div>
                      <button
                        type="submit"
                        disabled={loading}
                        className="w-full min-h-[50px] px-5 py-3 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                      >
                        <span>{loading ? 'Memeriksa Kode...' : 'Periksa Kode Aktivasi'}</span>
                        <ArrowRight className="w-5 h-5" />
                      </button>
                    </form>
                  ) : (
                    <form onSubmit={handleCompleteActivation} className="space-y-4">
                      <div className="p-4 rounded-2xl border border-emerald-200 bg-[#ECFDF5] space-y-2 text-sm">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-emerald-800 font-medium inline-flex items-center gap-1.5">
                            <UserCheck className="w-4 h-4 shrink-0" />
                            <span>Nama Penghuni</span>
                          </span>
                          <span className="font-bold text-slate-900">{kodeInfo.namaPenghuni}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-emerald-800">Berlaku Sampai</span>
                          <span className="font-display tabular-nums text-slate-800">
                            {formatTimestamp(kodeInfo.aktivasiKadaluarsa)}
                          </span>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          Buat Username Masuk Anda
                        </label>
                        <input
                          type="text"
                          value={tenantUsername}
                          onChange={(e) => setTenantUsername(e.target.value)}
                          placeholder="Contoh: budi_a101"
                          className="w-full min-h-[46px] px-4 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                          required
                        />
                        {tenantUsername.trim() && (
                          <p className="text-xs text-slate-600 mt-1">
                            Username untuk login nanti:{' '}
                            <strong className="font-display">{normalizeUsername(tenantUsername)}</strong>
                          </p>
                        )}
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          Buat Kata Sandi Baru
                        </label>
                        <div className="relative">
                          <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                          <input
                            type={showTenantPass ? 'text' : 'password'}
                            value={tenantPassword}
                            onChange={(e) => setTenantPassword(e.target.value)}
                            placeholder="Minimal 6 huruf atau angka"
                            className="w-full min-h-[46px] pl-10 pr-20 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                            required
                          />
                          <button
                            type="button"
                            onClick={() => setShowTenantPass((v) => !v)}
                            className="absolute right-2 top-1/2 -translate-y-1/2 min-h-[34px] px-2.5 text-xs font-bold text-slate-700 bg-white border border-slate-200 rounded-lg"
                          >
                            {showTenantPass ? 'Tutup' : 'Lihat'}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-sm font-bold text-slate-800 mb-1.5">
                          Ketik Ulang Kata Sandi
                        </label>
                        <input
                          type={showTenantPass ? 'text' : 'password'}
                          value={tenantConfirmPassword}
                          onChange={(e) => setTenantConfirmPassword(e.target.value)}
                          placeholder="Samakan dengan kata sandi di atas"
                          className="w-full min-h-[46px] px-4 py-2.5 text-base bg-[#F4F7FC] border border-[#DCE5F2] rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#147AD6]"
                          required
                        />
                      </div>

                      <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-3 pt-1">
                        <button
                          type="button"
                          onClick={() => setKodeInfo(null)}
                          className="min-h-[48px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50"
                        >
                          Ganti Kode
                        </button>
                        <button
                          type="submit"
                          disabled={loading}
                          className="flex-1 min-h-[48px] px-5 py-2.5 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors disabled:opacity-60"
                        >
                          {loading ? 'Sedang Mengaktifkan...' : 'Aktifkan & Masuk'}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              )}
            </div>
          </section>
        </main>
      </div>

      <HelpGuideModal
        open={helpOpen}
        title="Panduan Singkat Cara Masuk"
        intro="Aplikasi KOSTLY memakai Username dan Kata Sandi agar mudah diingat dan langsung bisa digunakan."
        items={AUTH_GUIDE_ITEMS}
        onClose={() => setHelpOpen(false)}
      />
    </div>
  );
}
