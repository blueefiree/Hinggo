import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { transitionItem } from '@/lib/item-transition';
import { getSettings, isDue, HOUR } from '@/lib/settings';
import type { Item } from '@/lib/types';

/** Isi resi pengiriman ke Hingo (fitur 6). Butuh persetujuan syarat (fitur 4). */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { itemId, resi } = await req.json();
    if (!itemId || !resi || !String(resi).trim()) return Response.json({ error: 'Nomor resi wajib.' }, { status: 400 });

    const admin = createAdminClient();
    const { data: item } = await admin.from('items').select('*').eq('id', itemId).single<Item>();
    if (!item) return Response.json({ error: 'Barang tidak ditemukan.' }, { status: 404 });
    if (item.consignor_id !== session.userId) return Response.json({ error: 'Bukan barang Anda.' }, { status: 403 });

    const { data: terms } = await admin.from('terms_acceptances').select('id').eq('item_id', itemId).maybeSingle();
    if (!terms) return Response.json({ error: 'Setujui syarat penitipan sebelum mengisi resi.' }, { status: 400 });

    if (item.status !== 'menunggu_kiriman') {
      return Response.json({ error: 'Resi hanya bisa diisi pada status Disetujui, menunggu kiriman.' }, { status: 400 });
    }

    const settings = await getSettings();
    const { data: approved } = await admin
      .from('status_history').select('created_at').eq('item_id', itemId).eq('new_status', 'menunggu_kiriman')
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (approved && isDue(approved.created_at, settings.resi_deadline_hours * HOUR, settings)) {
      return Response.json(
        { error: `Batas isi resi ${settings.resi_deadline_hours} jam sudah lewat. Pengajuan kedaluwarsa; silakan ajukan ulang.` },
        { status: 400 }
      );
    }

    await admin.from('items').update({ resi: String(resi).trim() }).eq('id', item.id);
    await transitionItem(admin, {
      itemId: item.id, to: 'dalam_perjalanan', actor: 'consignor', actorId: session.userId, note: `Resi: ${String(resi).trim()}`,
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
