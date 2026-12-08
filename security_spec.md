# Security Specification & Payload TDD — Sistem Informasi Manajemen Kos

## 1. Data Invariants

1. **Role Separation (Owner vs Tenant)**: Only verified Owner (`gheaaisyahwindraswari@student.unmul.ac.id` or registered admin doc) may access or mutate `/owner`, `/kamar` writes, `/sewa` writes, all `/penghuni`, or approve/reject `/pembayaran` and `/laporan_kerusakan`.
2. **Tenant Isolation**: An active Tenant (`statusAkun == 'aktif'`) may only read their own `/akun`, `/penghuni`, `/kamar` (assigned via active sewa), `/sewa`, `/tagihan`, `/pembayaran`, and `/laporan_kerusakan` documents.
3. **No Free Self-Registration**: Tenants cannot create `/akun`, `/penghuni`, or `/uid_to_penghuni` arbitrarily; activation requires claiming an un-expired `/aktivasi_codes/{kode}` created by Owner in an atomic transaction.
4. **Payment Integrity**:
   - Tenants can only create `'transfer'` payments with `statusVerifikasi == 'menunggu'`, `buktiPembayaran` present, and `0 < nominalPembayaran <= tagihan.sisaTagihan`.
   - Tenants cannot approve their own payments or mutate `totalDibayar`/`sisaTagihan` on `/tagihan`.
   - Payment history (`/pembayaran`) and damage reports (`/laporan_kerusakan`) cannot be deleted.
5. **Immutable Audit Fields & Server Timestamps**: `createdAt` must equal `request.time` on creation and never change on update; `updatedAt` must equal `request.time` on every write.

## 2. The "Dirty Dozen" Adversarial Payloads (Expected: PERMISSION_DENIED)

1. **Identity Spoofing on Payment**: Tenant A submits `pembayaran` with `idPenghuni = "tenant_B"`.
2. **Self-Approval on Payment**: Tenant creates `pembayaran` with `statusVerifikasi = "diterima"` or updates an existing payment to `"diterima"`.
3. **Overpayment Bypass**: Tenant submits `nominalPembayaran = 5000000` on a bill where `sisaTagihan = 500000`.
4. **Privilege Escalation on Akun**: Tenant updates their `/akun/{id}` adding `role: "owner"` or setting `statusAkun: "aktif"` after being deactivated.
5. **Shadow / Ghost Field Injection**: Tenant updates `/penghuni/{id}` with `{ namaPenghuni: "Budi", isAdmin: true }`.
6. **Blanket Collection Scraping**: Tenant executes `list` query on `/penghuni`, `/akun`, `/aktivasi_codes`, or `/pembayaran` without scoping to their own `idPenghuni`.
7. **Unverified Email Spoofing**: Request with matching Owner email where `request.auth.token.email_verified == false`.
8. **ID Poisoning**: Creating `/kamar/{id}` with a 500-character or special-character document ID.
9. **Orphaned Activation Claim**: User creates `/uid_to_penghuni/{uid}` directly without atomically consuming a valid `/aktivasi_codes/{kode}` and updating `/akun/{idAkun}`.
10. **Terminal State Mutation**: Owner/Tenant attempts to edit `nominalPembayaran` after `statusVerifikasi` is already `'diterima'` or `'ditolak'`, or Tenant attempts to edit a `'selesai'` damage report.
11. **PII Leak via Kamar/Sewa**: Tenant A reads `/kamar/{kamarB}` occupied by Tenant B or `/sewa/{sewaB}`.
12. **History Deletion**: Tenant or Owner attempts `delete` on `/pembayaran/{id}` or `/laporan_kerusakan/{id}`.
