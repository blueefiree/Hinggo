import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { PayoutForm } from '@/components/admin/AdminActions';
import { formatDateTime, rupiah } from '@/lib/format';
import type { Item, OrderItem } from '@/lib/types';

export const revalidate = 0;

export default async function PembayaranPage() {
  const admin = createAdminClient();
  const { data: itemsRaw } = await admin.from('items').select('*').eq('status', 'siap_dibayar');
  const items = (itemsRaw ?? []) as Item[];
  const ids = items.map((i) => i.id);
  const { data: oisRaw } = ids.length
    ? await admin.from('order_items').select('*').in('item_id', ids).order('created_at', { ascending: false })
    : { data: [] as OrderItem[] };
  const { data: profiles } = ids.length
    ? await admin.from('profiles').select('id,nama,bank_name,bank_account,bank_holder').in('id', [...new Set(items.map((i) => i.consignor_id))])
    : { data: [] };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2 font-bold text-ink">Antrean pembayaran consignor</h1>
        <p className="text-sm text-gray-500">Hanya barang berstatus Siap dibayar ke consignor yang tampil di sini.</p>
      </div>
      {items.length === 0 && <p className="text-sm text-gray-500">Tidak ada pembayaran menunggu.</p>}
      {items.map((item) => {
        const oi = ((oisRaw ?? []) as OrderItem[]).find((o) => o.item_id === item.id);
        const p = (profiles ?? []).find((x) => x.id === item.consignor_id);
        return (
          <div key={item.id} className="rounded-card border border-gray-200 bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-ink">{item.merek} {item.model}</p>
                <p className="text-xs text-gray-500">
                  {p?.nama} · rekening {p?.bank_name ?? '-'} {p?.bank_account ?? '-'} a.n. {p?.bank_holder ?? '-'}
                </p>
                {oi && (
                  <p className="text-xs text-gray-700 mt-1">
                    Harga jual {rupiah(oi.sale_price)} · fee {rupiah(oi.fee)} · transfer ke consignor: <b>{rupiah(oi.consignor_amount)}</b>
                    {oi.received_at ? ` · diterima ${formatDateTime(oi.received_at)}` : ''}
                  </p>
                )}
              </div>
              <Link href={`/admin/barang/${item.id}`} className="btn-secondary">Buka barang</Link>
            </div>
            {oi && <div className="mt-3 max-w-sm"><PayoutForm orderItemId={oi.id} /></div>}
          </div>
        );
      })}
    </div>
  );
}
