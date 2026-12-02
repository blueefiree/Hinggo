'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { rupiah, formatDateTime } from '@/lib/format';
import { allowedTransitions } from '@/lib/transitions';
import { STATUS_LABELS, CHECKLISTS } from '@/lib/status';
import type { ItemStatus, SettingsMap } from '@/lib/types';

function useAction() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  async function run(url: string, init: RequestInit): Promise<boolean> {
    setBusy(true); setError('');
    const res = await fetch(url, init);
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) { setError(data.error ?? 'Gagal.'); return false; }
    router.refresh();
    return true;
  }
  const json = (url: string, body: unknown) =>
    run(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const form = (url: string, fd: FormData) => run(url, { method: 'POST', body: fd });
  return { busy, error, run, json, form };
}

export function ScreeningActions({ itemId, reasons }: { itemId: string; reasons: string[] }) {
  const { busy, error, json } = useAction();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-2">
        <button disabled={busy} className="btn-primary" onClick={() => json(`/api/admin/screening/${itemId}`, { action: 'approve' })}>
          Setujui
        </button>
        <button disabled={busy} className="btn-secondary" onClick={() => setOpen(!open)}>Tolak...</button>
      </div>
      {open && (
        <div className="flex flex-col gap-2 rounded-xl border border-gray-200 p-3">
          <select className="field" value={reason} onChange={(e) => setReason(e.target.value)}>
            <option value="">Pilih alasan baku</option>
            {reasons.map((r) => (
              <option key={r} value={r}>{r}</option>
            ))}
          </select>
          <input className="field" placeholder="Catatan (wajib bila Lainnya)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button disabled={busy || !reason} className="btn-dark" onClick={() => json(`/api/admin/screening/${itemId}`, { action: 'reject', reason, note })}>
            Kirim penolakan
          </button>
        </div>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function TransitionPanel({ itemId, status }: { itemId: string; status: ItemStatus }) {
  const { busy, error, json } = useAction();
  const [note, setNote] = useState('');
  const [rejectionReason, setRejectionReason] = useState('');
  const [returnResi, setReturnResi] = useState('');
  const [returnReason, setReturnReason] = useState('ditolak');
  const allowed = allowedTransitions(status, 'admin').filter((t) => t.to !== 'consignor_dibayar');

  if (allowed.length === 0) return <p className="text-sm text-gray-500">Tidak ada transisi admin yang tersedia untuk status ini.</p>;

  return (
    <div className="flex flex-col gap-3">
      <input className="field" placeholder="Catatan transisi (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />
      {allowed.map((t) => (
        <div key={t.to} className="rounded-xl border border-gray-200 p-3 flex flex-col gap-2">
          <p className="text-sm font-medium text-ink">{STATUS_LABELS[t.to]}</p>
          <p className="text-xs text-gray-500">{t.trigger}</p>
          {t.to === 'ditolak_pengecekan' && (
            <select className="field" value={rejectionReason} onChange={(e) => setRejectionReason(e.target.value)}>
              <option value="">Pilih alasan baku</option>
              {['Barang tidak berfungsi', 'Kondisi tidak sesuai pengajuan', 'Bukti kepemilikan tidak memenuhi syarat', 'Rusak dalam pengiriman', 'Kategori tidak diterima', 'Tidak dikirim tepat waktu', 'Lainnya (catatan wajib)'].map((r) => (
                <option key={r} value={r}>{r}</option>
              ))}
            </select>
          )}
          {t.to === 'menunggu_ongkir_kembali' && (
            <select className="field" value={returnReason} onChange={(e) => setReturnReason(e.target.value)}>
              <option value="ditolak">Ditolak</option>
              <option value="ditarik">Ditarik (biaya penarikan)</option>
              <option value="tidak_diperpanjang">Tidak diperpanjang</option>
              <option value="cacat_tersembunyi">Cacat tersembunyi</option>
            </select>
          )}
          {t.to === 'dikembalikan' && (
            <input className="field" placeholder="Nomor resi pengiriman balik" value={returnResi} onChange={(e) => setReturnResi(e.target.value)} />
          )}
          <button
            disabled={busy}
            className="btn-primary self-start"
            onClick={() => json(`/api/admin/items/${itemId}/transition`, { to: t.to, note, rejectionReason, returnReason, returnResi })}
          >
            Jalankan transisi
          </button>
        </div>
      ))}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function TestReportForm({ itemId, kategori }: { itemId: string; kategori: string }) {
  const { busy, error, form } = useAction();
  const labels = CHECKLISTS[kategori] ?? CHECKLISTS.RAM;
  const [checks, setChecks] = useState<boolean[]>(labels.map(() => true));
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set('checklist', JSON.stringify(labels.map((label, i) => ({ label, ok: checks[i] }))));
        fd.set('passed', checks.every(Boolean) ? '1' : '0');
        await form(`/api/admin/items/${itemId}/test-report`, fd);
      }}
    >
      <p className="text-xs text-gray-500">Checklist kategori {kategori}. Barang tidak bisa Tayang tanpa laporan uji lolos.</p>
      {labels.map((label, i) => (
        <label key={label} className="flex items-center gap-2 text-sm text-ink">
          <input
            type="checkbox" checked={checks[i]}
            onChange={(e) => setChecks((c) => c.map((v, idx) => (idx === i ? e.target.checked : v)))}
            className="w-4 h-4 accent-yellow-500"
          />
          {label}
        </label>
      ))}
      <input name="kelengkapan" className="field" placeholder="Kelengkapan saat diterima" />
      <input name="youtubeUrl" className="field" placeholder="Tautan video YouTube (unlisted)" />
      <input name="photos" type="file" accept="image/*" multiple className="field py-2.5 text-sm" />
      <button disabled={busy} className="btn-primary self-start">Simpan laporan uji</button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </form>
  );
}

export function PriceForm({ itemId, current }: { itemId: string; current: number | null }) {
  const { busy, error, json } = useAction();
  const [price, setPrice] = useState(current ? String(current) : '');
  const [reason, setReason] = useState('');
  return (
    <div className="flex flex-col gap-2">
      <input className="field" inputMode="numeric" placeholder="Harga tayang" value={price} onChange={(e) => setPrice(e.target.value.replace(/\D/g, ''))} />
      <input className="field" placeholder="Alasan (mis. permintaan consignor)" value={reason} onChange={(e) => setReason(e.target.value)} />
      <button disabled={busy || !price} className="btn-primary self-start" onClick={() => json(`/api/admin/items/${itemId}/price`, { price: Number(price), reason })}>
        {current ? 'Ubah harga' : 'Tetapkan harga tayang'}
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function OrderActions({ orderId, status }: { orderId: string; status: string }) {
  const { busy, error, json } = useAction();
  const [resi, setResi] = useState('');
  return (
    <div className="flex flex-col gap-2">
      {status === 'menunggu_verifikasi' && (
        <button disabled={busy} className="btn-primary" onClick={() => json(`/api/admin/orders/${orderId}/verify`, {})}>
          Verifikasi bukti transfer
        </button>
      )}
      {status === 'dibayar' && (
        <div className="flex gap-2">
          <input className="field flex-1" placeholder="Nomor resi pengiriman ke pembeli" value={resi} onChange={(e) => setResi(e.target.value)} />
          <button disabled={busy || !resi} className="btn-primary" onClick={() => json(`/api/admin/orders/${orderId}/ship`, { resi, courier: 'JNE REG (dummy)' })}>
            Kirim
          </button>
        </div>
      )}
      {status === 'dikirim' && (
        <button disabled={busy} className="btn-primary" onClick={() => json(`/api/admin/orders/${orderId}/received`, {})}>
          Isi tanggal terima (mulai garansi)
        </button>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function ClaimResolve({ claimId }: { claimId: string }) {
  const { busy, error, json } = useAction();
  const [result, setResult] = useState('');
  const [note, setNote] = useState('');
  return (
    <div className="flex flex-col gap-2 mt-2">
      <select className="field" value={result} onChange={(e) => setResult(e.target.value)}>
        <option value="">Pilih hasil klaim</option>
        <option value="cacat_tersembunyi">Cacat tersembunyi (consignor tidak dibayar)</option>
        <option value="kesalahan_hingo">Kesalahan Hingo (refund, tayang lagi)</option>
        <option value="kesalahan_pengiriman">Kesalahan pengiriman (urus ekspedisi)</option>
        <option value="tidak_valid">Tidak valid (garansi tetap berjalan)</option>
      </select>
      <input className="field" placeholder="Catatan admin" value={note} onChange={(e) => setNote(e.target.value)} />
      <button disabled={busy || !result} className="btn-primary self-start" onClick={() => json(`/api/admin/claims/${claimId}/resolve`, { result, note })}>
        Tentukan hasil klaim
      </button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function PayoutForm({ orderItemId }: { orderItemId: string }) {
  const { busy, error, form } = useAction();
  return (
    <form
      className="flex flex-col gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const fd = new FormData(e.currentTarget);
        fd.set('orderItemId', orderItemId);
        await form('/api/admin/payouts', fd);
      }}
    >
      <input required name="file" type="file" accept="image/*,application/pdf" className="field py-2.5 text-sm" />
      <button disabled={busy} className="btn-primary self-start">Catat transfer &amp; bukti</button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </form>
  );
}

export function ReturnVerify({ returnId }: { returnId: string }) {
  const { busy, error, json } = useAction();
  return (
    <div className="flex flex-wrap gap-2 items-center">
      <button disabled={busy} className="btn-primary" onClick={() => json(`/api/admin/returns/${returnId}`, { action: 'lunas' })}>Verifikasi lunas</button>
      <button disabled={busy} className="btn-secondary" onClick={() => json(`/api/admin/returns/${returnId}`, { action: 'tolak' })}>Tolak bukti</button>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function UserActions({ userId, aktif }: { userId: string; aktif: boolean }) {
  const { busy, error, json } = useAction();
  const [note, setNote] = useState('');
  return (
    <div className="flex flex-col gap-2">
      {aktif ? (
        <>
          <button disabled={busy} className="btn-secondary" onClick={() => json(`/api/admin/users/${userId}`, { action: 'nonaktif' })}>
            Nonaktifkan
          </button>
          <input className="field" placeholder="Catatan nonaktif paksa (bila ditolak sistem)" value={note} onChange={(e) => setNote(e.target.value)} />
          <button disabled={busy} className="btn-dark" onClick={() => json(`/api/admin/users/${userId}`, { action: 'nonaktif', force: true, note })}>
            Nonaktifkan paksa
          </button>
        </>
      ) : (
        <button disabled={busy} className="btn-primary" onClick={() => json(`/api/admin/users/${userId}`, { action: 'aktif' })}>
          Aktifkan kembali
        </button>
      )}
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}

export function SettingsForm({ settings }: { settings: SettingsMap }) {
  const { busy, error, json } = useAction();
  const [values, setValues] = useState<Record<string, string>>({
    fee_flat: String(settings.fee_flat),
    fee_percent: String(settings.fee_percent),
    fee_threshold: String(settings.fee_threshold),
    shipping_fee_dummy: String(settings.shipping_fee_dummy),
    insurance_threshold: String(settings.insurance_threshold),
    insurance_fee_dummy: String(settings.insurance_fee_dummy),
    withdrawal_fee: String(settings.withdrawal_fee),
    hold_hours: String(settings.hold_hours),
    resi_deadline_hours: String(settings.resi_deadline_hours),
    final_decision_hours: String(settings.final_decision_hours),
    return_payment_hours: String(settings.return_payment_hours),
    proposal_response_days: String(settings.proposal_response_days),
    consignment_days: String(settings.consignment_days),
    extension_days: String(settings.extension_days),
    warranty_days: String(settings.warranty_days),
    demo_speedup: String(settings.demo_speedup),
  });
  return (
    <div className="flex flex-col gap-4">
      <div className="grid lg:grid-cols-3 gap-4">
        {Object.entries(values).map(([key, val]) => (
          <div key={key}>
            <label className="field-label">{key.replaceAll('_', ' ')}</label>
            <input
              className="field" inputMode="numeric" value={val}
              onChange={(e) => setValues((v) => ({ ...v, [key]: e.target.value.replace(/[^\d.]/g, '') }))}
            />
          </div>
        ))}
      </div>
      <button
        disabled={busy}
        className="btn-primary self-start"
        onClick={() => {
          const body: Record<string, number> = {};
          for (const [k, v] of Object.entries(values)) body[k] = Number(v);
          json('/api/admin/settings', body);
        }}
      >
        Simpan pengaturan
      </button>
      <p className="text-xs text-gray-500">
        demo_speedup = percepatan jadwal untuk demo (mis. 1440 berarti 1 hari dipercepat menjadi 1 menit). Perubahan
        dipakai pada perhitungan berikutnya.
      </p>
      {error && <p className="text-xs text-danger">{error}</p>}
    </div>
  );
}
