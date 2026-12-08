import React, { Component, createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  HelpCircle,
  ImageOff,
  Info,
  X,
  XCircle,
} from 'lucide-react';
import { fetchProtectedImageObjectUrl } from '../../services/uploadService';

// --- ERROR BOUNDARY ---

export class ErrorBoundary extends Component {
  state = { hasError: false, message: '' };

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error.message || 'Terjadi kesalahan pada aplikasi.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#F2F6FB] flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-7 space-y-4">
            <div className="flex items-center gap-3 text-red-700">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h2 className="text-lg font-bold">Tampilan Tidak Dapat Dimuat</h2>
            </div>
            <p className="text-base text-slate-600 leading-relaxed">
              Aplikasi mengalami kendala sementara. Silakan tekan tombol di bawah untuk memuat ulang halaman.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full min-h-[48px] px-5 py-3 text-base font-semibold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors"
            >
              Muat Ulang Halaman
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

// --- TOAST CONTEXT ---

const ToastContext = createContext({ showToast: () => {} });

export function useToast() {
  return useContext(ToastContext);
}

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const showToast = useCallback((type, message) => {
    const id = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, type, message }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 5000);
  }, []);

  return (
    <ToastContext.Provider value={{ showToast }}>
      {children}
      <div className="fixed bottom-20 lg:bottom-6 inset-x-4 sm:inset-x-auto sm:right-6 z-50 flex flex-col gap-2.5 sm:max-w-md sm:w-full pointer-events-none">
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className="pointer-events-auto bg-white border border-slate-200 rounded-2xl px-5 py-4 shadow-md flex items-start gap-3.5 text-[15px]"
          >
            {t.type === 'success' && <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />}
            {t.type === 'error' && <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />}
            {t.type === 'info' && <Info className="w-5 h-5 text-[#0B1B59] shrink-0 mt-0.5" />}
            <span className="text-slate-900 font-medium flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              aria-label="Tutup pemberitahuan"
              onClick={() => setToasts((prev) => prev.filter((x) => x.id !== t.id))}
              className="p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

// --- MODAL & CONFIRM DIALOG ---

export function Modal({
  open,
  title,
  onClose,
  children,
  maxWidth = 'max-w-lg',
}) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-40 flex items-start sm:items-center justify-center bg-slate-900/45 p-3 sm:p-4 overflow-y-auto">
      <div
        className={`w-full ${maxWidth} bg-white border border-slate-200 rounded-2xl shadow-xl overflow-hidden my-auto`}
      >
        <div className="flex items-center justify-between gap-3 px-4 sm:px-6 py-3.5 sm:py-4 border-b border-slate-200 bg-slate-50/70">
          <h3 className="text-base sm:text-lg font-bold text-slate-900 truncate">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup jendela"
            className="min-h-[40px] px-3 rounded-xl text-sm font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-200/70 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <X className="w-4 h-4" />
            <span>Tutup</span>
          </button>
        </div>
        <div className="p-4 sm:p-6 max-h-[82vh] overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmModal({
  open,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  danger = false,
  loading = false,
  onConfirm,
  onClose,
}) {
  if (!open) return null;
  return (
    <Modal open={open} title={title} onClose={onClose} maxWidth="max-w-md">
      <div className="space-y-6">
        <p className="text-base text-slate-700 leading-relaxed">{message}</p>
        <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3">
          <button
            type="button"
            disabled={loading}
            onClick={onClose}
            className="min-h-[44px] px-5 py-2.5 text-[15px] font-semibold text-slate-700 bg-white border border-slate-300 rounded-xl hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={onConfirm}
            className={`min-h-[44px] px-5 py-2.5 text-[15px] font-semibold text-white rounded-xl transition-colors whitespace-nowrap shrink-0 disabled:opacity-60 ${
              danger ? 'bg-red-600 hover:bg-red-700' : 'bg-[#0B1B59] hover:bg-[#081442]'
            }`}
          >
            {loading ? 'Sedang Memproses...' : confirmLabel}
          </button>
        </div>
      </div>
    </Modal>
  );
}

// --- STATUS INDICATOR (ZERO-PILL: CLEAN ICON + READABLE TEXT) ---

