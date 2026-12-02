import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { OrderActions } from '@/components/admin/AdminActions';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDateTime, orderCode, rupiah } from '@/lib/format';
import type { Item, Order, OrderItem } from '@/lib/types';

export const revalidate = 0;

const ORDER_STATUS_LABEL: Record<string, string> = {
  menunggu_pembayaran: 'Menunggu pembayaran',
  menunggu_verifikasi: 'Menunggu verifikasi',
  dibayar: 'Dibayar, dikemas',
  dikirim: 'Dikirim',
  selesai: 'Selesai',
  dibatalkan: 'Dibatalkan',
};

export default async function TransaksiPage() {
  const admin = createAdminClient();
  const [{ data: ordersRaw }, { data: itemsRaw }, { data: returnsRaw }] = await Promise.all([
    admin.from('orders').select('*').order('created_at', { ascending: false }).limit(50),
    admin.from('items').select('*').in('status', ['dalam_perjalanan', 'diterima_diuji', 'menunggu_ongkir_kembali', 'ditolak_pengecekan']),
    admin.from('item_returns').select('*, items(merek,model,status)').order('created_at', { ascending: false }).limit(30),
  ]);
  const orders = (ordersRaw ?? []) as Order[];
  const orderIds = orders.map((o) => o.id);
  const { data: oisRaw } = orderIds.length
    ? await admin.from('order_items').select('*, items(merek,model)').in('order_id', orderIds)
    : { data: [] };
  const items = (itemsRaw ?? []) as Item[];

  return (
    <div className="flex flex-col gap-8">
      <section>
        <h1 className="text-h2 font-bold text-ink">Transaksi &amp; pengiriman</h1>
        <p className="text-sm text-gray-500">Verifikasi pembayaran, isi resi, isi tanggal terima.</p>
        <div className="flex flex-col gap-4 mt-4">
          {orders.length === 0 && <p className="text-sm text-gray-500">Belum ada pesanan.</p>}
          {orders.map((o) => {
            const its = ((oisRaw ?? []) as unknown as (OrderItem & { items?: { merek: string; model: string } })[]).filter((x) => x.order_id === o.id);
            return (
              <div key={o.id} className="rounded-card border border-gray-200 bg-white p-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-ink">{orderCode(o.id, o.created_at)} · {ORDER_STATUS_LABEL[o.status]}</p>
                    <p className="text-xs text-gray-500">{formatDateTime(o.created_at)} · total {rupiah(o.total)} · {o.address_recipient}</p>
                    <p className="text-xs text-gray-700 mt-1">{its.map((i) => `${i.items?.merek} ${i.items?.model}`).join(', ')}</p>
                  </div>
                  <div className="text-xs text-gray-500">Batas tahan: {formatDateTime(o.hold_until)}</div>
                </div>
                <div className="mt-3">
                  <OrderActions orderId={o.id} status={o.status} />
                </div>
                {o.status === 'menunggu_verifikasi' && (
                  <form
                    action={async () => { 'use server'; }}
                    className="hidden"
                  />
                )}
              </div>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="text-h3 font-semibold text-ink">Barang di gudang (perlu tindakan)</h2>
        <div className="grid lg:grid-cols-2 gap-4 mt-3">
          {items.map((i) => (
            <Link key={i.id} href={`/admin/barang/${i.id}`} className="rounded-card border border-gray-200 bg-white p-4 flex items-center justify-between gap-3 hover:border-gray-300">
              <div>
                <p className="text-sm font-semibold text-ink">{i.merek} {i.model}</p>
                <p className="text-xs text-gray-500">{i.kategori} · {rupiah(i.list_price ?? i.desired_price)}</p>
              </div>
              <StatusBadge status={i.status} size="sm" />
            </Link>
          ))}
          {items.length === 0 && <p className="text-sm text-gray-500">Tidak ada barang menunggu tindakan.</p>}
        </div>
      </section>

      <section>
        <h2 className="text-h3 font-semibold text-ink">Pengembalian &amp; ongkir kembali</h2>
        <div className="flex flex-col gap-3 mt-3">
          {((returnsRaw ?? []) as Record<string, unknown>[]).map((r) => {
            const rel = r as unknown as {
              id: string; reason: string; shipping_fee: number; withdrawal_fee: number; proof_status: string;
              return_resi: string | null; items?: { merek: string; model: string; status: string };
            };
            return (
              <div key={rel.id} className="rounded-card border border-gray-200 bg-white p-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-ink">{rel.items?.merek} {rel.items?.model}</p>
                  <p className="text-xs text-gray-500">
                    Alasan {rel.reason} · ongkir {rupiah(rel.shipping_fee)}
                    {rel.withdrawal_fee ? ` + penarikan ${rupiah(rel.withdrawal_fee)}` : ''} · bukti {rel.proof_status.replace('_', ' ')}
                    {rel.return_resi ? ` · resi balik ${rel.return_resi}` : ''}
                  </p>
                </div>
                <Link href={`/admin/barang/${(r as { item_id: string }).item_id}`} className="btn-secondary">Kelola barang</Link>
              </div>
            );
          })}
          {((returnsRaw ?? []) as unknown[]).length === 0 && <p className="text-sm text-gray-500">Belum ada pengembalian.</p>}
        </div>
      </section>
    </div>
  );
}
