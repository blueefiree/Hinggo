import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem, recordPriceChange } from '@/lib/item-transition';
import { ensureReturn } from '@/lib/returns';
import { getSettings } from '@/lib/settings';
import { notify } from '@/lib/notify';
import { rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Keputusan consignor saat Masa penitipan habis (fitur 7): perpanjang atau ambil kembali. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { itemId, action, newPrice } = await req.json();
    if (!['perpanjang', 'ambil_kembali'].includes(action)) return Response.json({ error: 'Aksi tidak valid.' }, { status: 400 });

    const admin = createAdminClient();
    const settings = await getSettings();
    const { data: item } = await admin.from('items').select('*').eq('id', itemId).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (item.consignor_id !== session.userId) return Response.json({ error: 'Bukan barang Anda.' }, { status: 403 });
    if (item.status !== 'masa_habis') return Response.json({ error: 'Keputusan hanya untuk barang berstatus Masa penitipan habis.' }, { status: 400 });

    if (action === 'perpanjang') {
      const price = Number(newPrice);
      if (!price || price < item.min_price) {
        return Response.json({ error: `Harga baru wajib diisi dan tidak boleh di bawah harga minimum (${rupiah(item.min_price)}).` }, { status: 400 });
      }
      await admin.from('items').update({ list_price: price }).eq('id', item.id);
      await recordPriceChange(admin, item.id, item.list_price, price, 'perpanjangan', session.userId);
      await transitionItem(admin, {
        itemId: item.id, to: 'tayang', actor: 'consignor', actorId: session.userId, note: `Perpanjang ${settings.extension_days} hari dengan harga ${rupiah(price)}`,
      });
      await notify({
        recipientId: session.userId, event: 'extension_confirmed', title: 'Perpanjangan berhasil',
        body: `Barang ${item.merek} ${item.model} tayang lagi dengan harga ${rupiah(price)} selama ${settings.extension_days} hari.`,
      });
    } else {
      const ret = await ensureReturn(admin, item.id, 'tidak_diperpanjang', settings);
      await transitionItem(admin, {
        itemId: item.id, to: 'menunggu_ongkir_kembali', actor: 'consignor', actorId: session.userId, note: 'Consignor memilih ambil kembali',
      });
      const total = ret.shipping_fee + ret.withdrawal_fee;
      await notify({
        recipientId: session.userId, event: 'return_payment_due', title: 'Menunggu pembayaran ongkir kembali',
        body:
          `Barang ${item.merek} ${item.model} akan dikirim balik. Ongkir kembali ${rupiah(ret.shipping_fee)}. ` +
          `Total ${rupiah(total)} ke ${settings.bank_info.bank} ${settings.bank_info.number} a.n. ${settings.bank_info.holder}. ` +
          `Unggah bukti transfer di halaman barang. Batas ${settings.return_payment_hours} jam.`,
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
