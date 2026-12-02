import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import type { Claim, Item, ItemStatus, OrderItem } from '@/lib/types';

const RESULT_TO_STATUS: Record<string, ItemStatus> = {
  cacat_tersembunyi: 'klaim_cacat_tersembunyi',
  kesalahan_hingo: 'klaim_kesalahan_hingo',
  kesalahan_pengiriman: 'klaim_kesalahan_pengiriman',
  tidak_valid: 'diterima_pembeli',
};

/** Tentukan hasil klaim (fitur 21). Status berubah sesuai tabel §4.2. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const { result, note } = await req.json();
    if (!RESULT_TO_STATUS[result]) return Response.json({ error: 'Hasil klaim tidak valid.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: claim } = await admin.from('claims').select('*').eq('id', params.id).single<Claim>();
    if (!claim) return Response.json({ error: 'Klaim tidak ditemukan.' }, { status: 404 });
    if (claim.result) return Response.json({ error: 'Klaim sudah diselesaikan.' }, { status: 400 });

    const { data: oi } = await admin.from('order_items').select('*').eq('id', claim.order_item_id).single<OrderItem>();
    if (!oi) return Response.json({ error: 'Item pesanan tidak ditemukan.' }, { status: 404 });
    const { data: item } = await admin.from('items').select('*').eq('id', oi.item_id).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });

    await admin.from('claims').update({ result, admin_note: note ?? null, resolved_at: new Date().toISOString() }).eq('id', claim.id);
    await transitionItem(admin, {
      itemId: item.id, to: RESULT_TO_STATUS[result], actor: 'admin', actorId: session.userId,
      note: note ? `Hasil klaim: ${result}. ${note}` : `Hasil klaim: ${result}`,
    });

    const buyerBody: Record<string, string> = {
      cacat_tersembunyi: 'Klaim valid: cacat tersembunyi. Barang akan dikembalikan ke consignor dan kamu menerima penyelesaian sesuai ketentuan Hingo.',
      kesalahan_hingo: 'Klaim valid: kesalahan Hingo. Kamu menerima refund; barang disimpan, diuji ulang, dan dijual lagi oleh Hingo.',
      kesalahan_pengiriman: 'Klaim valid: kerusakan dalam pengiriman. Hingo mengurus masalah ini dengan ekspedisi.',
      tidak_valid: `Klaim tidak valid. Masa garansi tetap berjalan sampai batasnya.${note ? ` Catatan admin: ${note}` : ''}`,
    };
    await notify({
      recipientId: claim.buyer_id, event: 'claim_result', title: 'Hasil klaim',
      body: buyerBody[result],
    });
    const consignorBody: Record<string, string> = {
      cacat_tersembunyi: 'Hasil klaim: cacat tersembunyi. Consignor tidak dibayar untuk penjualan ini dan ongkir kembali berlaku.',
      kesalahan_hingo: 'Hasil klaim: kesalahan Hingo. Barang akan diuji ulang dan dijual lagi.',
      kesalahan_pengiriman: 'Hasil klaim: kesalahan pengiriman. Hingo mengurus dengan ekspedisi.',
      tidak_valid: 'Hasil klaim: klaim pembeli tidak valid.',
    };
    await notify({
      recipientId: item.consignor_id, event: 'claim_result_consignor', title: 'Hasil klaim pembeli',
      body: consignorBody[result],
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
