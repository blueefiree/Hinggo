import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { uploadFile, makePath, PRIVATE_BUCKET_PAYMENT } from '@/lib/storage';
import { notify } from '@/lib/notify';

/** Unggah bukti transfer pembeli (fitur 12). Pesanan -> menunggu verifikasi admin. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    const session = await requireUser(req);
    const admin = createAdminClient();
    const { data: order } = await admin.from('orders').select('*').eq('id', params.id).single();
    if (!order) return Response.json({ error: 'Pesanan tidak ditemukan.' }, { status: 404 });
    if (order.buyer_id !== session.userId) return Response.json({ error: 'Bukan pesanan Anda.' }, { status: 403 });
    if (order.status !== 'menunggu_pembayaran' && order.status !== 'menunggu_verifikasi') {
      return Response.json({ error: 'Pesanan tidak menerima bukti transfer lagi.' }, { status: 400 });
    }

    const form = await req.formData();
    const file = form.get('file') as File | null;
    if (!file || file.size === 0) return Response.json({ error: 'File bukti transfer wajib.' }, { status: 400 });
    if (file.size > 10 * 1024 * 1024) return Response.json({ error: 'Ukuran file maksimal 10 MB.' }, { status: 400 });

    const path = makePath(`order-${order.id}`, file);
    await uploadFile(PRIVATE_BUCKET_PAYMENT, path, file);

    await admin
      .from('orders')
      .update({ payment_proof_path: path, payment_uploaded_at: new Date().toISOString(), status: 'menunggu_verifikasi' })
      .eq('id', order.id);

    // PRD §7.4 - notifikasi admin: bukti transfer masuk
    const { data: admins } = await admin.from('profiles').select('id,email').eq('is_admin', true);
    for (const a of admins ?? []) {
      await notify({
        recipientId: a.id,
        recipientEmail: a.email,
        event: 'payment_uploaded',
        title: 'Bukti transfer masuk',
        body: `Pembeli mengunggah bukti transfer untuk pesanan ${order.id.slice(0, 8).toUpperCase()} sebesar Rp${Number(order.total).toLocaleString('id-ID')}. Verifikasi di dasbor admin.`,
      });
    }

    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
