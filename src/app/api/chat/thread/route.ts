import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';

/** Buat/ambil thread chat (consignor<->admin per barang, pembeli<->CS per pesanan). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { itemId, orderId, kind } = await req.json();
    const type = kind === 'admin' ? 'admin' : 'cs';
    const admin = createAdminClient();

    let query = admin.from('chat_threads').select('*').eq('user_id', session.userId).eq('kind', type);
    query = itemId ? query.eq('item_id', itemId) : query.is('item_id', null);
    query = orderId ? query.eq('order_id', orderId) : query.is('order_id', null);
    const { data: existing } = await query.limit(1).maybeSingle();
    if (existing) return Response.json({ threadId: existing.id });

    const { data, error } = await admin
      .from('chat_threads')
      .insert({ user_id: session.userId, item_id: itemId ?? null, order_id: orderId ?? null, kind: type })
      .select('id').single();
    if (error) throw new Error(error.message);
    return Response.json({ threadId: data.id });
  } catch (e) {
    return errorResponse(e);
  }
}
