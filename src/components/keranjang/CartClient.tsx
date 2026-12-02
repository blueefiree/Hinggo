'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { artForCategory } from '@/lib/status';
import { rupiah } from '@/lib/format';

interface CartRow {
  itemId: string;
  merek: string;
  model: string;
  kondisi: string;
  kategori: string;
  list_price: number;
  status: string;
}

export function CartClient({
  rows, shipping, insuranceThreshold, insuranceFee,
}: {
  rows: CartRow[]; shipping: number; insuranceThreshold: number; insuranceFee: number;
}) {
  const [selected, setSelected] = useState<string[]>(rows.map((r) => r.itemId));
  const [busy, setBusy] = useState<string | null>(null);
  const router = useRouter();

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  const allChecked = selected.length === rows.length && rows.length > 0;

  async function remove(itemId: string) {
    setBusy(itemId);
    await fetch(`/api/cart?itemId=${itemId}`, { method: 'DELETE' });
    setSelected((s) => s.filter((x) => x !== itemId));
    setBusy(null);
    router.refresh();
  }

  const selectedRows = rows.filter((r) => selected.includes(r.itemId));
  const harga = selectedRows.reduce((s, r) => s + r.list_price, 0);
  const asuransi = selectedRows.some((r) => r.list_price > insuranceThreshold) ? insuranceFee : 0;
  const total = harga + (selectedRows.length ? shipping : 0) + asuransi;

  if (rows.length === 0) {
    return (
      <div className="rounded-card border border-dashed border-gray-300 p-10 text-center">
        <p className="text-sm text-gray-500 mb-4">Keranjangmu masih kosong.</p>
        <Link href="/katalog" className="btn-primary">Jelajahi katalog</Link>
      </div>
    );
  }

  return (
    <div className="grid lg:grid-cols-[1fr_360px] gap-6 items-start">
      <div className="flex flex-col gap-6">
        <div className="rounded-card border border-gray-200 p-6">
          <div className="flex items-center justify-between border-b border-gray-200 pb-4">
            <label className="flex items-center gap-3 text-sm text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={allChecked}
                onChange={() => setSelected(allChecked ? [] : rows.map((r) => r.itemId))}
                className="w-4 h-4 accent-yellow-500"
              />
              Pilih semua ({rows.length} barang)
            </label>
            <span className="text-[13px] text-gray-500">Stok hanya 1 tiap barang</span>
          </div>
          <div className="divide-y divide-gray-100">
            {rows.map((r) => {
              const available = r.status === 'tayang';
              return (
                <div key={r.itemId} className="py-4 flex gap-4">
                  <input
                    type="checkbox"
                    checked={selected.includes(r.itemId)}
                    onChange={() => toggle(r.itemId)}
                    className="w-4 h-4 mt-2 accent-yellow-500"
                  />
                  <div className="w-[92px] h-[92px] rounded-xl bg-yellow-50 flex items-center justify-center overflow-hidden shrink-0">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={artForCategory(r.kategori)} alt={r.model} className="w-full h-full object-contain p-1" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-500">{r.merek}</p>
                    <Link href={`/produk/${r.itemId}`} className="text-[15px] font-semibold text-ink hover:underline">
                      {r.model}
                    </Link>
                    <p className="text-xs text-gray-500">{r.kondisi} · 1 barang</p>
                    <p className="text-base font-extrabold text-ink mt-1">{rupiah(r.list_price)}</p>
                    {!available && <p className="text-xs text-danger mt-1">Tidak tersedia — barang sudah terjual/ditahan</p>}
                  </div>
                  <div className="flex flex-col items-end justify-between">
                    <button onClick={() => remove(r.itemId)} disabled={busy === r.itemId} className="text-[13px] text-danger hover:underline">
                      Hapus
                    </button>
                    <div className="flex items-center rounded-full border border-gray-300 h-8 text-sm">
                      <span className="px-3 text-gray-500">−</span>
                      <span className="px-1">1</span>
                      <span className="px-3 text-gray-300">+</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-gray-500 pt-4 border-t border-gray-200">
            Barang preloved hanya tersedia 1. Selesaikan checkout sebelum diambil orang lain.
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-4">
        <div className="rounded-card border border-gray-200 p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Ringkasan pembayaran</h2>
          <dl className="text-sm flex flex-col gap-3 mb-4">
            <div className="flex justify-between"><dt className="text-gray-700">Harga barang</dt><dd>{rupiah(harga)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-700">Ongkir (dummy)</dt><dd>{rupiah(selectedRows.length ? shipping : 0)}</dd></div>
            <div className="flex justify-between">
              <dt className="text-gray-700">Asuransi pengiriman</dt>
              <dd>{asuransi ? rupiah(asuransi) : 'Tidak perlu'}</dd>
            </div>
          </dl>
          <div className="flex justify-between border-t border-gray-200 pt-4 mb-4">
            <span className="text-sm text-gray-700">Total pembayaran</span>
            <span className="text-xl font-extrabold text-ink">{rupiah(total)}</span>
          </div>
          {selected.length === 0 ? (
            <button disabled className="btn-primary w-full">Pilih barang dulu</button>
          ) : (
            <Link href={`/checkout?items=${selected.join(',')}`} className="btn-primary w-full">
              Lanjut checkout ({selected.length})
            </Link>
          )}
          <p className="text-xs text-gray-500 mt-3">Tidak ada biaya tersembunyi. Semua pembayaran dilakukan di Hingo.</p>
        </div>

        <div className="rounded-card bg-yellow-50 px-5 py-4 flex gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-shield.svg" alt="" className="w-4 h-4 mt-0.5 shrink-0" />
          <div>
            <p className="text-sm font-bold text-ink">Dicek dan dikirim tim kami</p>
            <p className="text-[13px] leading-5 text-gray-700">
              Barang titipan dicek dan disimpan tim Hingo sebelum dijual. Kami mengemas dan mengirim pesananmu.
            </p>
          </div>
        </div>

        <p className="text-xs text-gray-500">
          Estimasi ongkir ke alamat utamamu. Ongkir memakai nilai dummy yang diatur admin Hingo dan bisa diganti
          integrasi ekspedisi nanti.
        </p>
        <Link href="/katalog" className="btn-secondary self-start">← Lanjut jelajah barang</Link>
      </div>
    </div>
  );
}
