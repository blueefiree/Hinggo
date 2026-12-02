import { NextRequest } from 'next/server';
import { createAdminClient } from '@/lib/supabase/server';
import { getSettings, isDue, DAY, HOUR, type SettingsMap } from '@/lib/settings';
import { transitionItem, enteredStatusAt } from '@/lib/item-transition';
import { notify } from '@/lib/notify';
import { ensureReturn } from '@/lib/returns';
import { getSession } from '@/lib/auth';
import { rupiah } from '@/lib/format';
import type { Item, PriceProposal } from '@/lib/types';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';

type Admin = ReturnType<typeof createAdminClient>;

async function authorized(req: NextRequest): Promise<boolean> {
  const secret =
    req.headers.get('x-cron-secret') ?? (req.headers.get('authorization')?.replace(/^Bearer\s+/, '') ?? '');
  if (process.env.CRON_SECRET && secret === process.env.CRON_SECRET) return true;
  const s = await getSession();
  return s?.profile?.is_admin === true;
}

async function alreadyNotified(admin: Admin, recipientId: string, event: string): Promise<boolean> {
  const { data } = await admin.from('notification_log').select('id').eq('recipient_id', recipientId).eq('event', event).limit(1);
  return (data ?? []).length > 0;
}

export async function GET(req: NextRequest) {
  if (!(await authorized(req))) return Response.json({ error: 'Tidak berwenang.' }, { status: 401 });
  return run();
}

export async function POST(req: NextRequest) {
  if (!(await authorized(req))) return Response.json({ error: 'Tidak berwenang.' }, { status: 401 });
  return run();
}

