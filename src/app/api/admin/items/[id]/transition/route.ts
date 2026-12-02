import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { ensureReturn } from '@/lib/returns';
import { getSettings, DAY } from '@/lib/settings';
import { notify } from '@/lib/notify';
import { rupiah, formatDateTime } from '@/lib/format';
import type { Item, ItemReturn, ItemStatus } from '@/lib/types';

/**
 * Ubah status barang oleh admin (fitur 19) — HANYA lewat tabel §4.2.
 * Body: { to, note?, rejectionReason?, returnReason?, returnResi? }
 */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const body = await req.json();
    const to = body.to as ItemStatus;
    const note = String(body.note ?? '').trim();
    const admin = createAdminClient();
    const settings = await getSettings();
    const { data: item } = await admin.from('items').select('*').eq('id', params.id).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });

    // Alasan penolakan wajib dari daftar baku (PRD §4.4)
    if (to === 'ditolak_pengecekan' || (to === 'ditolak_screening' && item.status === 'diajukan')) {
      const reason = String(body.rejectionReason ?? '').trim();
      if (!reason) return Response.json({ error: 'Alasan penolakan wajib dipilih.' }, { status: 400 });
      if (!settings.rejection_reasons.includes(reason)) {
        return Response.json({ error: 'Alasan penolakan harus dari daftar baku.' }, { status: 400 });
      }
      if (reason.startsWith('Lainnya') && !note) {
        return Response.json({ error: 'Alasan "Lainnya" wajib disertai catatan.' }, { status: 400 });
      }
      await admin.from('items').update({ rejection_reason: reason, rejection_note: note || null }).eq('id', item.id);
    }

    // Menunggu ongkir kembali: catat pengembalian + biaya (ongkir selalu; penarikan Rp25.000)
    let ret: ItemReturn | null = null;
    if (to === 'menunggu_ongkir_kembali') {
      const reason = (body.returnReason ?? 'ditolak') as ItemReturn['reason'];
      if (!['ditolak', 'ditarik', 'tidak_diperpanjang', 'cacat_tersembunyi'].includes(reason)) {
        return Response.json({ error: 'Alasan pengembalian tidak valid.' }, { status: 400 });
      }
      ret = await ensureReturn(admin, item.id, reason, settings);
    }

    // Dikembalikan: wajib ongkir lunas + resi pengiriman balik
    if (to === 'dikembalikan') {
      const { data: rets } = await admin.from('item_returns').select('*').eq('item_id', item.id).order('created_at', { ascending: false }).limit(1);
      const latest = (rets?.[0] ?? null) as ItemReturn | null;
      if (!latest || latest.proof_status !== 'lunas') {
        return Response.json({ error: 'Ongkir kembali belum lunas. Barang tidak boleh dikirim balik.' }, { status: 400 });
      }
      const resi = String(body.returnResi ?? '').trim();
      if (!resi) return Response.json({ error: 'Nomor resi pengiriman balik wajib.' }, { status: 400 });
      await admin.from('item_returns').update({ return_resi: resi }).eq('id', latest.id);
    }

    if (to === 'consignor_dibayar') {
      return Response.json({ error: 'Gunakan antrean pembayaran consignor untuk mencatat transfer.' }, { status: 400 });
    }

    const updated = await transitionItem(admin, {
      itemId: item.id,
      to,
      actor: 'admin',
      actorId: session.userId,
      note: note || undefined,
    });

    // Notifikasi sesuai PRD §7.2
    if (to === 'tayang' && item.status === 'diterima_diuji') {
      await notify({
        recipientId: item.consignor_id, event: 'item_listed', title: 'Barang lolos uji dan tayang',
        body: `Barangmu ${item.merek} ${item.model} sudah tayang di katalog dengan harga ${rupiah(updated.list_price)}. Masa penitipan ${settings.consignment_days} hari dimulai ${formatDateTime(updated.first_listed_at)}.`,
      });
    }
    if (to === 'ditolak_pengecekan') {
      await notify({
        recipientId: item.consignor_id, event: 'item_rejected_check', title: 'Barang ditolak setelah pengecekan',
        body: `Barangmu ${item.merek} ${item.model} ditolak: ${item.rejection_reason}. Ongkir kembali ${rupiah(settings.shipping_fee_dummy)} ditanggung consignor dan harus dibayar sebelum barang dikirim balik.`,
      });
    }
    if (to === 'menunggu_ongkir_kembali' && ret) {
      const total = ret.shipping_fee + ret.withdrawal_fee;
      await notify({
        recipientId: item.consignor_id, event: 'return_payment_due', title: 'Menunggu pembayaran ongkir kembali',
        body:
          `Barang ${item.merek} ${item.model} akan dikirim balik. ` +
          `Ongkir kembali ${rupiah(ret.shipping_fee)}` +
          (ret.withdrawal_fee ? ` + biaya penarikan ${rupiah(ret.withdrawal_fee)}` : '') +
          ` = total ${rupiah(total)}. Transfer ke ${settings.bank_info.bank} ${settings.bank_info.number} a.n. ${settings.bank_info.holder}, lalu unggah bukti di dasbor. ` +
          `Batas pembayaran ${settings.return_payment_hours} jam; barang dikirim setelah lunas.`,
      });
    }
    if (to === 'dikembalikan') {
      await notify({
        recipientId: item.consignor_id, event: 'item_returned', title: 'Barang dikembalikan',
        body: `Barang ${item.merek} ${item.model} sudah dikirim balik ke alamatmu. Nomor resi: ${body.returnResi}.`,
      });
    }
    if (to === 'tayang' && item.status === 'masa_habis') {
      await notify({
        recipientId: item.consignor_id, event: 'item_extended', title: 'Masa penitipan diperpanjang',
        body: `Barang ${item.merek} ${item.model} tayang lagi. Harga baru ${rupiah(updated.list_price)}, masa perpanjangan ${settings.extension_days} hari.`,
      });
    }

    return Response.json({ ok: true, status: updated.status });
  } catch (e) {
    return errorResponse(e);
  }
}
