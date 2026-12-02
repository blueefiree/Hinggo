import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { uploadFile, makePath, PUBLIC_BUCKET_PHOTOS, PRIVATE_BUCKET_DOCS } from '@/lib/storage';
import { notify } from '@/lib/notify';
import { getSettings } from '@/lib/settings';
import { rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Formulir pengajuan titip jual (fitur 2, 3, 4): barang + KTP + bukti kepemilikan + persetujuan syarat. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const admin = createAdminClient();
    const form = await req.formData();

    const kategori = String(form.get('kategori') ?? '');
    const merek = String(form.get('merek') ?? '').trim();
    const model = String(form.get('model') ?? '').trim();
    const kondisi = String(form.get('kondisi') ?? '').trim();
    const lama = String(form.get('lamaPemakaian') ?? '').trim();
    const kelengkapan = String(form.get('kelengkapan') ?? '').trim();
    const notes = String(form.get('notes') ?? '').trim();
    const desired = Number(form.get('desiredPrice'));
    const minPrice = Number(form.get('minPrice'));
    const statement = String(form.get('statement') ?? '') === '1';
    const terms = String(form.get('terms') ?? '') === '1';
    const photos = form.getAll('photos').filter((f): f is File => f instanceof File && f.size > 0);
    const ktp = form.get('ktp') as File | null;
    const bukti = form.get('bukti') as File | null;

    if (!['RAM', 'SSD', 'GPU'].includes(kategori)) return Response.json({ error: 'Kategori wajib RAM/SSD/GPU.' }, { status: 400 });
    if (!merek || !model || !kondisi) return Response.json({ error: 'Merek, model, dan kondisi wajib.' }, { status: 400 });
    if (!desired || !minPrice || desired <= 0 || minPrice <= 0) return Response.json({ error: 'Harga wajib diisi.' }, { status: 400 });
    if (minPrice > desired) return Response.json({ error: 'Harga minimum tidak boleh melebihi harga yang diinginkan.' }, { status: 400 });
    // Fitur 3: pengajuan tidak bisa dikirim tanpa KTP dan bukti kepemilikan
    if (!ktp || ktp.size === 0 || !bukti || bukti.size === 0) {
      return Response.json({ error: 'KTP dan bukti kepemilikan wajib diunggah.' }, { status: 400 });
    }
    if (!statement) return Response.json({ error: 'Pernyataan kepemilikan wajib dicentang.' }, { status: 400 });
    if (!terms) return Response.json({ error: 'Persetujuan syarat penitipan wajib dicentang.' }, { status: 400 });

    const photoPaths: string[] = [];
    for (const f of photos.slice(0, 6)) {
      const path = makePath(`item-${session.userId}`, f);
      await uploadFile(PUBLIC_BUCKET_PHOTOS, path, f);
      photoPaths.push(path);
    }
    const ktpPath = makePath(`ktp-${session.userId}`, ktp);
    await uploadFile(PRIVATE_BUCKET_DOCS, ktpPath, ktp);
    const buktiPath = makePath(`bukti-${session.userId}`, bukti);
    await uploadFile(PRIVATE_BUCKET_DOCS, buktiPath, bukti);

    const { data: item, error } = await admin
      .from('items')
      .insert({
        consignor_id: session.userId,
        kategori, merek, model, kondisi,
        lama_pemakaian: lama, kelengkapan,
        photos: photoPaths,
        desired_price: desired, min_price: minPrice,
        notes: notes || null,
        status: 'diajukan',
      })
      .select('*')
      .single<Item>();
    if (error || !item) throw new Error(error?.message ?? 'Gagal menyimpan pengajuan.');

    await admin.from('item_documents').insert({
      item_id: item.id, ktp_path: ktpPath, ownership_proof_path: buktiPath, ownership_statement: statement,
    });
    await admin.from('terms_acceptances').insert({ consignor_id: session.userId, item_id: item.id });

    const settings = await getSettings();
    await notify({
      recipientId: session.userId, recipientEmail: session.profile?.email,
      event: 'application_received', title: 'Pengajuan diterima',
      body: `Pengajuan ${merek} ${model} diterima dan menunggu screening. Harga diinginkan ${rupiah(desired)}, harga minimum ${rupiah(minPrice)}.`,
    });
    const { data: admins } = await admin.from('profiles').select('id,email').eq('is_admin', true);
    for (const a of admins ?? []) {
      await notify({
        recipientId: a.id, recipientEmail: a.email,
        event: 'new_application', title: 'Pengajuan baru menunggu screening',
        body: `Pengajuan baru: ${merek} ${model} (${kategori}) dari ${session.profile?.nama ?? 'consignor'}. Syarat fee: ${rupiah(settings.fee_flat)} / ${settings.fee_percent}%.`,
      });
    }
    return Response.json({ ok: true, itemId: item.id });
  } catch (e) {
    return errorResponse(e);
  }
}
