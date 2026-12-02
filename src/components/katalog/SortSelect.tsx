'use client';

import { useRouter, useSearchParams } from 'next/navigation';

const SORTS = [
  { value: 'terbaru', label: 'Terbaru' },
  { value: 'harga_asc', label: 'Harga terendah' },
  { value: 'harga_desc', label: 'Harga tertinggi' },
];

export function SortSelect({ value }: { value: string }) {
  const router = useRouter();
  const params = useSearchParams();
  return (
    <select
      value={SORTS.some((s) => s.value === value) ? value : 'terbaru'}
      onChange={(e) => {
        const p = new URLSearchParams(params.toString());
        p.set('sort', e.target.value);
        router.push(`/katalog?${p.toString()}`);
      }}
      className="h-10 rounded-full border border-gray-300 bg-white px-4 pr-8 text-[13px] font-medium text-ink focus:outline-none"
    >
      {SORTS.map((s) => (
        <option key={s.value} value={s.value}>Urutkan: {s.label}</option>
      ))}
    </select>
  );
}
