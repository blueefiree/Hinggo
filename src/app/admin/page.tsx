import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { getSettings } from '@/lib/settings';
import { STATUS_LABELS } from '@/lib/status';
import { rupiah } from '@/lib/format';
import type { Claim, Item, ItemStatus } from '@/lib/types';

export const revalidate = 0;

export default async function AdminDashboard() {
  const admin = createAdminClient();
  const settings = await getSettings();
  const [{ data: itemsRaw }, { data: ois }, { data: claims }, { data: orders }] = await Promise.all([
    admin.from('items').select('*'),
    admin.from('order_items').select('fee,sale_price'),
    admin.from('claims').select('*').is('result', null),
    admin.from('orders').select('*').in('status', ['menunggu_pembayaran', 'menunggu_verifikasi', 'dibayar', 'dikirim']),
  ]);
  const items = (itemsRaw ?? []) as Item[];
  const totalFee = (ois ?? []).reduce((s, o) => s + Number(o.fee), 0);
  const counts = new Map<ItemStatus, number>();
  for (const it of items) counts.set(it.status, (counts.get(it.status) ?? 0) + 1);

  const tasks = [
    { label: 'Pengajuan baru (screening)', count: items.filter((i) => i.status === 'diajukan').length, href: '/admin/screening' },
    { label: 'Paket tiba, siap diuji', count: items.filter((i) => i.status === 'dalam_perjalanan').length, href: '/admin/transaksi' },
    { label: 'Bukti transfer menunggu verifikasi', count: (orders ?? []).filter((o) => o.status === 'menunggu_verifikasi').length, href: '/admin/transaksi' },
    { label: 'Klaim baru', count: (claims ?? []).length, href: '/admin/klaim' },
    { label: 'Siap dibayar ke consignor', count: items.filter((i) => i.status === 'siap_dibayar').length, href: '/admin/pembayaran' },
    { label: 'Bukti ongkir kembali menunggu verifikasi', count: 0, href: '/admin/transaksi' },
  ];

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-h2 font-bold text-ink">Dasbor admin</h1>
        <p className="text-sm text-gray-500">Ringkasan barang, fee, dan tugas yang menunggu tindakan.</p>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-card border border-gray-200 bg-white p-5">
          <p className="text-xs text-gray-500">Total barang</p>
          <p className="text-2xl font-extrabold text-ink">{items.length}</p>
        </div>
        <div className="rounded-card border border-gray-200 bg-white p-5">
          <p className="text-xs text-gray-500">Tayang</p>
          <p className="text-2xl font-extrabold text-ink">{counts.get('tayang') ?? 0}</p>
        </div>
        <div className="rounded-card border border-gray-200 bg-white p-5">
          <p className="text-xs text-gray-500">Total fee (semua penjualan)</p>
          <p className="text-2xl font-extrabold text-ink">{rupiah(totalFee)}</p>
        </div>
        <div className="rounded-card border border-gray-200 bg-white p-5">
          <p className="text-xs text-gray-500">Pesanan berjalan</p>
          <p className="text-2xl font-extrabold text-ink">{(orders ?? []).length}</p>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <div className="rounded-card border border-gray-200 bg-white p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Tugas menunggu tindakan</h2>
          <ul className="flex flex-col divide-y divide-gray-100">
            {tasks.map((t) => (
              <li key={t.label}>
                <Link href={t.href} className="flex items-center justify-between py-3 text-sm hover:text-ink">
                  <span className="text-gray-700">{t.label}</span>
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${t.count > 0 ? 'bg-yellow-100 text-ink' : 'bg-gray-100 text-gray-500'}`}>
                    {t.count}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="rounded-card border border-gray-200 bg-white p-6">
          <h2 className="text-h3 font-semibold text-ink mb-4">Barang per status</h2>
          <div className="grid grid-cols-2 gap-2 text-sm">
            {[...counts.entries()].map(([status, n]) => (
              <div key={status} className="flex justify-between rounded-lg bg-gray-100 px-3 py-1.5">
                <span className="text-gray-700 truncate">{STATUS_LABELS[status]}</span>
                <b className="text-ink">{n}</b>
              </div>
            ))}
            {counts.size === 0 && <p className="text-gray-500">Belum ada barang.</p>}
          </div>
          <p className="text-xs text-gray-500 mt-4">
            Fee aktif: {rupiah(settings.fee_flat)} (≤ {rupiah(settings.fee_threshold)}) atau {settings.fee_percent}%. Percepatan demo: {settings.demo_speedup}x.
          </p>
        </div>
      </div>
    </div>
  );
}
