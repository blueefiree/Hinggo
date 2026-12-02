import Link from 'next/link';
import { Suspense } from 'react';
import { createServerSupabase } from '@/lib/supabase/server';
import { ProductCard } from '@/components/ProductCard';
import { FilterPanel } from '@/components/katalog/FilterPanel';
import { SortSelect } from '@/components/katalog/SortSelect';

export const revalidate = 0;

type SearchParams = { q?: string; kategori?: string; kondisi?: string; min?: string; max?: string; sort?: string };

export default async function KatalogPage({ searchParams }: { searchParams: SearchParams }) {
  const supabase = createServerSupabase();
  let query = supabase
    .from('items')
    .select('id,merek,model,kondisi,list_price,kategori')
    .eq('status', 'tayang');

  if (searchParams.q) {
    const q = searchParams.q.replace(/[%,]/g, '');
    query = query.or(`merek.ilike.%${q}%,model.ilike.%${q}%,kondisi.ilike.%${q}%`);
  }
  if (searchParams.kategori && ['RAM', 'SSD', 'GPU'].includes(searchParams.kategori)) {
    query = query.eq('kategori', searchParams.kategori);
  }
  if (searchParams.kondisi) query = query.eq('kondisi', searchParams.kondisi);
  if (searchParams.min) query = query.gte('list_price', Number(searchParams.min) || 0);
  if (searchParams.max) query = query.lte('list_price', Number(searchParams.max) || 0);

  if (searchParams.sort === 'harga_asc') query = query.order('list_price', { ascending: true });
  else if (searchParams.sort === 'harga_desc') query = query.order('list_price', { ascending: false });
  else query = query.order('created_at', { ascending: false });

  const { data } = await query.limit(60);
  const items = data ?? [];
  const chips = [
    { label: 'Semua gear', value: '' },
    { label: 'RAM', value: 'RAM' },
    { label: 'SSD', value: 'SSD' },
    { label: 'GPU', value: 'GPU' },
  ];

  return (
    <div>
      {/* Hero kecil mobile (mengikuti katalog mobile Figma) */}
      <div className="lg:hidden px-5 pt-4">
        <div className="rounded-tile border border-yellow-200 bg-yellow-50 p-5">
          <p className="text-xs text-gray-700 mb-2">Cari RAM, SSD, dan GPU bekas teruji.</p>
          <h1 className="text-[24px] leading-8 font-extrabold text-ink">RAM, SSD, dan GPU bekas.</h1>
          <p className="text-sm text-gray-500 mt-2">Barang titipan pilihan. Dicek, disimpan, dan dikirim oleh tim Hingo.</p>
        </div>
      </div>

      {/* Baris chip kategori */}
      <div className="px-5 lg:px-20 pt-5 flex flex-wrap gap-2">
        {chips.map((c) => {
          const p = new URLSearchParams();
          if (searchParams.q) p.set('q', searchParams.q);
          if (c.value) p.set('kategori', c.value);
          if (searchParams.kondisi) p.set('kondisi', searchParams.kondisi);
          if (searchParams.min) p.set('min', searchParams.min);
          if (searchParams.max) p.set('max', searchParams.max);
          if (searchParams.sort) p.set('sort', searchParams.sort);
          const active = (searchParams.kategori ?? '') === c.value;
          return (
            <Link key={c.label} href={`/katalog?${p.toString()}`} className={`chip ${active ? 'chip-active' : ''}`}>
              {c.label}
            </Link>
          );
        })}
      </div>

      <div className="px-5 lg:px-20 py-6 flex gap-8">
        {/* Sidebar desktop */}
        <aside className="hidden lg:block w-[240px] shrink-0">
          <div className="rounded-card border border-gray-200 p-5">
            <FilterPanel
              q={searchParams.q} kategori={searchParams.kategori} kondisi={searchParams.kondisi}
              min={searchParams.min} max={searchParams.max} sort={searchParams.sort}
            />
          </div>
        </aside>

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between mb-4 gap-3">
            <div>
              <h2 className="hidden lg:block text-h2 font-bold text-ink">RAM, SSD, GPU preloved</h2>
              <p className="text-sm text-gray-500">
                {items.length} barang ditemukan{searchParams.q ? ` untuk “${searchParams.q}”` : ''}
              </p>
            </div>
            <Suspense>
              <SortSelect value={searchParams.sort ?? 'terbaru'} />
            </Suspense>
          </div>

          {/* Filter mobile (collapsible bawaan browser via details) */}
          <details className="lg:hidden mb-4 rounded-card border border-gray-200">
            <summary className="px-5 py-3 text-sm font-semibold cursor-pointer">Filter & urutkan harga</summary>
            <div className="px-5 pb-5">
              <FilterPanel
                q={searchParams.q} kategori={searchParams.kategori} kondisi={searchParams.kondisi}
                min={searchParams.min} max={searchParams.max} sort={searchParams.sort}
              />
            </div>
          </details>

          {items.length === 0 ? (
            <div className="rounded-card border border-dashed border-gray-300 p-10 text-center text-sm text-gray-500">
              Tidak ada barang yang cocok. Coba ubah filter atau kata pencarian.
            </div>
          ) : (
            <div className="grid grid-cols-2 lg:grid-cols-3 gap-4 lg:gap-6">
              {items.map((it) => (
                <ProductCard key={it.id} item={it as never} />
              ))}
            </div>
          )}
          <p className="text-center text-xs text-gray-500 mt-8">
            Kamu sudah melihat semua barang. Simpan pencarian untuk temuan baru.
          </p>
        </div>
      </div>
    </div>
  );
}
