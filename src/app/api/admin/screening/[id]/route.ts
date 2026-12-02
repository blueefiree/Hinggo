import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { getSettings } from '@/lib/settings';
import { notify } from '@/lib/notify';
import { rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Antrean screening (fitur 16): setujui atau tolak dengan alasan baku. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireAdmin(req);
    const body = await req.json();
    const action = body.action as 'approve' | 'reject';
    const admin = createAdminClient();
    const settings = await getSettings();
    const { data: item } = await admin.from('items').select('*').eq('id', params.id).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (item.status !== 'diajukan') return Response.json({ error: 'Barang tidak di antrean screening.' }, { status: 400 });

    if (action === 'approve') {
      await transitionItem(admin, { itemId: item.id, to: 'menunggu_kiriman', actor: 'admin', actorId: session.userId, note: 'Screening lolos' });
      await notify({
        recipientId: item.consignor_id,
        event: 'screening_approved',
        title: 'Pengajuan disetujui, kirim barangmu',
        body:
          `Pengajuanmu disetujui.\n\nSyarat penitipan: fee ${rupiah(settings.fee_flat)} untuk harga jual sampai ${rupiah(settings.fee_threshold)}, atau ${settings.fee_percent}% di atasnya; ` +
          `ongkir pengiriman ke Hingo ditanggung consignor; pembayaran setelah garansi ${settings.warranty_days} hari lewat; ` +
          `usulan penurunan harga perlu persetujuanmu; masa penitipan ${settings.consignment_days} hari (perpanjangan 1x ${settings.extension_days} hari).\n\n` +
          `Panduan packing: bungkus anti-gores, gunakan bubble wrap, sertakan unit dan kelengkapan sesuai pengajuan.\n` +
          `Alamat pengiriman: Hingo — Jl. Melati No. 18, Tebet, Jakarta Selatan 12810.\n` +
          `Batas isi resi ${settings.resi_deadline_hours} jam sejak pengajuan disetujui.`,
      });
    } else {
      const reason = String(body.reason ?? '').trim();
      if (!reason) return Response.json({ error: 'Alasan penolakan wajib.' }, { status: 400 });
      if (!settings.rejection_reasons.includes(reason)) return Response.json({ error: 'Alasan harus dari daftar baku.' }, { status: 400 });
      if (reason.startsWith('Lainnya') && !String(body.note ?? '').trim()) {
        return Response.json({ error: 'Alasan "Lainnya" wajib disertai catatan.' }, { status: 400 });
      }
      await admin.from('items').update({ rejection_reason: reason, rejection_note: String(body.note ?? '').trim() || null }).eq('id', item.id);
      await transitionItem(admin, { itemId: item.id, to: 'ditolak_screening', actor: 'admin', actorId: session.userId, note: reason });
      await notify({
        recipientId: item.consignor_id,
        event: 'screening_rejected',
        title: 'Pengajuan ditolak saat screening',
        body: `Pengajuanmu untuk ${item.merek} ${item.model} ditolak saat screening. Alasan: ${reason}.${body.note ? ` Catatan: ${body.note}` : ''}`,
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
