import React, { useMemo, useState } from 'react';
import { Banknote, CheckCircle2, Eye, XCircle } from 'lucide-react';
import { recordCashPayment, verifyTransferPayment } from '../../services/kosService';
import { formatRupiah, formatTanggal, todayIsoDate } from '../../types/kos';
import {
  ConfirmModal,
  EmptyState,
  Modal,
  ProtectedImage,
  StatusLabel,
  useToast,
} from '../common/UIPrimitives';

export function PembayaranPage({
  initialTab = 'verifikasi',
  activeTab,
  onTabChange,
  hideTabs = false,
  pembayarans,
  tagihans,
  penghunis,
  onRefresh,
}) {
  const { showToast } = useToast();
  const [internalTab, setInternalTab] = useState(initialTab);
  const tab = activeTab ?? internalTab;
  const setTab = (next) => {
    setInternalTab(next);
    onTabChange?.(next);
  };

  // Verification modal state
  const [reviewItem, setReviewItem] = useState(null);
  const [catatanVerifikasi, setCatatanVerifikasi] = useState('');
  const [confirmDecision, setConfirmDecision] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  // Cash payment form state
  const [selectedPenghuniId, setSelectedPenghuniId] = useState('');
  const [selectedTagihanId, setSelectedTagihanId] = useState('');
  const [nominalTunai, setNominalTunai] = useState('');
  const [tanggalTunai, setTanggalTunai] = useState(todayIsoDate());
  const [catatanTunai, setCatatanTunai] = useState('');
  const [confirmCashOpen, setConfirmCashOpen] = useState(false);

  const pendingTransfers = useMemo(
    () => pembayarans.filter((p) => p.statusVerifikasi === 'menunggu'),
    [pembayarans]
  );

  const unpaidTagihans = useMemo(
    () => tagihans.filter((t) => t.statusTagihan !== 'lunas' && t.sisaTagihan > 0),
    [tagihans]
  );

  const penghunisWithUnpaid = useMemo(() => {
    const ids = new Set(unpaidTagihans.map((t) => t.idPenghuni));
    return penghunis.filter((p) => ids.has(p.idPenghuni));
  }, [penghunis, unpaidTagihans]);

  const tenantUnpaidBills = useMemo(() => {
    if (!selectedPenghuniId) return [];
    return unpaidTagihans.filter((t) => t.idPenghuni === selectedPenghuniId);
  }, [selectedPenghuniId, unpaidTagihans]);

  const chosenBill = useMemo(
    () => tenantUnpaidBills.find((t) => t.idTagihan === selectedTagihanId) || null,
    [tenantUnpaidBills, selectedTagihanId]
  );

  const handleSelectTenant = (penghuniId) => {
    setSelectedPenghuniId(penghuniId);
    const bills = unpaidTagihans.filter((t) => t.idPenghuni === penghuniId);
    const first = bills[0];
    setSelectedTagihanId(first?.idTagihan || '');
    setNominalTunai(first ? String(first.sisaTagihan) : '');
  };

  const handleSelectBill = (tagihanId) => {
    setSelectedTagihanId(tagihanId);
    const bill = tenantUnpaidBills.find((t) => t.idTagihan === tagihanId);
    if (bill) setNominalTunai(String(bill.sisaTagihan));
  };

  const handleVerify = async () => {
    if (!reviewItem || !confirmDecision) return;
    setSubmitting(true);
    try {
      await verifyTransferPayment({
        idPembayaran: reviewItem.idPembayaran,
        decision: confirmDecision,
        catatanVerifikasi,
      });
      showToast(
        'success',
        confirmDecision === 'diterima'
          ? 'Pembayaran transfer diterima dan sisa tagihan otomatis berkurang.'
          : 'Pembayaran ditolak. Sisa tagihan penghuni tidak berkurang.'
      );
      setConfirmDecision(null);
      setReviewItem(null);
      setCatatanVerifikasi('');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal memverifikasi pembayaran.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmitCash = async () => {
    if (!chosenBill) return;
    const num = Number(nominalTunai);
    if (Number.isNaN(num) || num <= 0 || num > chosenBill.sisaTagihan) {
      showToast('error', 'Nominal harus lebih dari Rp0 dan tidak melebihi sisa tagihan.');
      return;
    }

    setSubmitting(true);
    try {
      await recordCashPayment({
        idTagihan: chosenBill.idTagihan,
        nominalPembayaran: num,
        tanggalPembayaran: tanggalTunai,
        catatanVerifikasi: catatanTunai,
      });
      showToast('success', 'Pembayaran tunai berhasil dicatat dan sisa tagihan berkurang.');
      setConfirmCashOpen(false);
      setNominalTunai('');
      setCatatanTunai('');
      setSelectedTagihanId('');
      setSelectedPenghuniId('');
      await onRefresh();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'Gagal mencatat pembayaran tunai.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900 tracking-tight">Cek Pembayaran & Bayar Tunai</h1>
        <p className="text-[15px] text-slate-600 mt-1">
          Periksa foto bukti transfer dari penghuni, atau catat penerimaan uang tunai secara langsung.
        </p>
      </div>

      {!hideTabs && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 p-1.5 bg-slate-200/70 rounded-2xl max-w-xl">
          <button
            type="button"
            onClick={() => setTab('verifikasi')}
            className={`min-h-[46px] px-4 py-2 text-sm font-bold rounded-xl transition-colors whitespace-nowrap ${
              tab === 'verifikasi'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            1. Cek Transfer Masuk ({pendingTransfers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('tunai')}
            className={`min-h-[46px] px-4 py-2 text-sm font-bold rounded-xl transition-colors whitespace-nowrap ${
              tab === 'tunai'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            2. Catat Uang Tunai
          </button>
        </div>
      )}

      {tab === 'verifikasi' ? (
        pendingTransfers.length === 0 ? (
          <EmptyState
            title="Tidak ada bukti transfer yang menunggu diperiksa"
            description="Jika ada penghuni mengirim foto bukti transfer baru, daftarnya akan muncul di sini."
          />
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="md:hidden space-y-3">
              {pendingTransfers.map((p) => (
                <div
                  key={p.idPembayaran}
                  className="bg-white border border-slate-200 rounded-2xl p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-base font-bold text-slate-900 truncate">{p.namaPenghuni}</p>
                      <p className="text-xs text-slate-600 font-display tabular-nums">
                        Kamar {p.nomorKamar} · Bulan {p.periodeTagihan}
                      </p>
                    </div>
                    <StatusLabel tone="warning" label="Perlu Dicek" />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-sm pt-2 border-t border-slate-100">
                    <span className="text-xs font-display tabular-nums text-slate-600">
                      Dikirim {formatTanggal(p.tanggalPembayaran)}
                    </span>
                    <span className="font-display tabular-nums font-bold text-slate-900 text-base">
                      {formatRupiah(p.nominalPembayaran)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setReviewItem(p);
                      setCatatanVerifikasi('');
                    }}
                    className="w-full min-h-[44px] px-4 py-2 text-sm font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] inline-flex items-center justify-center gap-2"
                  >
                    <Eye className="w-4 h-4" />
                    <span>Periksa Bukti Transfer</span>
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
                    <th className="py-3.5 px-5">Penghuni & Kamar</th>
                    <th className="py-3.5 px-5">Bulan Tagihan</th>
                    <th className="py-3.5 px-5">Tanggal Kirim</th>
                    <th className="py-3.5 px-5 text-right">Jumlah Uang</th>
                    <th className="py-3.5 px-5">Status</th>
                    <th className="py-3.5 px-5 text-right">Tindakan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-[15px]">
                  {pendingTransfers.map((p) => (
                    <tr key={p.idPembayaran} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-4 px-5">
                        <p className="font-bold text-slate-900">{p.namaPenghuni}</p>
                        <p className="text-sm text-slate-600 font-display tabular-nums">Kamar {p.nomorKamar}</p>
                      </td>
                      <td className="py-4 px-5 font-display tabular-nums text-slate-800">{p.periodeTagihan}</td>
                      <td className="py-4 px-5 text-sm font-display tabular-nums text-slate-600">
                        {formatTanggal(p.tanggalPembayaran)}
                      </td>
                      <td className="py-4 px-5 text-right font-display tabular-nums font-bold text-slate-900">
                        {formatRupiah(p.nominalPembayaran)}
                      </td>
                      <td className="py-4 px-5">
                        <StatusLabel tone="warning" label="Perlu Dicek" />
                      </td>
                      <td className="py-4 px-5 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setReviewItem(p);
                            setCatatanVerifikasi('');
                          }}
                          className="min-h-[42px] px-4 py-2 text-sm font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] inline-flex items-center gap-2 whitespace-nowrap"
                        >
                          <Eye className="w-4 h-4" />
                          <span>Periksa Bukti</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          </>
        )
      ) : (
        <div className="max-w-xl bg-white border border-slate-200 rounded-3xl p-6 sm:p-7 space-y-5">
          <div className="flex items-center gap-3 pb-4 border-b border-slate-100">
            <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <Banknote className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Catat Pembayaran Tunai</h2>
              <p className="text-sm text-slate-600">
                Untuk penghuni yang membayar uang tunai langsung kepada pemilik kos.
              </p>
            </div>
          </div>

          {penghunisWithUnpaid.length === 0 ? (
            <p className="text-base text-slate-600 py-2">
              Semua tagihan penghuni saat ini sudah lunas.
            </p>
          ) : (
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                  1. Pilih Nama Penghuni
                </label>
                <select
                  value={selectedPenghuniId}
                  onChange={(e) => handleSelectTenant(e.target.value)}
                  className="w-full min-h-[48px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                >
                  <option value="">-- Tekan untuk memilih nama penghuni --</option>
                  {penghunisWithUnpaid.map((p) => (
                    <option key={p.idPenghuni} value={p.idPenghuni}>
                      {p.namaPenghuni}
                    </option>
                  ))}
                </select>
              </div>

              {selectedPenghuniId && (
                <div>
                  <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                    2. Pilih Tagihan yang Dibayar
                  </label>
                  <select
                    value={selectedTagihanId}
                    onChange={(e) => handleSelectBill(e.target.value)}
                    className="w-full min-h-[48px] px-4 py-2.5 text-base border border-slate-300 rounded-xl bg-white focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                  >
                    {tenantUnpaidBills.map((b) => (
                      <option key={b.idTagihan} value={b.idTagihan}>
                        Kamar {b.nomorKamar} · Bulan {b.periodeTagihan} (Sisa {formatRupiah(b.sisaTagihan)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {chosenBill && (
                <>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">
                    <div>
                      <span className="text-slate-500 text-xs">Tagihan Awal</span>
                      <p className="font-display tabular-nums font-bold text-slate-900 mt-0.5">
                        {formatRupiah(chosenBill.nominal)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500 text-xs">Sudah Masuk</span>
                      <p className="font-display tabular-nums font-bold text-emerald-700 mt-0.5">
                        {formatRupiah(chosenBill.totalDibayar)}
                      </p>
                    </div>
                    <div>
                      <span className="text-slate-500 text-xs">Sisa Tagihan</span>
                      <p className="font-display tabular-nums font-bold text-slate-900 mt-0.5">
                        {formatRupiah(chosenBill.sisaTagihan)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Jumlah Uang Diterima (Rp)
                      </label>
                      <input
                        type="number"
                        min={1}
                        max={chosenBill.sisaTagihan}
                        value={nominalTunai}
                        onChange={(e) => setNominalTunai(e.target.value)}
                        className="w-full min-h-[48px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                        required
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                        Tanggal Terima Uang
                      </label>
                      <input
                        type="date"
                        value={tanggalTunai}
                        onChange={(e) => setTanggalTunai(e.target.value)}
                        className="w-full min-h-[48px] px-4 py-2.5 text-base font-display tabular-nums border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                        required
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                      Catatan (Boleh Kosong)
                    </label>
                    <input
                      type="text"
                      value={catatanTunai}
                      onChange={(e) => setCatatanTunai(e.target.value)}
                      placeholder="Contoh: Bayar tunai lunas / cicilan pertama"
                      className="w-full min-h-[46px] px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
                    />
                  </div>

                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const num = Number(nominalTunai);
                        if (Number.isNaN(num) || num <= 0 || num > chosenBill.sisaTagihan) {
                          showToast(
                            'error',
                            `Jumlah harus antara Rp1 hingga ${formatRupiah(chosenBill.sisaTagihan)}.`
                          );
                          return;
                        }
                        setConfirmCashOpen(true);
                      }}
                      className="w-full sm:w-auto min-h-[48px] px-6 py-3 text-base font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] transition-colors"
                    >
                      Simpan Pembayaran Tunai
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}

      {/* Verify Transfer Modal */}
      <Modal
        open={Boolean(reviewItem)}
        title="Periksa Foto Bukti Transfer"
        onClose={() => setReviewItem(null)}
        maxWidth="max-w-xl"
      >
        {reviewItem && (
          <div className="space-y-5 text-[15px]">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pb-4 border-b border-slate-100">
              <div>
                <p className="text-xs text-slate-500">Penghuni & Kamar</p>
                <p className="font-bold text-slate-900">
                  {reviewItem.namaPenghuni} · {reviewItem.nomorKamar}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Nominal Transfer</p>
                <p className="font-bold text-slate-900 font-display tabular-nums text-lg">
                  {formatRupiah(reviewItem.nominalPembayaran)}
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Untuk Bulan</p>
                <p className="font-display tabular-nums font-semibold text-slate-800">{reviewItem.periodeTagihan}</p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Tanggal Transfer</p>
                <p className="font-display tabular-nums text-slate-800">{formatTanggal(reviewItem.tanggalPembayaran)}</p>
              </div>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold text-slate-800">Foto Bukti dari Penghuni:</p>
              <ProtectedImage
                src={reviewItem.buktiPembayaran}
                alt="Bukti transfer penghuni"
                className="w-full max-h-80 object-contain rounded-2xl border border-slate-200 bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-slate-800 mb-1.5">
                Catatan Pemeriksaan (wajib diisi jika ditolak)
              </label>
              <textarea
                rows={2}
                value={catatanVerifikasi}
                onChange={(e) => setCatatanVerifikasi(e.target.value)}
                placeholder="Contoh: Dana sudah masuk rekening / Foto bukti buram..."
                className="w-full px-4 py-2.5 text-base border border-slate-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#0B1B59]"
              />
            </div>

            <div className="flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  if (!catatanVerifikasi.trim()) {
                    showToast('error', 'Mohon isi alasan penolakan di kolom catatan.');
                    return;
                  }
                  setConfirmDecision('ditolak');
                }}
                className="min-h-[46px] px-5 py-2.5 text-[15px] font-bold text-red-700 bg-white border border-red-300 rounded-xl hover:bg-red-50 inline-flex items-center justify-center gap-2"
              >
                <XCircle className="w-5 h-5" />
                <span>Tolak Bukti</span>
              </button>
              <button
                type="button"
                onClick={() => setConfirmDecision('diterima')}
                className="min-h-[46px] px-5 py-2.5 text-[15px] font-bold bg-[#0B1B59] text-white rounded-xl hover:bg-[#081442] inline-flex items-center justify-center gap-2"
              >
                <CheckCircle2 className="w-5 h-5" />
                <span>Terima Pembayaran</span>
              </button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmModal
        open={Boolean(confirmDecision)}
        title={confirmDecision === 'diterima' ? 'Setujui Pembayaran Ini?' : 'Tolak Pembayaran Ini?'}
        message={
          confirmDecision === 'diterima'
            ? `Uang sebesar ${formatRupiah(reviewItem?.nominalPembayaran || 0)} akan dicatat sah dan langsung mengurangi sisa tagihan penghuni.`
            : `Bukti transfer ini akan ditolak. Sisa tagihan penghuni tidak akan berkurang.`
        }
        confirmLabel={confirmDecision === 'diterima' ? 'Ya, Terima Uang' : 'Ya, Tolak'}
        danger={confirmDecision === 'ditolak'}
        loading={submitting}
        onConfirm={handleVerify}
        onClose={() => setConfirmDecision(null)}
      />

      <ConfirmModal
        open={confirmCashOpen}
        title="Simpan Pembayaran Tunai?"
        message={`Catat uang tunai sebesar ${formatRupiah(Number(nominalTunai || 0))} dari ${chosenBill?.namaPenghuni || ''} (Bulan ${chosenBill?.periodeTagihan || ''})?`}
        confirmLabel="Ya, Simpan"
        loading={submitting}
        onConfirm={handleSubmitCash}
        onClose={() => setConfirmCashOpen(false)}
      />
    </div>
  );
}
