import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';

/** Kirim pesan chat (peserta thread atau admin). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { threadId, body } = await req.json();
    const text = String(body ?? '').trim();
    if (!threadId || !text) return Response.json({ error: 'Pesan tidak boleh kosong.' }, { status: 400 });
    if (text.length > 2000) return Response.json({ error: 'Pesan maksimal 2000 karakter.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: thread } = await admin.from('chat_threads').select('*').eq('id', threadId).single();
    if (!thread) return Response.json({ error: 'Thread tidak ditemukan.' }, { status: 404 });
    const isAdmin = session.profile?.is_admin === true;
    if (!isAdmin && thread.user_id !== session.userId) return Response.json({ error: 'Bukan thread Anda.' }, { status: 403 });

    const { error } = await admin.from('chat_messages').insert({
      thread_id: threadId, sender_id: session.userId, is_admin: isAdmin, body: text,
    });
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
