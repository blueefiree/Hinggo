import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient, createServerSupabase } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { itemId } = await req.json();
    if (!itemId) return Response.json({ error: 'itemId wajib.' }, { status: 400 });

    const supabase = createServerSupabase();
    const { data: item } = await supabase.from('items').select('id,status').eq('id', itemId).single();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (!session.profile?.is_admin && item.status !== 'tayang') {
      return Response.json({ error: 'Barang tidak tersedia.' }, { status: 400 });
    }

    const admin = createAdminClient();
    const { error } = await admin
      .from('cart_items')
      .upsert({ buyer_id: session.userId, item_id: itemId }, { onConflict: 'buyer_id,item_id' });
    if (error) throw new Error(error.message);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const itemId = req.nextUrl.searchParams.get('itemId');
    if (!itemId) return Response.json({ error: 'itemId wajib.' }, { status: 400 });
    const admin = createAdminClient();
    await admin.from('cart_items').delete().eq('buyer_id', session.userId).eq('item_id', itemId);
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
