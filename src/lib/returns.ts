import type { SupabaseClient } from '@supabase/supabase-js';
import type { SettingsMap } from './settings';
import type { ItemReturn } from './types';

/** Pastikan baris pengembalian ada untuk barang (idempoten per siklus pengembalian). */
export async function ensureReturn(
  admin: SupabaseClient,
  itemId: string,
  reason: ItemReturn['reason'],
  settings: SettingsMap
): Promise<ItemReturn> {
  const { data: existing } = await admin
    .from('item_returns')
    .select('*')
    .eq('item_id', itemId)
    .eq('reason', reason)
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (existing) return existing as ItemReturn;

  const withdrawalFee = reason === 'ditarik' ? settings.withdrawal_fee : 0;
  const { data, error } = await admin
    .from('item_returns')
    .insert({
      item_id: itemId,
      reason,
      shipping_fee: settings.shipping_fee_dummy,
      withdrawal_fee: withdrawalFee,
    })
    .select('*')
    .single();
  if (error) throw new Error(error.message);
  return data as ItemReturn;
}
