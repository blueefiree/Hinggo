import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';

/** Simpan rekening pembayaran & alamat di profil (fitur 1). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const body = await req.json();
    const patch: Record<string, unknown> = {};
    for (const key of [
      'nama', 'whatsapp', 'bank_name', 'bank_account', 'bank_holder',
      'address_label', 'address_recipient', 'address_phone', 'address_full',
    ]) {
      if (body[key] !== undefined) patch[key] = String(body[key] ?? '').trim() || null;
    }
    if (patch.nama === null) delete patch.nama;
    if (patch.whatsapp === null) delete patch.whatsapp;
    const admin = createAdminClient();
    const { error } = await admin.from('profiles').update(patch).eq('id', session.userId);
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
