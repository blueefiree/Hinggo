import Link from 'next/link';
import { requireUser } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { StatusBadge } from '@/components/StatusBadge';
import { formatDateTime, orderCode, rupiah } from '@/lib/format';
import type { Item, Order } from '@/lib/types';

export const revalidate = 0;

export default async function PesananListPage() {
  const session = await requireUser().catch(() => null);
  const admin = createAdminClient();
  if (!session) {
    return (
      <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-16 text-center">
        <p className="text-sm text-gray-500 mb-4">Masuk untuk melihat pesananmu.</p>
        <Link href="/masuk?next=/pesanan" className="btn-primary">Masuk</Link>
      </div>
    );
  }

  const { data: orders } = await admin
    .from('orders').select('*').eq('buyer_id', session.userId).order('created_at', { ascending: false });
  const orderIds = (orders ?? []).map((o) => o.id);
  const { data: orderItems } = orderIds.length
    ? await admin.from('order_items').select('*, items(*), claims(id,result)').in('order_id', orderIds)
    : { data: [] as unknown[] };

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
      <p className="text-xs text-gray-500 mb-2">TRANSAKSI / RIWAYAT PESANAN</p>
      <h1 className="text-h2 font-bold text-ink mb-1">Pesananmu</h1>
      <p className="text-sm text-gray-500 mb-6">Semua pesanan dan statusnya.</p>

      {(orders ?? []).length === 0 ? (
        <div className="rounded-card border border-dashed border-gray-300 p-10 text-center">
          <p className="text-sm text-gray-500 mb-4">Belum ada pesanan.</p>
          <Link href="/katalog" className="btn-primary">Jelajahi katalog</Link>
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {(orders ?? []).map((order: Order) => {
            const items = ((orderItems ?? []) as Record<string, unknown>[])
              .filter((oi) => oi.order_id === order.id)
              .map((oi) => ({
                oi: oi as unknown as {
                  id: string; sale_price: number; item: Item;
                  claims: { id: string; result: string | null }[];
                },
              }));
            const list = ((orderItems ?? []) as Record<string, unknown>[])
              .filter((oi) => oi.order_id === order.id)
              .map((oi) => ({ id: String(oi.id), item: (oi as unknown as { items: Item }).items }));
            return (
              <Link key={order.id} href={`/pesanan/${order.id}`} className="rounded-card border border-gray-200 p-5 hover:border-gray-300">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                  <div>
                    <p className="text-xs text-gray-500">{orderCode(order.id, order.created_at)} · {formatDateTime(order.created_at)}</p>
                    <p className="text-sm font-semibold text-ink">
                      {order.status === 'menunggu_pembayaran' && 'Menunggu pembayaran'}
                      {order.status === 'menunggu_verifikasi' && 'Menunggu verifikasi admin'}
                      {order.status === 'dibayar' && 'Dibayar, dikemas'}
                      {order.status === 'dikirim' && 'Dikirim'}
                      {order.status === 'selesai' && 'Selesai'}
                      {order.status === 'dibatalkan' && 'Dibatalkan'}
                    </p>
                  </div>
                  <p className="text-sm font-extrabold text-ink">{rupiah(order.total)}</p>
                </div>
                <div className="flex flex-wrap gap-2">
                  {list.map(({ id, item }) => (
                    <span key={id} className="inline-flex items-center gap-2 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
                      {item?.merek} {item?.model} <StatusBadge status={item?.status ?? 'diajukan'} size="sm" />
                    </span>
                  ))}
                  {items.some((x) => x.oi.claims?.length > 0) && (
                    <span className="text-xs text-danger">Ada klaim pada pesanan ini</span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
