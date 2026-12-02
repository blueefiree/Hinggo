import type { SupabaseClient } from '@supabase/supabase-js';
import { assertTransition } from './transitions';
import type { Item, ItemStatus } from './types';
import { getSettings, DAY, type SettingsMap } from './settings';

export interface TransitionInput {
  itemId: string;
  to: ItemStatus;
  actor: 'admin' | 'consignor' | 'pembeli' | 'sistem';
  actorId: string | null;
  note?: string;
  /** Pengaturan yang sudah dimuat (hindari query ulang di loop scheduler). */
  settings?: SettingsMap;
}

/**
 * SATU-SATUNYA pintu perubahan status barang (fitur 19).
 * Validasi tabel transisi §4.2 + peran, catat riwayat status, jalankan efek samping.
 */
export async function transitionItem(admin: SupabaseClient, input: TransitionInput): Promise<Item> {
  const { data: item, error } = await admin.from('items').select('*').eq('id', input.itemId).single<Item>();
  if (error || !item) throw new Error('Barang tidak ditemukan.');
  const from = item.status;
  assertTransition(from, input.to, input.actor);

  const settings = input.settings ?? (await getSettings());
  const patch: Record<string, unknown> = { status: input.to };

  // Fitur 17: barang tidak bisa Tayang tanpa laporan uji lolos + harga tayang
  if (input.to === 'tayang' && from === 'diterima_diuji') {
    const { data: report } = await admin
      .from('test_reports').select('passed').eq('item_id', item.id).order('created_at', { ascending: false }).limit(1).maybeSingle();
    if (!report?.passed) throw new Error('Barang tidak bisa tayang tanpa laporan uji yang lolos.');
    if (!item.list_price) throw new Error('Harga tayang belum ditetapkan admin.');
  }

  if (input.to === 'tayang' && !item.first_listed_at) {
    const now = new Date();
    patch.first_listed_at = now.toISOString();
    patch.consignment_ends_at = new Date(now.getTime() + (settings.consignment_days * DAY) / (settings.demo_speedup || 1)).toISOString();
  }

  if (input.to === 'tayang' && from === 'masa_habis') {
    // perpanjangan 1x 30 hari
    if (item.extended) throw new Error('Perpanjangan hanya boleh satu kali.');
    const now = new Date();
    patch.extended = true;
    patch.consignment_ends_at = new Date(now.getTime() + (settings.extension_days * DAY) / (settings.demo_speedup || 1)).toISOString();
  }

  const { data: updated, error: updErr } = await admin
    .from('items')
    .update(patch)
    .eq('id', item.id)
    .eq('status', from)
    .select('*');
  if (updErr) throw new Error(updErr.message);
  if (!updated || updated.length === 0) {
    throw new Error('Status barang sudah berubah (mungkin baru saja dibeli orang lain). Muat ulang halaman.');
  }
  const updatedItem = updated[0] as Item;

  const { error: histErr } = await admin.from('status_history').insert({
    item_id: item.id,
    old_status: from,
    new_status: input.to,
    actor_id: input.actorId,
    actor: input.actor,
    note: input.note ?? null,
  });
  if (histErr) throw new Error(`Gagal mencatat riwayat status: ${histErr.message}`);

  return updatedItem;
}

/** Catat perubahan harga terpisah (riwayat harga append-only). */
export async function recordPriceChange(
  admin: SupabaseClient,
  itemId: string,
  oldPrice: number | null,
  newPrice: number,
  reason: string,
  actorId: string | null
): Promise<void> {
  await admin.from('price_history').insert({ item_id: itemId, old_price: oldPrice, new_price: newPrice, reason, actor_id: actorId });
}

/** Waktu masuk status tertentu (dari riwayat status) — dipakai scheduler untuk aturan waktu. */
export async function enteredStatusAt(admin: SupabaseClient, itemId: string, status: ItemStatus): Promise<string | null> {
  const { data } = await admin
    .from('status_history')
    .select('created_at')
    .eq('item_id', itemId)
    .eq('new_status', status)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  return data?.created_at ?? null;
}
