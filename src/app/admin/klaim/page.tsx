import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { ClaimResolve } from '@/components/admin/AdminActions';
import { formatDateTime } from '@/lib/format';
import type { Claim } from '@/lib/types';

export const revalidate = 0;

export default async function KlaimPage() {
  const admin = createAdminClient();
  const { data } = await admin.from('claims').select('*').order('created_at', { ascending: false });
  const claims = (data ?? []) as Claim[];
  const oiIds = claims.map((c) => c.order_item_id);
  const { data: ois } = oiIds.length ? await admin.from('order_items').select('id,item_id,items(merek,model)').in('id', oiIds) : { data: [] };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2 font-bold text-ink">Klaim garansi</h1>
        <p className="text-sm text-gray-500">{claims.filter((c) => !c.result).length} klaim menunggu keputusan.</p>
      </div>
      {claims.length === 0 && <p className="text-sm text-gray-500">Belum ada klaim.</p>}
      {claims.map((c) => {
        const oi = ((ois ?? []) as unknown as { id: string; item_id: string; items?: { merek: string; model: string } }[]).find((x) => x.id === c.order_item_id);
        return (
          <div key={c.id} className="rounded-card border border-gray-200 bg-white p-5">
            <p className="text-sm font-semibold text-ink">{oi?.items?.merek} {oi?.items?.model}</p>
            <p className="text-xs text-gray-500">Diajukan {formatDateTime(c.created_at)} · hasil: {c.result ?? 'belum diputuskan'}</p>
            <p className="text-sm text-gray-700 mt-2">Alasan: {c.reason}</p>
            <a href={c.video_url} target="_blank" rel="noreferrer" className="text-xs underline text-ink">Tautan video bukti</a>
            {c.admin_note && <p className="text-xs text-gray-500 mt-1">Catatan: {c.admin_note}</p>}
            <div className="flex gap-3 mt-2">
              {oi && <Link href={`/admin/barang/${oi.item_id}`} className="btn-secondary">Buka barang</Link>}
            </div>
            {!c.result && <ClaimResolve claimId={c.id} />}
          </div>
        );
      })}
    </div>
  );
}
