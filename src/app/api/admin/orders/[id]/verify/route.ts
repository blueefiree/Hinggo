import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import type { Item, OrderItem } from '@/lib/types';

/** Verifikasi bukti transfer (fitur 20, PRD §4.2): Ditahan -> Dibayar, dikemas. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const admin = createAdminClient();
    const { data: order } = await admin.from('orders').select('*').eq('id', params.id).single();
    if (!order) return Response.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (order.status !== 'menunggu_verifikasi') {
      return Response.json({ error: 'Pesanan belum dalam status menunggu verifikasi.' }, { status: 400 });
    }

    await admin.from('orders').update({ status: 'dibayar', payment_verified_at: new Date().toISOString() }).eq('id', order.id);

    const { data: ois } = await admin.from('order_items').select('*').eq('order_id', order.id);
    for (const oi of (ois ?? []) as OrderItem[]) {
      const { data: item } = await admin.from('items').select('*').eq('id', oi.item_id).single<Item>();
      if (item?.status === 'ditahan') {
        await transitionItem(admin, { itemId: item.id, to: 'dibayar_dikemas', actor: 'admin', actorId: session.userId, note: 'Bukti transfer terverifikasi' });
      }
    }

    await notify({
      recipientId: order.buyer_id,
      event: 'payment_verified',
      title: 'Pembayaran terverifikasi',
      body: 'Pembayaranmu sudah kami verifikasi. Barang sedang dikemas dan didokumentasikan tim Hingo.',
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
