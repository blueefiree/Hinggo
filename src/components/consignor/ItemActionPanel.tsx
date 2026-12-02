'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { rupiah, formatDateTime } from '@/lib/format';
import type { Item, ItemReturn, PriceProposal } from '@/lib/types';

interface Props {
  item: Item;
  proposals: PriceProposal[];
  latestReturn: ItemReturn | null;
  withdrawalFee: number;
}

export function ItemActionPanel({ item, proposals, latestReturn, withdrawalFee }: Props) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function post(url: string, body: Record<string, unknown>) {
    setBusy(true);
    setError('');
    setMessage('');
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? 'Gagal memproses.');
      return false;
    }
    setMessage('Berhasil.');
    router.refresh();
    return true;
  }

  const pendingProposals = proposals.filter((p) => p.answer === 'menunggu');

  return (
    <div className="flex flex-col gap-4">
      {error && <p className="text-sm text-danger">{error}</p>}
      {message && <p className="text-sm text-success">{message}</p>}

      {item.status === 'menunggu_kiriman' && (
        <form
          className="rounded-card border border-gray-200 p-5 flex flex-col gap-3"
          onSubmit={async (e) => {
            e.preventDefault();
            const resi = String(new FormData(e.currentTarget).get('resi') ?? '');
            await post('/api/consignor/resi', { itemId: item.id, resi });
          }}
        >
          <h3 className="text-base font-bold text-ink">Isi resi pengiriman ke Hingo</h3>
          <p className="text-xs text-gray-500">Batas pengisian 2x24 jam sejak pengajuan disetujui. Ongkir ditanggung consignor.</p>
          <input name="resi" required className="field" placeholder="Nomor resi ekspedisi" />
          <button disabled={busy} className="btn-primary">Kirim resi</button>
        </form>
      )}

      {pendingProposals.map((p) => (
        <div key={p.id} className="rounded-card border border-yellow-500 bg-yellow-50 p-5 flex flex-col gap-3">
          <h3 className="text-base font-bold text-ink">Usulan penurunan harga</h3>
          <p className="text-sm text-gray-700">
            Harga usulan: <span className="font-semibold">{rupiah(p.proposed_price)}</span> (dari {rupiah(p.base_price)}).
            Batas respons {formatDateTime(p.response_deadline)}. Tanpa jawaban, usulan dianggap ditolak.
          </p>
          <div className="flex gap-3">
            <button
              disabled={busy}
              className="btn-primary"
              onClick={() => post('/api/consignor/proposal', { proposalId: p.id, action: 'setuju' })}
            >
              Setujui harga baru
            </button>
            <button
              disabled={busy}
              className="btn-secondary"
              onClick={() => post('/api/consignor/proposal', { proposalId: p.id, action: 'tolak' })}
            >
              Tolak, harga tetap
            </button>
          </div>
        </div>
      ))}

      {item.status === 'tayang' && (
        <div className="rounded-card border border-gray-200 p-5 flex flex-col gap-3">
          <h3 className="text-base font-bold text-ink">Tarik barang sebelum masa habis</h3>
          <p className="text-sm text-gray-700">
            Penarikan dikenai biaya penarikan {rupiah(withdrawalFee)} + ongkir kembali, dibayar sebelum barang dikirim balik.
          </p>
          <button
            disabled={busy}
            className="btn-secondary self-start"
            onClick={() => {
              if (confirm('Yakin menarik barang? Biaya penarikan akan ditagihkan.')) {
                post('/api/consignor/withdraw', { itemId: item.id });
              }
            }}
          >
            Ajukan penarikan
          </button>
        </div>
      )}
      {item.status === 'masa_habis' && (
        <div className="rounded-card border border-yellow-500 bg-yellow-50 p-5 flex flex-col gap-4">
          <div>
            <h3 className="text-base font-bold text-ink mb-1">Masa penitipan habis — pilih keputusan</h3>
            <p className="text-xs text-gray-500">Batas keputusan 3x24 jam. Tanpa respons, barang dianggap diambil kembali.</p>
          </div>
          <form
            className="flex flex-col gap-3"
            onSubmit={async (e) => {
              e.preventDefault();
              const price = Number(new FormData(e.currentTarget).get('newPrice'));
              await post('/api/consignor/decision', { itemId: item.id, action: 'perpanjang', newPrice: price });
            }}
          >
            <label className="field-label">Perpanjang 30 hari — harga baru yang disepakati dengan admin</label>
            <input name="newPrice" inputMode="numeric" required className="field" placeholder={`Minimal ${rupiah(item.min_price)}`} />
            <button disabled={busy} className="btn-primary">Perpanjang dengan harga ini</button>
          </form>
          <button
            disabled={busy}
            className="btn-secondary"
            onClick={() => {
              if (confirm('Ambil kembali barang? Ongkir kembali ditanggung consignor.')) {
                post('/api/consignor/decision', { itemId: item.id, action: 'ambil_kembali' });
              }
            }}
          >
            Ambil kembali barang
          </button>
        </div>
      )}

      {item.status === 'menunggu_ongkir_kembali' && latestReturn && (
        <div className="rounded-card border border-gray-200 p-5 flex flex-col gap-3">
          <h3 className="text-base font-bold text-ink">Bayar ongkir kembali</h3>
          <p className="text-sm text-gray-700">
            Total tagihan:{' '}
            <span className="font-semibold">{rupiah(latestReturn.shipping_fee + latestReturn.withdrawal_fee)}</span>{' '}
            (ongkir {rupiah(latestReturn.shipping_fee)}
            {latestReturn.withdrawal_fee ? ` + biaya penarikan ${rupiah(latestReturn.withdrawal_fee)}` : ''}).
            Status bukti: <span className="font-semibold">{latestReturn.proof_status.replace('_', ' ')}</span>.
          </p>
          {latestReturn.proof_status === 'belum_bayar' && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setBusy(true);
                setError('');
                const res = await fetch('/api/consignor/return-payment', { method: 'POST', body: new FormData(e.currentTarget) });
                const data = await res.json().catch(() => ({}));
                setBusy(false);
                if (!res.ok) setError(data.error ?? 'Gagal mengunggah.');
                else {
                  setMessage('Bukti terkirim, menunggu verifikasi admin.');
                  router.refresh();
                }
              }}
              className="flex flex-col gap-3"
            >
              <input type="hidden" name="itemId" value={item.id} />
              <input name="file" type="file" accept="image/*,application/pdf" required className="field py-2.5 text-sm" />
              <button disabled={busy} className="btn-primary">Unggah bukti transfer</button>
            </form>
          )}
          {latestReturn.proof_status === 'menunggu_verifikasi' && (
            <p className="text-sm text-gray-500">Bukti sedang diverifikasi admin. Barang dikirim balik setelah lunas.</p>
          )}
        </div>
      )}
    </div>
  );
}
