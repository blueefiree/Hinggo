import { NextRequest } from 'next/server';
import { requireUser, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { recordPriceChange } from '@/lib/item-transition';
import { getSettings, isDue, DAY } from '@/lib/settings';
import { notify } from '@/lib/notify';
import { rupiah } from '@/lib/format';
import type { Item, PriceProposal } from '@/lib/types';

/** Jawab usulan penurunan harga (fitur 7). Harga hanya berubah bila consignor setuju. */
export async function POST(req: NextRequest) {
  try {
    const session = await requireUser(req);
    const { proposalId, action } = await req.json();
    if (!proposalId || !['setuju', 'tolak'].includes(action)) {
      return Response.json({ error: 'Aksi tidak valid.' }, { status: 400 });
    }
    const admin = createAdminClient();
    const { data: proposal } = await admin.from('price_proposals').select('*').eq('id', proposalId).single<PriceProposal>();
    if (!proposal) return Response.json({ error: 'Usulan tidak ditemukan.' }, { status: 404 });
    const { data: item } = await admin.from('items').select('*').eq('id', proposal.item_id).single<Item>();
    if (!item || item.consignor_id !== session.userId) return Response.json({ error: 'Bukan barang Anda.' }, { status: 403 });
    if (proposal.answer !== 'menunggu') return Response.json({ error: 'Usulan sudah dijawab.' }, { status: 400 });

    const settings = await getSettings();
    if (isDue(proposal.proposed_at, settings.proposal_response_days * DAY, settings)) {
      return Response.json({ error: 'Batas respons usulan sudah lewat; usulan dianggap ditolak.' }, { status: 400 });
    }

    if (action === 'setuju') {
      if (proposal.proposed_price < item.min_price) {
        return Response.json({ error: 'Harga usulan di bawah harga minimum.' }, { status: 400 });
      }
      await admin.from('items').update({ list_price: proposal.proposed_price }).eq('id', item.id);
      await recordPriceChange(admin, item.id, item.list_price, proposal.proposed_price, 'penurunan harga disetujui consignor', session.userId);
    }
    await admin.from('price_proposals')
      .update({ answer: action, answered_at: new Date().toISOString() })
      .eq('id', proposal.id);

    await notify({
      recipientId: session.userId, event: 'proposal_answered', title: 'Jawaban usulan harga tercatat',
      body: action === 'setuju'
        ? `Kamu menyetujui harga baru ${rupiah(proposal.proposed_price)}. Harga tayang diperbarui.`
        : 'Kamu menolak usulan penurunan harga. Harga tetap.',
    });
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