export function StatusLabel({ tone, label }) {
  const colorMap = {
    success: 'text-emerald-700',
    warning: 'text-amber-700',
    danger: 'text-red-700',
    neutral: 'text-slate-600',
  };

  return (
    <span className={`inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap ${colorMap[tone]}`}>
      {tone === 'success' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
      {tone === 'warning' && <Clock className="w-4 h-4 shrink-0" />}
      {tone === 'danger' && <XCircle className="w-4 h-4 shrink-0" />}
      {tone === 'neutral' && <Info className="w-4 h-4 shrink-0" />}
      <span>{label}</span>
    </span>
  );
}

// --- GUIDED STEP TRACKER (ELDER-FRIENDLY PROGRESS BAR) ---

export function StepProgress({
  steps,
  currentStep,
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5">
      <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-3">
        {steps.map((step, idx) => {
          const stepNum = idx + 1;
          const isDone = stepNum < currentStep;
          const isActive = stepNum === currentStep;
          return (
            <div key={step.title} className="flex items-start gap-3">
              <div
                className={`w-8 h-8 rounded-xl flex items-center justify-center text-sm font-bold shrink-0 ${
                  isDone
                    ? 'bg-emerald-600 text-white'
                    : isActive
                    ? 'bg-[#0B1B59] text-white'
                    : 'bg-slate-100 text-slate-500 border border-slate-200'
                }`}
              >
                {isDone ? <Check className="w-4 h-4" /> : stepNum}
              </div>
              <div className="min-w-0">
                <p
                  className={`text-sm font-semibold leading-snug ${
                    isActive || isDone ? 'text-slate-900' : 'text-slate-500'
                  }`}
                >
                  {step.title}
                </p>
                {step.subtitle && (
                  <p className="text-xs text-slate-500 leading-snug mt-0.5">{step.subtitle}</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// --- HELP GUIDE MODAL (PANDUAN SINGKAT RAMAH LANSIA) ---

export function HelpGuideModal({
  open,
  title,
  intro,
  items,
  onClose,
}) {
  return (
    <Modal open={open} title={title} onClose={onClose} maxWidth="max-w-xl">
      <div className="space-y-5">
        <div className="p-4 rounded-2xl bg-[#EEF4FF] border border-blue-200 flex items-start gap-3">
          <BookOpen className="w-5 h-5 text-[#0B1B59] shrink-0 mt-0.5" />
          <p className="text-[15px] text-slate-800 leading-relaxed">{intro}</p>
        </div>

        <div className="space-y-3">
          {items.map((item) => (
            <div
              key={item.step}
              className="p-4 rounded-2xl border border-slate-200 bg-white flex items-start gap-3.5"
            >
              <div className="w-8 h-8 rounded-xl bg-[#0B1B59] text-white font-bold text-sm flex items-center justify-center shrink-0">
                {item.step}
              </div>
              <div className="space-y-1">
                <h4 className="text-[15px] font-bold text-slate-900">{item.title}</h4>
                <p className="text-sm text-slate-600 leading-relaxed">{item.description}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="flex justify-end pt-1">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[44px] px-6 py-2.5 text-[15px] font-semibold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors"
          >
            Mengerti, Tutup Panduan
          </button>
        </div>
      </div>
    </Modal>
  );
}

export function SidebarHelpBox({
  title = 'Butuh Bantuan?',
  description = 'Lihat langkah-langkah mudah cara memakai aplikasi ini.',
  buttonLabel = 'Buka Panduan',
  onOpenHelp,
}) {
  return (
    <div className="rounded-2xl bg-gradient-to-br from-[#EEF4FF] to-[#E0ECFF] border border-blue-200 p-4 space-y-2.5">
      <div className="flex items-center gap-2 text-[#0B1B59]">
        <HelpCircle className="w-5 h-5 shrink-0" />
        <p className="text-sm font-bold">{title}</p>
      </div>
      <p className="text-xs text-slate-700 leading-relaxed">{description}</p>
      <button
        type="button"
        onClick={onOpenHelp}
        className="w-full min-h-[40px] px-3 py-2 text-xs font-bold bg-white text-[#0B1B59] border border-blue-200 rounded-xl hover:bg-[#0B1B59] hover:text-white transition-colors"
      >
        {buttonLabel}
      </button>
    </div>
  );
}

// --- PROTECTED IMAGE VIEWER (FETCHES VIA BEARER TOKEN) ---

export function ProtectedImage({
  src,
  alt,
  className = 'w-full h-48 object-cover rounded-xl border border-slate-200',
}) {
  const [objectUrl, setObjectUrl] = useState(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let createdUrl = null;
    setObjectUrl(null);
    setError(false);

    if (!src) return;

    fetchProtectedImageObjectUrl(src)
      .then((url) => {
        if (!active) {
          URL.revokeObjectURL(url);
          return;
        }
        createdUrl = url;
        setObjectUrl(url);
      })
      .catch(() => {
        if (active) setError(true);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [src]);

  if (!src) return null;

  if (error) {
    return (
      <div className="w-full h-40 rounded-xl border border-slate-200 bg-slate-50 flex flex-col items-center justify-center gap-2 text-slate-600 text-sm p-4">
        <ImageOff className="w-5 h-5" />
        <span>Gambar tidak dapat dimuat</span>
      </div>
    );
  }

  if (!objectUrl) {
    return (
      <div className="w-full h-40 rounded-xl border border-slate-200 bg-slate-100 flex items-center justify-center text-sm text-slate-500">
        Memuat foto lampiran...
      </div>
    );
  }

  return <img src={objectUrl} alt={alt} referrerPolicy="no-referrer" className={className} />;
}

// --- EMPTY STATE & SKELETON ---

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
}) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 text-center space-y-3">
      <h3 className="text-lg font-bold text-slate-900">{title}</h3>
      <p className="text-[15px] text-slate-600 max-w-md mx-auto leading-relaxed">{description}</p>
      {actionLabel && onAction && (
        <div className="pt-2">
          <button
            type="button"
            onClick={onAction}
            className="min-h-[44px] px-5 py-2.5 text-[15px] font-semibold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors"
          >
            {actionLabel}
          </button>
        </div>
      )}
    </div>
  );
}

export function TableSkeleton({ rows = 4 }) {
  return (
    <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
      <div className="p-4 border-b border-slate-200 bg-slate-50 h-12" />
      <div className="divide-y divide-slate-100">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="px-5 py-4 flex items-center gap-4">
            <div className="h-4 bg-slate-100 rounded w-1/4" />
            <div className="h-4 bg-slate-100 rounded w-1/3" />
            <div className="h-4 bg-slate-100 rounded w-1/5 ml-auto" />
          </div>
        ))}
      </div>
    </div>
  );
}
