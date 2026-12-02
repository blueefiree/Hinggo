export function SubHeader() {
  return (
    <div className="hidden lg:block bg-yellow-50 border-b border-yellow-100">
      <div className="max-w-[1440px] mx-auto px-20 py-2.5 flex items-center justify-between text-[13px] text-gray-700">
        <span>Titip jual gear. Kami cek, simpan, dan pasarkan.</span>
        <span className="flex items-center gap-1.5">
          Konsinyasi dikelola tim kami ·{' '}
          <a href="/kebijakan" className="underline underline-offset-2">Pusat bantuan</a>
        </span>
      </div>
    </div>
  );
}
