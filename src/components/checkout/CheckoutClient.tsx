'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { artForCategory } from '@/lib/status';
import { rupiah } from '@/lib/format';

interface CheckoutItem { id: string; merek: string; model: string; kondisi: string; kategori: string; list_price: number }

export function CheckoutClient({
  items, shipping, insurance, bank, profile,
}: {
  items: CheckoutItem[];
  shipping: number;
  insurance: number;
  bank: { bank: string; number: string; holder: string };
  profile: { address_recipient: string | null; address_phone: string | null; address_full: string | null };
}) {
  const [recipient, setRecipient] = useState(profile.address_recipient ?? '');
  const [phone, setPhone] = useState(profile.address_phone ?? '');
  const [full, setFull] = useState(profile.address_full ?? '');
  const [note, setNote] = useState('');
  const [editing, setEditing] = useState(!profile.address_full);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const router = useRouter();

  const harga = items.reduce((s, i) => s + i.list_price, 0);
  const total = harga + shipping + insurance;

  async function submit() {
    setError('');
    setLoading(true);
    const res = await fetch('/api/checkout', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemIds: items.map((i) => i.id), note, address: { recipient, phone, full } }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? 'Gagal membuat pesanan.');
      setLoading(false);
      return;
    }
    router.push(`/pesanan/${data.orderId}`);
    router.refresh();
  }

  return (
    <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
      <div className="flex flex-col gap-6">
        <div className="rounded-card border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-h3 font-semibold text-ink">Alamat pengiriman</h2>
            <button onClick={() => setEditing(!editing)} className="text-[13px] text-gray-700 underline">
              {editing ? 'Selesai' : 'Ubah'}
            </button>
          </div>
          <span className="chip chip-active pointer-events-none mb-4">Rumah · Utama</span>
          {editing ? (
            <div className="flex flex-col gap-3 mt-4">
              <div>
                <label className="field-label">Nama penerima</label>
                <input className="field" value={recipient} onChange={(e) => setRecipient(e.target.value)} placeholder="Nama penerima" />
              </div>
              <div>
                <label className="field-label">Nomor HP</label>
                <input className="field" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812xxxx" />
              </div>
              <div>
                <label className="field-label">Alamat lengkap</label>
                <textarea className="field h-24 py-3" value={full} onChange={(e) => setFull(e.target.value)} placeholder="Jalan, RT/RW, kelurahan, kota, kode pos" />
              </div>
            </div>
          ) : (
            <div className="text-sm text-gray-700">
              <p className="text-ink font-semibold">{recipient} · {phone}</p>
              <p>{full}</p>
            </div>
          )}
        </div>

        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Barang pesanan</h2>
          <div className="flex flex-col divide-y divide-gray-100">
            {items.map((i) => (
              <div key={i.id} className="flex gap-4 py-3">
                <div className="w-[72px] h-[72px] rounded-xl bg-yellow-50 flex items-center justify-center shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={artForCategory(i.kategori)} alt={i.model} className="w-full h-full object-contain p-1" />
                </div>
                <div className="flex-1">
                  <p className="text-xs text-gray-500">{i.merek}</p>
                  <p className="text-sm font-semibold text-ink">{i.model}</p>
                  <p className="text-xs text-gray-500">{i.kondisi} · 1 barang</p>
                </div>
                <p className="text-sm font-extrabold text-ink">{rupiah(i.list_price)}</p>
              </div>
            ))}
          </div>
          <div className="mt-4">
            <label className="field-label" htmlFor="note">Catatan untuk tim (opsional)</label>
            <input id="note" className="field" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Contoh: mohon bubble wrap tambahan" />
          </div>
        </div>

        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Pengiriman</h2>
          <div className="rounded-xl border border-yellow-500 bg-yellow-100/60 p-4 flex items-center justify-between">
            <div>
              <p className="text-sm font-semibold text-ink">Ongkir dummy (diatur admin)</p>
              <p className="text-xs text-gray-500">Dikirim dari Hingo Jakarta Selatan</p>
            </div>
            <p className="text-sm font-semibold text-ink">{rupiah(shipping)}</p>
          </div>
          {insurance > 0 && (
            <div className="rounded-xl border border-gray-200 p-4 flex items-center justify-between mt-3">
              <div>
                <p className="text-sm font-semibold text-ink">Perlindungan pengiriman (otomatis)</p>
                <p className="text-xs text-gray-500">Wajib untuk barang di atas Rp500.000.</p>
              </div>
              <p className="text-sm font-semibold text-ink">{rupiah(insurance)}</p>
            </div>
          )}
        </div>

        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Metode pembayaran</h2>
          <div className="rounded-xl border border-yellow-500 bg-yellow-100/60 p-4">
            <p className="text-sm font-semibold text-ink">Transfer bank manual</p>
            <p className="text-sm text-gray-700">{bank.bank} {bank.number} a.n. {bank.holder}</p>
          </div>
          <p className="text-[13px] text-gray-700 mt-3">Upload bukti transfer setelah pesanan dibuat (foto bukti transfer, maks. 10 MB).</p>
          <div className="rounded-xl bg-yellow-50 p-4 mt-3 flex gap-3">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5" />
            <p className="text-[13px] leading-5 text-ink">
              Verifikasi admin 1x24 jam. Pembayaran ditahan 24 jam setelah checkout; tanpa bukti transfer, pesanan
              dibatalkan otomatis dan barang kembali tayang.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Ringkasan pembayaran</h2>
          <dl className="text-sm flex flex-col gap-3 mb-4">
            <div className="flex justify-between"><dt className="text-gray-700">Harga barang</dt><dd>{rupiah(harga)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-700">Ongkir (dummy)</dt><dd>{rupiah(shipping)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-700">Asuransi pengiriman</dt><dd>{insurance ? rupiah(insurance) : '-'}</dd></div>
          </dl>
          <div className="flex justify-between border-t border-gray-200 pt-4 mb-4">
            <span className="text-sm text-gray-700">Total pembayaran</span>
            <span className="text-xl font-extrabold text-ink">{rupiah(total)}</span>
          </div>
          {error && <p className="text-sm text-danger mb-2">{error}</p>}
          <button onClick={submit} disabled={loading || editing || !recipient || !phone || !full} className="btn-primary w-full">
            {loading ? 'Memproses...' : 'Buat pesanan & unggah bukti'}
          </button>
          <p className="text-xs text-gray-500 mt-3">Tidak ada biaya tersembunyi. Semua pembayaran dilakukan di Hingo.</p>
        </div>

        <div className="rounded-card bg-yellow-50 px-5 py-4 flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-ink">Dicek dan dikirim tim kami</p>
            <p className="text-[13px] leading-5 text-gray-700">
              Barang titipan dicek dan disimpan tim Hingo sebelum dijual. Hubungi CS bila ada kendala.
            </p>
          </div>
        </div>

        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-3">Alur pesanan</h2>
          <ol className="text-sm text-gray-700 flex flex-col gap-2">
            <li>1. Transfer ke {bank.bank} Hingo.</li>
            <li>2. Upload bukti transfer.</li>
            <li>3. Admin verifikasi 1x24 jam, barang dikirim.</li>
          </ol>
        </div>

        <p className="text-xs text-gray-500">
          Dengan membayar, kamu menyetujui syarat transaksi dan ketentuan layanan Hingo.
        </p>
      </div>
    </div>
  );
}