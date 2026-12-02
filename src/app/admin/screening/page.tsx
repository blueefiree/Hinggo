import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { ScreeningActions } from '@/components/admin/AdminActions';
import { getSettings } from '@/lib/settings';
import { artForCategory } from '@/lib/status';
import { formatDateTime, itemCode, rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

export const revalidate = 0;

export default async function ScreeningPage() {
  const admin = createAdminClient();
  const settings = await getSettings();
  const { data } = await admin.from('items').select('*').eq('status', 'diajukan').order('created_at', { ascending: true });
  const items = (data ?? []) as Item[];
  const consignorIds = [...new Set(items.map((i) => i.consignor_id))];
  const { data: profiles } = consignorIds.length
    ? await admin.from('profiles').select('id,nama,email,whatsapp').in('id', consignorIds)
    : { data: [] };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2 font-bold text-ink">Antrean screening</h1>
        <p className="text-sm text-gray-500">{items.length} pengajuan menunggu. Setujui atau tolak dengan alasan baku.</p>
      </div>
      {items.length === 0 && <p className="text-sm text-gray-500">Tidak ada pengajuan di antrean.</p>}
      <div className="flex flex-col gap-4">
        {items.map((item) => {
          const p = (profiles ?? []).find((x) => x.id === item.consignor_id);
          return (
            <div key={item.id} className="rounded-card border border-gray-200 bg-white p-5">
              <div className="flex flex-wrap gap-4">
                <div className="w-[110px] h-[90px] rounded-xl bg-yellow-50 flex items-center justify-center shrink-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={artForCategory(item.kategori)} alt={item.model} className="w-full h-full object-contain p-1" />
                </div>
                <div className="flex-1 min-w-[220px]">
                  <p className="text-sm font-semibold text-ink">{item.merek} {item.model}</p>
                  <p className="text-xs text-gray-500">{itemCode(item.id, item.kategori)} · {item.kategori} · {item.kondisi} · Diajukan {formatDateTime(item.created_at)}</p>
                  <p className="text-xs text-gray-700 mt-1">Harga diinginkan {rupiah(item.desired_price)} · minimum {rupiah(item.min_price)}</p>
                  <p className="text-xs text-gray-500 mt-1">Consignor: {p?.nama ?? '-'} · {p?.whatsapp ?? '-'} · {p?.email ?? ''}</p>
                  <Link href={`/admin/barang/${item.id}`} className="text-xs underline text-ink mt-1 inline-block">Buka detail (lihat KTP &amp; foto)</Link>
                </div>
                <div className="w-[220px]">
                  <ScreeningActions itemId={item.id} reasons={settings.rejection_reasons} />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
