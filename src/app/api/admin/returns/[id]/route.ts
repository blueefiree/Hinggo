import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';

/** Admin verifikasi bukti pembayaran ongkir kembali consignor. */
export async function POST(req: NextRequest, { params }: { params: { id: string } }) {
  try {
    await requireAdmin(req);
    const { action } = await req.json();
    if (!['lunas', 'tolak'].includes(action)) return Response.json({ error: 'Aksi tidak valid.' }, { status: 400 });
    const admin = createAdminClient();
    if (action === 'lunas') {
      const { error } = await admin
        .from('item_returns')
        .update({ proof_status: 'lunas', paid_at: new Date().toISOString() })
        .eq('id', params.id);
      if (error) throw new Error(error.message);
    } else {
      await admin.from('item_returns').update({ proof_status: 'belum_bayar' }).eq('id', params.id);
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
