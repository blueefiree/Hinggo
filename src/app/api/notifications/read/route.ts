import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';

/** Tandai notifikasi dasbor sudah dibaca (fitur 28). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { id } = await req.json().catch(() => ({}));
    const admin = createAdminClient();
    let q = admin.from('notification_log').update({ read_at: new Date().toISOString() }).eq('recipient_id', session.userId).is('read_at', null);
    if (id) q = admin.from('notification_log').update({ read_at: new Date().toISOString() }).eq('recipient_id', session.userId).eq('id', id);
    const { error } = await q;
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
