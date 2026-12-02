import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { uploadFile, makePath, PRIVATE_BUCKET_CLAIM } from '@/lib/storage';
import { getSettings, isDue, DAY } from '@/lib/settings';
import { transitionItem } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import { formatDate } from '@/lib/format';
import type { Item, OrderItem } from '@/lib/types';

/** Ajukan klaim garansi (fitur 13): hanya dalam 7 hari sejak diterima, wajib bukti foto + tautan video. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const admin = createAdminClient();
    const form = await req.formData();
    const orderItemId = String(form.get('orderItemId') ?? '');
    const reason = String(form.get('reason') ?? '').trim();
    const videoUrl = String(form.get('videoUrl') ?? '').trim();
    const photos = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);

    if (!orderItemId || !reason || !videoUrl) return Response.json({ error: 'Alasan dan tautan video wajib.' }, { status: 400 });
    if (photos.length === 0) return Response.json({ error: 'Foto bukti wajib diunggah.' }, { status: 400 });
    if (!/^https?:\/\//i.test(videoUrl)) return Response.json({ error: 'Tautan video tidak valid.' }, { status: 400 });

    const { data: oi } = await admin.from('order_items').select('*').eq('id', orderItemId).single<OrderItem>();
    if (!oi) return Response.json({ error: 'Item pesanan tidak ditemukan.' }, { status: 404 });
    const { data: order } = await admin.from('orders').select('*').eq('id', oi.order_id).single();
    if (!order || order.buyer_id !== session.userId) return Response.json({ error: 'Bukan pesanan Anda.' }, { status: 403 });

    const { data: item } = await admin.from('items').select('*').eq('id', oi.item_id).single<Item>();
    if (!item || item.status !== 'diterima_pembeli') {
      return Response.json({ error: 'Barang tidak dalam masa garansi.' }, { status: 400 });
    }

    const settings = await getSettings();
    if (!oi.received_at) return Response.json({ error: 'Tanggal terima belum diisi admin.' }, { status: 400 });
    if (isDue(oi.received_at, settings.warranty_days * DAY, settings)) {
      return Response.json(
        { error: `Masa garansi ${settings.warranty_days} hari sudah lewat. Formulir klaim ditolak.` },
        { status: 400 }
      );
    }

    const paths: string[] = [];
    for (const file of photos.slice(0, 5)) {
      const path = makePath(`claim-${oi.item_id}`, file);
      await uploadFile(PRIVATE_BUCKET_CLAIM, path, file);
      paths.push(path);
    }

    const { data: claim, error } = await admin
      .from('claims')
      .insert({ order_item_id: oi.id, buyer_id: session.userId, reason, photo_paths: paths, video_url: videoUrl })
      .select('id').single();
    if (error) throw new Error(error.message);

    await transitionItem(admin, {
      itemId: item.id, to: 'klaim_diproses', actor: 'pembeli', actorId: session.userId, note: `Klaim diajukan: ${reason}`,
    });

    // PRD §7.2/§7.3/§7.4 - notifikasi consignor, pembeli, admin
    await notify({
      recipientId: session.userId, recipientEmail: session.profile?.email,
      event: 'claim_created', title: 'Klaim diterima, sedang diproses',
      body: `Klaim untuk ${item.merek} ${item.model} diterima dan akan diperiksa admin Hingo.`,
    });
    await notify({
      recipientId: item.consignor_id, event: 'claim_created_consignor', title: 'Klaim pembeli sedang diproses',
      body: `Pembeli mengajukan klaim untuk ${item.merek} ${item.model}. Admin Hingo sedang memeriksa.`,
    });
    const { data: admins } = await admin.from('profiles').select('id,email').eq('is_admin', true);
    for (const a of admins ?? []) {
      await notify({
        recipientId: a.id, recipientEmail: a.email, event: 'claim_new', title: 'Klaim baru masuk',
        body: `Klaim baru untuk ${item.merek} ${item.model} (klaim ${String(claim?.id ?? '').slice(0, 8)}). Periksa di dasbor admin.`,
      });
    }

    return Response.json({ ok: true, warrantyEnds: formatDate(oi.warranty_ends_at) });
  } catch (e) {
    return errorResponse(e);
  }
}
