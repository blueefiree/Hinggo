import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { uploadFile, makePath, PRIVATE_BUCKET_PAYMENT } from '@/lib/storage';
import { transitionItem } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import { rupiah } from '@/lib/format';
import type { Item, OrderItem } from '@/lib/types';

/** Antrean pembayaran consignor (fitur 22): hanya status Siap dibayar -> Consignor sudah dibayar. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireAdmin(req);
    const form = await req.formData();
    const orderItemId = String(form.get('orderItemId') ?? '');
    const file = form.get('file') as File | null;
    if (!orderItemId) return Response.json({ error: 'orderItemId wajib.' }, { status: 400 });
    if (!file || file.size === 0) return Response.json({ error: 'Bukti transfer wajib diunggah.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: oi } = await admin.from('order_items').select('*').eq('id', orderItemId).single<OrderItem>();
    if (!oi) return Response.json({ error: 'Penjualan tidak ditemukan.' }, { status: 404 });
    const { data: item } = await admin.from('items').select('*').eq('id', oi.item_id).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (item.status !== 'siap_dibayar') {
      return Response.json({ error: 'Hanya barang berstatus Siap dibayar ke consignor yang bisa dibayar.' }, { status: 400 });
    }

    const path = makePath(`payout-${oi.id}`, file);
    await uploadFile(PRIVATE_BUCKET_PAYMENT, path, file);

    await admin.from('consignor_payouts').insert({
      order_item_id: oi.id,
      consignor_id: item.consignor_id,
      sale_price: oi.sale_price,
      fee: oi.fee,
      amount: oi.consignor_amount,
      proof_path: path,
      transferred_at: new Date().toISOString(),
    });
    await transitionItem(admin, {
      itemId: item.id, to: 'consignor_dibayar', actor: 'admin', actorId: session.userId,
      note: `Transfer Rp${Number(oi.consignor_amount).toLocaleString('id-ID')} ke consignor`,
    });
    await notify({
      recipientId: item.consignor_id,
      event: 'consignor_paid',
      title: 'Pembayaran consignor sudah ditransfer',
      body: `Harga jual ${rupiah(oi.sale_price)} dikurangi fee ${rupiah(oi.fee)} = ${rupiah(oi.consignor_amount)} sudah ditransfer ke rekeningmu.`,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
