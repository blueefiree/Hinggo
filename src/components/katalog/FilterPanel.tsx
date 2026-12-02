import Link from 'next/link';

const KATEGORI = ['RAM', 'SSD', 'GPU'];
const KONDISI = ['Sangat baik', 'Baik', 'Layak pakai'];

export function FilterPanel({
  q, kategori, kondisi, min, max, sort,
}: {
  q?: string; kategori?: string; kondisi?: string; min?: string; max?: string; sort?: string;
}) {
  return (
    <form method="GET" action="/katalog" className="flex flex-col gap-6">
      <input type="hidden" name="q" value={q ?? ''} />
      <input type="hidden" name="sort" value={sort ?? 'terbaru'} />
      <div className="flex items-center justify-between">
        <p className="text-h3 font-semibold text-ink">Filter</p>
        <Link href="/katalog" className="text-[13px] text-gray-700 underline underline-offset-2">Reset</Link>
      </div>
      <div>
        <p className="text-base font-bold text-ink mb-3">Kategori</p>
        <div className="flex flex-col gap-2.5">
          <label className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
            <input type="radio" name="kategori" value="" defaultChecked={!kategori} className="accent-yellow-500 w-[18px] h-[18px]" />
            Semua kategori
          </label>
          {KATEGORI.map((k) => (
            <label key={k} className="flex items-center gap-2.5 text-sm text-ink cursor-pointer">
              <input type="radio" name="kategori" value={k} defaultChecked={kategori === k} className="accent-yellow-500 w-[18px] h-[18px]" />
              {k}
            </label>
          ))}
        </div>
      </div>
      <div className="border-t border-gray-200 pt-5">
        <p className="text-base font-bold text-ink mb-1">Kondisi barang</p>
        <p className="text-xs text-gray-500 mb-3">Layak pakai, fungsi normal</p>
        <div className="flex flex-wrap gap-2">
          {KONDISI.map((k) => (
            <label key={k} className="cursor-pointer">
              <input type="radio" name="kondisi" value={k} defaultChecked={kondisi === k} className="peer sr-only" />
              <span className="chip peer-checked:bg-yellow-100 peer-checked:border-yellow-500">{k}</span>
            </label>
          ))}
        </div>
      </div>
      <div className="border-t border-gray-200 pt-5 flex flex-col gap-3">
        <div>
          <label className="field-label" htmlFor="min">Harga minimum</label>
          <input id="min" name="min" inputMode="numeric" placeholder="Rp0" defaultValue={min} className="field" />
        </div>
        <div>
          <label className="field-label" htmlFor="max">Harga maksimum</label>
          <input id="max" name="max" inputMode="numeric" placeholder="Rp2.000.000" defaultValue={max} className="field" />
        </div>
        <button type="submit" className="btn-primary w-full">Terapkan filter</button>
      </div>
      <div className="border-t border-gray-200 pt-5">
        <p className="text-base font-bold text-ink mb-2">Asal pengiriman</p>
        <p className="field flex items-center text-gray-700">Jakarta Selatan</p>
        <p className="text-xs text-gray-500 mt-2">Bisa dikirim ke seluruh Indonesia</p>
      </div>
    </form>
  );
}
