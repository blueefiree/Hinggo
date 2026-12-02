import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { getSettings, DAY } from '@/lib/settings';
import { notify } from '@/lib/notify';
import { formatDateLong } from '@/lib/format';
import type { Item, OrderItem } from '@/lib/types';

/** Admin mengisi tanggal terima (fitur 20). Memulai garansi 7 hari. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const admin = createAdminClient();
    const { data: order } = await admin.from('orders').select('*').eq('id', params.id).single();
    if (!order) return Response.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (order.status !== 'dikirim') return Response.json({ error: 'Pesanan belum dalam status dikirim.' }, { status: 400 });

    const settings = await getSettings();
    const now = new Date();
    const warrantyEnd = new Date(now.getTime() + (settings.warranty_days * DAY) / (settings.demo_speedup || 1));

    const { data: ois } = await admin.from('order_items').select('*').eq('order_id', order.id);
    for (const oi of (ois ?? []) as OrderItem[]) {
      await admin.from('order_items').update({ received_at: now.toISOString(), warranty_ends_at: warrantyEnd.toISOString() }).eq('id', oi.id);
      const { data: item } = await admin.from('items').select('*').eq('id', oi.item_id).single<Item>();
      if (item?.status === 'dikirim_pembeli') {
        await transitionItem(admin, { itemId: item.id, to: 'diterima_pembeli', actor: 'admin', actorId: session.userId, note: 'Tanggal terima diisi admin' });
      }
    }
    await admin.from('orders').update({ status: 'selesai' }).eq('id', order.id);

    await notify({
      recipientId: order.buyer_id,
      event: 'order_received',
      title: 'Barang diterima',
      body: `Barang sudah sampai. Garansi ${settings.warranty_days} hari berlaku sampai ${formatDateLong(warrantyEnd)}.`,
    });
    return Response.json({ ok: true, warrantyEnd: warrantyEnd.toISOString() });
  } catch (e) {
    return errorResponse(e);
  }
}
