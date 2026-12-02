import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { getSettings } from '@/lib/settings';
import { CartClient } from '@/components/keranjang/CartClient';

export const revalidate = 0;

export default async function KeranjangPage() {
  const session = await getSession();
  if (!session) redirect('/masuk?next=/keranjang');
  const supabase = createServerSupabase();
  const settings = await getSettings();

  const { data } = await supabase
    .from('cart_items')
    .select('item_id, items ( id, merek, model, kondisi, kategori, list_price, status )')
    .eq('buyer_id', session.userId);

  const rows = (data ?? [])
    .map((r) => (r as unknown as { items: { id: string; merek: string; model: string; kondisi: string; kategori: string; list_price: number; status: string } | null }).items)
    .filter(Boolean)
    .map((i) => ({
      itemId: i!.id,
      merek: i!.merek,
      model: i!.model,
      kondisi: i!.kondisi,
      kategori: i!.kategori,
      list_price: i!.list_price,
      status: i!.status,
    }));

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
      <p className="text-xs text-gray-500 mb-2">BELANJA / KERANJANG</p>
      <h1 className="text-h2 lg:text-h1 font-bold text-ink">Keranjangmu</h1>
      <p className="text-sm text-gray-500 mb-6">Satu temuan bagus, siap jadi milikmu.</p>
      <CartClient
        rows={rows}
        shipping={settings.shipping_fee_dummy}
        insuranceThreshold={settings.insurance_threshold}
        insuranceFee={settings.insurance_fee_dummy}
      />
    </div>
  );
}