async function run() {
  const admin = createAdminClient();
  const settings = await getSettings();
  const stats = { hold_expired: 0, hold_reminders: 0, resi_expired: 0, proposals_created: 0, proposals_reminded: 0, proposals_expired: 0, consignment_ended: 0, consignment_reminders: 0, final_decisions: 0, return_overdue: 0, ready_to_pay: 0, ktp_purged: 0 };

  // ===== 1. Penahanan pesanan 24 jam (PRD §4.3) =====
  const { data: pendingOrders } = await admin.from('orders').select('*').eq('status', 'menunggu_pembayaran');
  for (const order of pendingOrders ?? []) {
    const due = isDue(order.created_at, settings.hold_hours * HOUR, settings);
    const remindDue = isDue(order.created_at, settings.hold_reminder_hours * HOUR, settings);
    if (due) {
      await admin.from('orders').update({ status: 'dibatalkan' }).eq('id', order.id);
      const { data: ois } = await admin.from('order_items').select('item_id').eq('order_id', order.id);
      for (const oi of ois ?? []) {
        try {
          await transitionItem(admin, { itemId: oi.item_id, to: 'tayang', actor: 'sistem', actorId: null, note: 'Penahanan 24 jam berakhir tanpa bukti transfer' });
        } catch { /* mungkin sudah berubah */ }
      }
      await notify({
        recipientId: order.buyer_id, event: `hold_expired:${order.id}`,
        title: 'Penahanan berakhir, pesanan dibatalkan',
        body: 'Bukti transfer tidak masuk dalam batas 24 jam. Pesanan dibatalkan otomatis dan barang kembali tayang di katalog.',
      });
      stats.hold_expired++;
    } else if (remindDue && !(await alreadyNotified(admin, order.buyer_id, `hold_reminder:${order.id}`))) {
      await notify({
        recipientId: order.buyer_id, event: `hold_reminder:${order.id}`,
        title: 'Pengingat: segera transfer',
        body: `Bukti transfer untuk pesanan ${order.id.slice(0, 8).toUpperCase()} belum masuk. Batas penahanan 24 jam sejak checkout.`,
      });
      stats.hold_reminders++;
    }
  }

  // ===== 2. Kedaluwarsa pengajuan: resi tidak diisi dalam 2x24 jam =====
  const { data: awaitingShip } = await admin.from('items').select('*').eq('status', 'menunggu_kiriman');
  for (const item of (awaitingShip ?? []) as Item[]) {
    const at = await enteredStatusAt(admin, item.id, 'menunggu_kiriman');
    if (at && isDue(at, settings.resi_deadline_hours * HOUR, settings)) {
      await admin.from('items').update({ rejection_reason: 'Tidak dikirim tepat waktu' }).eq('id', item.id);
      await transitionItem(admin, {
        itemId: item.id, to: 'ditolak_screening', actor: 'sistem', actorId: null,
        note: 'Resi tidak diisi dalam 2x24 jam',
      });
      await notify({
        recipientId: item.consignor_id, event: `resi_expired:${item.id}`,
        title: 'Pengajuan kedaluwarsa',
        body: `Resi untuk ${item.merek} ${item.model} tidak diisi dalam ${settings.resi_deadline_hours} jam. Pengajuan berstatus Ditolak saat screening dan bisa diajukan ulang.`,
      });
      stats.resi_expired++;
    }
  }

  // ===== 3. Usulan penurunan harga terjadwal (PRD §4.3) =====
  const createdProposalIds = new Set<string>();
  const { data: listed } = await admin.from('items').select('*').eq('status', 'tayang').eq('hidden', false);
  for (const item of (listed ?? []) as Item[]) {
    if (!item.first_listed_at || !item.list_price) continue;
    const highPrice = (item.list_price ?? 0) >= settings.fee_threshold;
    const { data: initialRows } = await admin
      .from('price_history').select('new_price').eq('item_id', item.id).in('reason', ['harga awal', 'perpanjangan'])
      .order('created_at', { ascending: true }).limit(1);
    const basePrice = initialRows?.[0]?.new_price ?? item.list_price;
    const { data: existing } = await admin.from('price_proposals').select('stage,answer,proposed_at').eq('item_id', item.id);
    const stages: number[] = highPrice ? settings.proposal_schedule_high : [settings.proposal_day_low];
    const percent = highPrice ? settings.proposal_percent_high : settings.proposal_percent_low;
    for (let i = 0; i < stages.length; i++) {
      const day = stages[i];
      const stageNo = i + 1;
      if (!isDue(item.first_listed_at, day * DAY, settings)) continue;
      if ((existing ?? []).some((p) => p.stage === stageNo)) continue;
      const proposed = Math.round((basePrice * (100 - percent)) / 100);
      if (proposed < item.min_price) continue;
      const deadline = new Date(Date.now() + (settings.proposal_response_days * DAY) / (settings.demo_speedup || 1));
      const { data: inserted } = await admin.from('price_proposals').insert({
        item_id: item.id, base_price: basePrice, proposed_price: proposed, stage: stageNo,
        response_deadline: deadline.toISOString(),
      }).select('id').single();
      if (inserted?.id) createdProposalIds.add(String(inserted.id));
      await notify({
        recipientId: item.consignor_id, event: `proposal_created:${item.id}:${stageNo}`,
        title: 'Usulan penurunan harga',
        body:
          `Hari ke-${day} barang ${item.merek} ${item.model} tayang. Usulan harga baru: ${rupiah(proposed)} (turun ${percent}% dari ${rupiah(basePrice)}). ` +
          `Jumlah pembeli yang melihat: ${item.view_count}. Batas respons ${settings.proposal_response_days} hari; tanpa jawaban usulan dianggap ditolak dan harga tetap.`,
      });
      stats.proposals_created++;
    }
  }

  // ===== 4-5. Batas respons & pengingat usulan =====
  const { data: openProposals } = await admin.from('price_proposals').select('*').eq('answer', 'menunggu');
  for (const p of (openProposals ?? []) as PriceProposal[]) {
    // Jangan evaluasi usulan yang baru dibuat pada run ini (jendela respons belum berjalan)
    if (createdProposalIds.has(String(p.id))) continue;
    const { data: item } = await admin.from('items').select('*').eq('id', p.item_id).single<Item>();
    if (!item) continue;
    if (isDue(p.proposed_at, settings.proposal_response_days * DAY, settings)) {
      await admin.from('price_proposals').update({ answer: 'tanpa_jawaban', answered_at: new Date().toISOString() }).eq('id', p.id);
      await notify({
        recipientId: item.consignor_id, event: `proposal_expired:${p.id}`,
        title: 'Usulan penurunan harga dianggap ditolak',
        body: `Usulan ${rupiah(p.proposed_price)} untuk ${item.merek} ${item.model} tidak dijawab dalam ${settings.proposal_response_days} hari. Usulan dianggap ditolak dan harga tetap.`,
      });
      stats.proposals_expired++;
    } else if (!p.reminded_at && isDue(p.proposed_at, (settings.proposal_response_days * DAY) / 2, settings)) {
      await admin.from('price_proposals').update({ reminded_at: new Date().toISOString() }).eq('id', p.id);
      await notify({
        recipientId: item.consignor_id, event: `proposal_reminder:${p.id}`,
        title: 'Pengingat usulan penurunan harga',
        body: `Usulan ${rupiah(p.proposed_price)} untuk ${item.merek} ${item.model} menunggu jawabanmu. Tanpa jawaban sampai batas ${settings.proposal_response_days} hari, usulan dianggap ditolak dan harga tetap.`,
      });
      stats.proposals_reminded++;
    }
  }

  // ===== 6-7. Masa penitipan 60 hari + pengingat 7 hari sebelumnya =====
  for (const item of (listed ?? []) as Item[]) {
    if (!item.consignment_ends_at) continue;
    const ends = new Date(item.consignment_ends_at).getTime();
    const now = Date.now();
    const reminderAt = ends - (settings.consignment_reminder_days * DAY) / (settings.demo_speedup || 1);
    if (now >= reminderAt && now < ends && !(await alreadyNotified(admin, item.consignor_id, `consignment_reminder:${item.id}`))) {
      await notify({
        recipientId: item.consignor_id, event: `consignment_reminder:${item.id}`,
        title: 'Masa penitipan hampir habis',
        body: `Masa penitipan ${item.merek} ${item.model} berakhir dalam ${settings.consignment_reminder_days} hari. Siapkan keputusan: perpanjang atau ambil kembali.`,
      });
      stats.consignment_reminders++;
    }
    if (now >= ends) {
      await transitionItem(admin, { itemId: item.id, to: 'masa_habis', actor: 'sistem', actorId: null, settings, note: 'Hari ke-60 sejak pertama tayang' });
      await notify({
        recipientId: item.consignor_id, event: `consignment_ended:${item.id}`,
        title: 'Masa penitipan habis',
        body:
          `Masa penitipan ${item.merek} ${item.model} sudah habis. Pilih perpanjang atau ambil kembali dalam ${settings.final_decision_hours} jam. ` +
          'Tanpa respons, barang dianggap diambil kembali dan masuk Menunggu ongkir kembali.',
      });
      stats.consignment_ended++;
    }
  }

  // ===== 8. Batas keputusan akhir masa (3x24 jam) =====
  const { data: masaHabis } = await admin.from('items').select('*').eq('status', 'masa_habis');
  for (const item of (masaHabis ?? []) as Item[]) {
    const at = await enteredStatusAt(admin, item.id, 'masa_habis');
    if (at && isDue(at, settings.final_decision_hours * HOUR, settings)) {
      await ensureReturn(admin, item.id, 'tidak_diperpanjang', settings);
      await transitionItem(admin, {
        itemId: item.id, to: 'menunggu_ongkir_kembali', actor: 'sistem', actorId: null,
        note: 'Tanpa respons 3x24 jam, dianggap diambil kembali',
      });
      await notify({
        recipientId: item.consignor_id, event: `final_decision_expired:${item.id}`,
        title: 'Barang dianggap diambil kembali',
        body: `Tidak ada respons dalam ${settings.final_decision_hours} jam. Barang masuk Menunggu ongkir kembali; ongkir ${rupiah(settings.shipping_fee_dummy)} ditanggung consignor.`,
      });
      stats.final_decisions++;
    }
  }

  // ===== 9. Batas pembayaran ongkir kembali 1x24 jam — barang tetap disimpan, kirim pengingat =====
  const { data: waitingReturn } = await admin.from('items').select('*').eq('status', 'menunggu_ongkir_kembali');
  for (const item of (waitingReturn ?? []) as Item[]) {
    const at = await enteredStatusAt(admin, item.id, 'menunggu_ongkir_kembali');
    if (at && isDue(at, settings.return_payment_hours * HOUR, settings) &&
        !(await alreadyNotified(admin, item.consignor_id, `return_overdue:${item.id}`))) {
      await notify({
        recipientId: item.consignor_id, event: `return_overdue:${item.id}`,
        title: 'Ongkir kembali belum dibayar',
        body: `Batas pembayaran ongkir kembali ${settings.return_payment_hours} jam sudah lewat. Barang tetap disimpan Hingo dan tidak ditayangkan sampai ongkir dibayar.`,
      });
      stats.return_overdue++;
    }
  }

  // ===== 10. Siap dibayar ke consignor: dana masuk + garansi lewat tanpa klaim =====
  const { data: received } = await admin.from('items').select('*').eq('status', 'diterima_pembeli');
  for (const item of (received ?? []) as Item[]) {
    const { data: oi } = await admin
      .from('order_items').select('*').eq('item_id', item.id).not('received_at', 'is', null)
      .order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!oi?.received_at) continue;
    if (!isDue(oi.received_at, settings.warranty_days * DAY, settings)) continue;
    const { data: openClaim } = await admin
      .from('claims').select('id').eq('order_item_id', oi.id).is('result', null).limit(1);
    if ((openClaim ?? []).length > 0) continue;
    await transitionItem(admin, {
      itemId: item.id, to: 'siap_dibayar', actor: 'sistem', actorId: null, settings,
      note: 'Dana masuk dan masa garansi lewat tanpa klaim',
    });
    await notify({
      recipientId: item.consignor_id, event: `ready_to_pay:${item.id}`,
      title: 'Barang terjual, siap dibayar',
      body: `Penjualan ${item.merek} ${item.model} selesai. Harga jual ${rupiah(oi.sale_price)}, fee ${rupiah(oi.fee)}, jumlah diterima ${rupiah(oi.consignor_amount)}. Pembayaran diproses admin Hingo.`,
    });
    const { data: admins } = await admin.from('profiles').select('id,email').eq('is_admin', true);
    for (const a of admins ?? []) {
      await notify({
        recipientId: a.id, recipientEmail: a.email,
        event: 'payout_queue', title: 'Barang siap dibayar ke consignor',
        body: `${item.merek} ${item.model} siap dibayar: ${rupiah(oi.consignor_amount)} ke consignor. Proses di antrean pembayaran.`,
      });
    }
    stats.ready_to_pay++;
  }

  // ===== 11. Retensi KTP: hapus dokumen 90 hari setelah status akhir (PRD §8) =====
  const finalStatuses = ['ditolak_screening', 'dikembalikan', 'consignor_dibayar'];
  const cutoff = new Date(Date.now() - (settings.ktp_retention_days * DAY) / (settings.demo_speedup || 1)).toISOString();
  const { data: oldDocs } = await admin
    .from('item_documents')
    .select('id,item_id,ktp_path,ownership_proof_path,items!inner(status,updated_at)')
    .in('items.status', finalStatuses)
    .lt('items.updated_at', cutoff);
  for (const doc of oldDocs ?? []) {
    const d = doc as unknown as { id: string; ktp_path: string; ownership_proof_path: string };
    await admin.storage.from('private-docs').remove([d.ktp_path, d.ownership_proof_path]);
    await admin.from('item_documents').delete().eq('id', d.id);
    stats.ktp_purged++;
  }

  return Response.json({ ok: true, stats, ranAt: new Date().toISOString() });
}
