import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import type { Item, OrderItem } from '@/lib/types';

/** Admin mengisi resi pengiriman ke pembeli (fitur 20). */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const { resi, courier } = await req.json();
    if (!resi || !String(resi).trim()) return Response.json({ error: 'Nomor resi wajib.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: order } = await admin.from('orders').select('*').eq('id', params.id).single();
    if (!order) return Response.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (order.status !== 'dibayar') return Response.json({ error: 'Pesanan belum dibayar/terverifikasi.' }, { status: 400 });

    await admin.from('orders').update({ status: 'dikirim', resi: String(resi).trim(), courier: courier ?? 'JNE REG' }).eq('id', order.id);
    const { data: ois } = await admin.from('order_items').select('*').eq('order_id', order.id);
    for (const oi of (ois ?? []) as OrderItem[]) {
      const { data: item } = await admin.from('items').select('*').eq('id', oi.item_id).single<Item>();
      if (item?.status === 'dibayar_dikemas') {
        await transitionItem(admin, { itemId: item.id, to: 'dikirim_pembeli', actor: 'admin', actorId: session.userId, note: `Resi ${resi}` });
      }
    }
    await notify({
      recipientId: order.buyer_id,
      event: 'order_shipped',
      title: 'Barang dikirim',
      body: `Pesananmu sudah dikirim. Nomor resi: ${resi}${courier ? ` (${courier})` : ''}.`,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
