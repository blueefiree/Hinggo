import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { ensureReturn } from '@/lib/returns';
import { getSettings, isDue, DAY } from '@/lib/settings';
import { notify } from '@/lib/notify';
import { rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Consignor menarik barang sebelum masa habis (fitur 7) — biaya penarikan Rp25.000. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { itemId } = await req.json();
    const admin = createAdminClient();
    const settings = await getSettings();
    const { data: item } = await admin.from('items').select('*').eq('id', itemId).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (item.consignor_id !== session.userId) return Response.json({ error: 'Bukan barang Anda.' }, { status: 403 });
    if (item.status !== 'tayang') return Response.json({ error: 'Penarikan hanya bisa diajukan untuk barang Tayang.' }, { status: 400 });
    if (item.first_listed_at && isDue(item.first_listed_at, settings.consignment_days * DAY, settings)) {
      return Response.json({ error: 'Masa penitipan sudah habis; gunakan keputusan akhir masa.' }, { status: 400 });
    }

    const ret = await ensureReturn(admin, item.id, 'ditarik', settings);
    await transitionItem(admin, {
      itemId: item.id, to: 'menunggu_ongkir_kembali', actor: 'consignor', actorId: session.userId,
      note: `Penarikan sebelum masa habis (biaya ${rupiah(ret.withdrawal_fee)})`,
    });
    const total = ret.shipping_fee + ret.withdrawal_fee;
    await notify({
      recipientId: session.userId, event: 'return_payment_due', title: 'Menunggu pembayaran ongkir kembali',
      body:
        `Penarikan ${item.merek} ${item.model} dicatat. Ongkir kembali ${rupiah(ret.shipping_fee)} + biaya penarikan ${rupiah(ret.withdrawal_fee)} = ${rupiah(total)}. ` +
        `Bayar lebih dulu ke ${settings.bank_info.bank} ${settings.bank_info.number} a.n. ${settings.bank_info.holder}, unggah bukti, lalu barang dikirim balik.`,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
