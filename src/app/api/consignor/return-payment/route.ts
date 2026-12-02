import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { uploadFile, makePath, PRIVATE_BUCKET_PAYMENT } from '@/lib/storage';
import { notify } from '@/lib/notify';
import type { Item } from '@/lib/types';

/** Unggah bukti transfer ongkir kembali (+ biaya penarikan) — PRD §4.4. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const form = await req.formData();
    const itemId = String(form.get('itemId') ?? '');
    const file = form.get('file') as File | null;
    if (!itemId || !file || file.size === 0) return Response.json({ error: 'Item dan file bukti wajib.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: item } = await admin.from('items').select('*').eq('id', itemId).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (item.consignor_id !== session.userId) return Response.json({ error: 'Bukan barang Anda.' }, { status: 403 });
    if (item.status !== 'menunggu_ongkir_kembali') {
      return Response.json({ error: 'Barang tidak dalam status Menunggu ongkir kembali.' }, { status: 400 });
    }

    const { data: ret } = await admin
      .from('item_returns').select('*').eq('item_id', item.id)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!ret) return Response.json({ error: 'Data pengembalian belum dibuat admin.' }, { status: 400 });

    const path = makePath(`return-${item.id}`, file);
    await uploadFile(PRIVATE_BUCKET_PAYMENT, path, file);
    await admin.from('item_returns').update({ proof_path: path, proof_status: 'menunggu_verifikasi' }).eq('id', ret.id);

    const { data: admins } = await admin.from('profiles').select('id,email').eq('is_admin', true);
    for (const a of admins ?? []) {
      await notify({
        recipientId: a.id, recipientEmail: a.email,
        event: 'return_payment_uploaded', title: 'Bukti ongkir kembali masuk',
        body: `Consignor mengunggah bukti pembayaran ongkir kembali untuk ${item.merek} ${item.model}. Verifikasi di dasbor admin.`,
      });
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
