import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { recordPriceChange } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import { rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Penetapan/ubah harga tayang oleh admin (fitur 18). Harga awal atau atas permintaan consignor. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const { price, reason } = await req.json();
    const newPrice = Number(price);
    if (!newPrice || newPrice <= 0) return Response.json({ error: 'Harga tidak valid.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: item } = await admin.from('items').select('*').eq('id', params.id).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (newPrice < item.min_price) {
      return Response.json({ error: `Harga tidak boleh di bawah harga minimum consignor (${rupiah(item.min_price)}).` }, { status: 400 });
    }

    const isInitial = item.list_price === null;
    await admin.from('items').update({ list_price: newPrice }).eq('id', item.id);
    await recordPriceChange(admin, item.id, item.list_price, newPrice, reason || (isInitial ? 'harga awal' : 'perubahan oleh admin atas permintaan consignor'), session.userId);

    if (!isInitial) {
      await notify({
        recipientId: item.consignor_id,
        event: 'price_changed',
        title: 'Harga barang diperbarui',
        body: `Harga tayang ${item.merek} ${item.model} berubah dari ${rupiah(item.list_price)} menjadi ${rupiah(newPrice)} atas permintaanmu.`,
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
