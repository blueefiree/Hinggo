import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { FINAL_STATUSES } from '@/lib/status';
import type { Item, ItemStatus } from '@/lib/types';

const RUNNING_ORDER_STATUSES = ['menunggu_pembayaran', 'menunggu_verifikasi', 'dibayar', 'dikirim'];

/** Manajemen pengguna (fitur 24): nonaktifkan/aktifkan, dengan mode paksa + catatan wajib. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const body = await req.json();
    const action = body.action as 'nonaktif' | 'aktif';
    const force = Boolean(body.force);
    const note = String(body.note ?? '').trim();
    const admin = createAdminClient();

    const { data: target } = await admin.from('profiles').select('*').eq('id', params.id).single();
    if (!target) return Response.json({ error: 'Pengguna tidak ditemukan.' }, { status: 404 });
    if (target.is_admin) return Response.json({ error: 'Akun admin tidak bisa dinonaktifkan lewat sini.' }, { status: 400 });

    if (action === 'aktif') {
      await admin.from('profiles').update({ aktif: true }).eq('id', params.id);
      await admin.from('items').update({ hidden: false }).eq('consignor_id', params.id);
      return Response.json({ ok: true });
    }

    // Cek barang aktif & pesanan berjalan
    const { data: activeItems } = await admin.from('items').select('id,status').eq('consignor_id', params.id);
    const active = ((activeItems ?? []) as Pick<Item, 'id' | 'status'>[]).filter(
      (i) => !FINAL_STATUSES.includes(i.status as ItemStatus) || i.status === 'siap_dibayar'
    );
    const { data: runningOrders } = await admin
      .from('orders').select('id,status').eq('buyer_id', params.id).in('status', RUNNING_ORDER_STATUSES);

    if (!force && ((active ?? []).length > 0 || (runningOrders ?? []).length > 0)) {
      return Response.json(
        {
          error:
            `Akun masih punya ${(active ?? []).length} barang aktif dan ${(runningOrders ?? []).length} pesanan berjalan. ` +
            'Gunakan nonaktifkan paksa dengan catatan wajib bila tetap ingin menonaktifkan.',
          needForce: true,
        },
        { status: 409 }
      );
    }
    if (force && !note) return Response.json({ error: 'Catatan wajib diisi untuk nonaktifkan paksa.' }, { status: 400 });

    await admin.from('profiles').update({ aktif: false }).eq('id', params.id);

    if (force) {
      // Sembunyikan barangnya dari katalog + batalkan pesanan yang belum dibayar
      await admin.from('items').update({ hidden: true }).eq('consignor_id', params.id).eq('status', 'tayang');
      const { data: unpaid } = await admin
        .from('orders').select('id').eq('buyer_id', params.id).in('status', ['menunggu_pembayaran', 'menunggu_verifikasi']);
      for (const o of unpaid ?? []) {
        await admin.from('orders').update({ status: 'dibatalkan' }).eq('id', o.id);
        const { data: ois } = await admin.from('order_items').select('item_id').eq('order_id', o.id);
        for (const oi of ois ?? []) {
          try {
            await transitionItem(admin, {
              itemId: oi.item_id, to: 'tayang', actor: 'sistem', actorId: session.userId,
              note: `Pesanan dibatalkan karena akun dinonaktifkan paksa: ${note}`,
            });
          } catch {
            /* barang mungkin sudah tidak ditahan */
          }
        }
      }
    }

    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
