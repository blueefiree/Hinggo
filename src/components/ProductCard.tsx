import Link from 'next/link';
import { artForCategory } from '@/lib/status';
import { rupiah } from '@/lib/format';
import type { Item } from '@/lib/types';

/** Kartu produk mengikuti komponen Figma "Product Card": radius 16, border gray-200,
 *  area gambar h190 bg yellow-50, badge "Dicek tim", brand/name/kondisi/harga/seller. */
export function ProductCard({ item, href }: { item: Pick<Item, 'id' | 'merek' | 'model' | 'kondisi' | 'list_price' | 'kategori'>; href?: string }) {
  const url = href ?? `/produk/${item.id}`;
  return (
    <Link
      href={url}
      className="group flex flex-col gap-3 rounded-card border border-gray-200 bg-white p-3 hover:border-gray-300 transition-colors"
    >
      <div className="relative w-full h-[190px] rounded-xl bg-yellow-50 flex items-center justify-center overflow-hidden">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={artForCategory(item.kategori)} alt={item.model} className="w-full h-full object-contain p-2" />
        <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-white px-2 py-[3px] pl-1.5">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-shield.svg" alt="" className="w-3.5 h-3.5" />
          <span className="text-[11px] font-semibold text-success">Dicek tim</span>
        </span>
        <span className="absolute right-2.5 top-2.5 w-8 h-8 rounded-full bg-white flex items-center justify-center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-heart-16.svg" alt="Wishlist" className="w-4 h-4 opacity-70" />
        </span>
      </div>
      <div className="flex flex-col gap-1.5 px-1 pb-1">
        <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">{item.merek}</p>
        <p className="text-[15px] font-semibold leading-5 text-ink line-clamp-2">{item.model}</p>
        <p className="text-xs text-gray-500">{item.kondisi} · 1 barang</p>
        <p className="text-lg font-extrabold text-ink">{rupiah(item.list_price)}</p>
        <p className="flex items-center gap-1 text-xs text-gray-500">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/assets/icon-shield.svg" alt="" className="w-3.5 h-3.5" />
          Dikelola Hingo · Jakarta
        </p>
      </div>
    </Link>
  );
}
