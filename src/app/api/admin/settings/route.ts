import { NextRequest } from 'next/server';
import { requireAdmin, errorResponse } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { DEFAULT_SETTINGS } from '@/lib/settings';

const NUMERIC_KEYS = new Set(
  Object.keys(DEFAULT_SETTINGS as unknown as Record<string, unknown>).filter(
    (k) => typeof (DEFAULT_SETTINGS as unknown as Record<string, unknown>)[k] === 'number'
  )
);
const JSON_KEYS = new Set(['proposal_schedule_high', 'rejection_reasons', 'bank_info', 'shipping_origin']);

/** Pengaturan admin (fitur 23). Semua angka aturan bisnis disimpan di DB, bukan di kode. */
export async function POST(req: NextRequest) {
  try {
    await requireAdmin(req);
    const body = await req.json();
    const admin = createAdminClient();
    for (const [key, value] of Object.entries(body ?? {})) {
      if (!(key in DEFAULT_SETTINGS)) return Response.json({ error: `Pengaturan tidak dikenal: ${key}` }, { status: 400 });
      if (NUMERIC_KEYS.has(key) && (typeof value !== 'number' || Number.isNaN(value) || value < 0)) {
        return Response.json({ error: `Nilai ${key} harus angka >= 0.` }, { status: 400 });
      }
      if (!NUMERIC_KEYS.has(key) && !JSON_KEYS.has(key)) {
        return Response.json({ error: `Tipe ${key} tidak dikenali.` }, { status: 400 });
      }
      const { error } = await admin
        .from('settings')
        .upsert({ key, value, updated_at: new Date().toISOString() }, { onConflict: 'key' });
      if (error) throw new Error(error.message);
    }
    return Response.json({ ok: true });
  } catch (e) {
    return errorResponse(e);
  }
}
