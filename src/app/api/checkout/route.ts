import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { getSettings, HOUR } from '@/lib/settings';
import { calcFee, calcConsignorAmount } from '@/lib/fee';
import { transitionItem } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import { rupiah, formatDateTime } from '@/lib/format';
import type { Item } from '@/lib/types';

/**
 * Checkout (fitur 11): alamat, ongkir dummy, asuransi dummy otomatis utk barang > ambang,
 * lalu penahanan 24 jam. Barang langsung berstatus Ditahan menunggu pembayaran.
 */
export async function POST(req: NextRequest) {
  const admin = createAdminClient();
  try {
    const session = await requireUser(req);
    const body = await req.json();
    const itemIds: string[] = Array.isArray(body.itemIds) ? body.itemIds.filter(Boolean) : [];
    const address = body.address ?? {};
    const note = String(body.note ?? '').trim() || null;
    if (itemIds.length === 0) return Response.json({ error: 'Pilih minimal satu barang.' }, { status: 400 });
    if (!address.recipient || !address.phone || !address.full) {
      return Response.json({ error: 'Alamat pengiriman wajib lengkap.' }, { status: 400 });
    }

    const settings = await getSettings();
    const { data: itemsRaw } = await admin.from('items').select('*').in('id', itemIds);
    const items = (itemsRaw ?? []) as Item[];
    if (items.length !== itemIds.length) return Response.json({ error: 'Sebagian barang tidak ditemukan.' }, { status: 400 });
    const notAvailable = items.find((i) => i.status !== 'tayang');
    if (notAvailable) {
      return Response.json(
        { error: `Barang "${notAvailable.model}" sudah tidak tersedia (terjual atau ditahan pembeli lain).` },
        { status: 409 }
      );
    }

    const hargaBarang = items.reduce((s, i) => s + (i.list_price ?? 0), 0);
    const shipping = settings.shipping_fee_dummy;
    const needsInsurance = items.some((i) => (i.list_price ?? 0) > settings.insurance_threshold);
    const insurance = needsInsurance ? settings.insurance_fee_dummy : 0;
    const total = hargaBarang + shipping + insurance;

    const holdUntil = new Date(Date.now() + (settings.hold_hours * HOUR) / (settings.demo_speedup || 1));

    const { data: order, error: orderErr } = await admin
      .from('orders')
      .insert({
        buyer_id: session.userId,
        address_recipient: address.recipient,
        address_phone: address.phone,
        address_full: address.full,
        shipping_fee: shipping,
        insurance_fee: insurance,
        total,
        status: 'menunggu_pembayaran',
        hold_until: holdUntil.toISOString(),
        note,
      })
      .select('*')
      .single();
    if (orderErr || !order) throw new Error(orderErr?.message ?? 'Gagal membuat pesanan.');

    const held: string[] = [];
    try {
      for (const item of items) {
        await transitionItem(admin, {
          itemId: item.id,
          to: 'ditahan',
          actor: 'sistem',
          actorId: null,
          note: `Checkout pesanan ${order.id.slice(0, 8)}`,
        });
        held.push(item.id);
        const fee = calcFee(item.list_price ?? 0, settings);
        const { error: oiErr } = await admin.from('order_items').insert({
          order_id: order.id,
          item_id: item.id,
          sale_price: item.list_price ?? 0,
          fee,
          consignor_amount: calcConsignorAmount(item.list_price ?? 0, settings),
        });
        if (oiErr) throw new Error(oiErr.message);
      }
    } catch (e) {
      for (const id of held) {
        try {
          await transitionItem(admin, { itemId: id, to: 'tayang', actor: 'sistem', actorId: null, note: 'Checkout gagal, barang kembali tayang' });
        } catch {
          /* abaikan */
        }
      }
      await admin.from('orders').delete().eq('id', order.id);
      throw e;
    }

    // Barang terjual lebih dulu keluar otomatis dari keranjang semua pembeli (PRD §5.5)
    const { data: otherCarts } = await admin.from('cart_items').select('buyer_id,item_id').in('item_id', itemIds);
    await admin.from('cart_items').delete().in('item_id', itemIds);
    for (const row of otherCarts ?? []) {
      if (row.buyer_id !== session.userId) {
        await notify({
          recipientId: row.buyer_id,
          event: 'cart_sold',
          title: 'Barang di keranjangmu sudah terjual',
          body: 'Satu barang di keranjangmu sudah dibeli pembeli lain dan otomatis dikeluarkan dari keranjang.',
          email: false,
        });
      }
    }

    await admin
      .from('profiles')
      .update({ address_recipient: address.recipient, address_phone: address.phone, address_full: address.full })
      .eq('id', session.userId);

    // PRD §7.3 - notifikasi pesanan dibuat
    const lines = items.map((i) => `- ${i.merek} ${i.model} — ${rupiah(i.list_price)}`).join('\n');
    await notify({
      recipientId: session.userId,
      recipientEmail: session.profile?.email,
      event: 'order_created',
      title: 'Pesanan dibuat, segera transfer',
      body:
        `Pesananmu dibuat.\n${lines}\nOngkir: ${rupiah(shipping)}\n` +
        `Asuransi: ${rupiah(insurance)}\nTotal: ${rupiah(total)}\n\n` +
        `Transfer ke ${settings.bank_info.bank} ${settings.bank_info.number} a.n. ${settings.bank_info.holder}, lalu unggah bukti transfer. ` +
        `Batas pembayaran ${formatDateTime(holdUntil)} sebelum pesanan dibatalkan otomatis.`,
    });

    // PRD §7.4 - admin: bukti transfer masuk (nanti saat upload), pesanan baru
    return Response.json({ ok: true, orderId: order.id });
  } catch (e) {
    return errorResponse(e);
  }
}
