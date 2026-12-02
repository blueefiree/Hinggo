import { createServerSupabase } from './supabase/server';
import type { SettingsMap } from './types';

export type { SettingsMap } from './types';

export const DEFAULT_SETTINGS: SettingsMap = {
  fee_flat: 10000,
  fee_percent: 5,
  fee_threshold: 200000,
  shipping_fee_dummy: 18000,
  insurance_threshold: 500000,
  insurance_fee_dummy: 5000,
  withdrawal_fee: 25000,
  hold_hours: 24,
  hold_reminder_hours: 12,
  proposal_schedule_high: [21, 36, 50],
  proposal_percent_high: 5,
  proposal_day_low: 30,
  proposal_percent_low: 10,
  proposal_response_days: 3,
  consignment_days: 60,
  extension_days: 30,
  final_decision_hours: 72,
  resi_deadline_hours: 48,
  return_payment_hours: 24,
  warranty_days: 7,
  consignment_reminder_days: 7,
  demo_speedup: 1,
  ktp_retention_days: 90,
  rejection_reasons: [
    'Barang tidak berfungsi',
    'Kondisi tidak sesuai pengajuan',
    'Bukti kepemilikan tidak memenuhi syarat',
    'Rusak dalam pengiriman',
    'Kategori tidak diterima',
    'Tidak dikirim tepat waktu',
    'Lainnya (catatan wajib)',
  ],
  bank_info: { bank: 'BCA', number: '1234567890', holder: 'Hingo' },
  shipping_origin: 'Jakarta Selatan',
};

/** Muat semua pengaturan dari database (fitur 23). Tidak ada angka aturan yang di-hardcode di logika. */
export async function getSettings(): Promise<SettingsMap> {
  const supabase = createServerSupabase();
  const { data } = await supabase.from('settings').select('key,value');
  const map: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const row of data ?? []) map[row.key] = row.value;
  return map as unknown as SettingsMap;
}

/** Skala percepatan waktu untuk demo (fitur 23). */
export function speedup(settings: SettingsMap): number {
  return settings.demo_speedup > 0 ? settings.demo_speedup : 1;
}

/** Waktu efektif yang sudah berjalan (ms), memperhitungkan percepatan demo. */
export function scaledElapsedMs(from: string | Date, settings: SettingsMap, now = new Date()): number {
  const f = typeof from === 'string' ? new Date(from) : from;
  return (now.getTime() - f.getTime()) * speedup(settings);
}

/** true bila durasi (ms efektif) sudah terlampaui sejak `from`. */
export function isDue(from: string | Date, durationMs: number, settings: SettingsMap, now = new Date()): boolean {
  return scaledElapsedMs(from, settings, now) >= durationMs;
}

/** Tenggat nyata (untuk ditampilkan) dari sebuah durasi efektif. */
export function deadlineAt(from: string | Date, durationMs: number, settings: SettingsMap): Date {
  const f = typeof from === 'string' ? new Date(from) : from;
  return new Date(f.getTime() + durationMs / speedup(settings));
}

export const HOUR = 3600_000;
export const DAY = 24 * HOUR;

