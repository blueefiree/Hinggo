import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createServerSupabase } from '@/lib/supabase/server';
import { getSettings } from '@/lib/settings';
import { CheckoutClient } from '@/components/checkout/CheckoutClient';
import type { Item } from '@/lib/types';

export const revalidate = 0;

export default async function CheckoutPage({ searchParams }: { searchParams: { items?: string } }) {
  const session = await getSession();
  if (!session) redirect('/masuk?next=/keranjang');
  const ids = (searchParams.items ?? '').split(',').filter(Boolean);
  if (ids.length === 0) redirect('/keranjang');

  const supabase = createServerSupabase();
  const settings = await getSettings();
  const { data } = await supabase.from('items').select('id,merek,model,kondisi,kategori,list_price,status').in('id', ids);
  const items = (data ?? []).filter((i) => i.status === 'tayang') as Item[];
  if (items.length === 0) redirect('/keranjang');

  const insurance = items.some((i) => (i.list_price ?? 0) > settings.insurance_threshold) ? settings.insurance_fee_dummy : 0;

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
      <p className="text-xs text-gray-500 mb-2">KERANJANG &gt; CHECKOUT &gt; PEMBAYARAN</p>
      <h1 className="text-h2 lg:text-h1 font-bold text-ink">Checkout transfer manual</h1>
      <p className="text-sm text-gray-500 mb-6">Cek detail pesananmu sebelum melanjutkan pembayaran.</p>
      <CheckoutClient
        items={items.map((i) => ({
          id: i.id, merek: i.merek, model: i.model, kondisi: i.kondisi, kategori: i.kategori,
          list_price: i.list_price ?? 0,
        }))}
        shipping={settings.shipping_fee_dummy}
        insurance={insurance}
        bank={settings.bank_info}
        profile={session.profile ?? { address_recipient: null, address_phone: null, address_full: null }}
      />
    </div>
  );
}
