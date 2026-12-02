import Link from 'next/link';

export function Logo({ variant = 'dark', size = 'md' }: { variant?: 'dark' | 'light'; size?: 'sm' | 'md' }) {
  const mark = size === 'sm' ? 'w-8 h-8 rounded-[9px]' : 'w-9 h-9 rounded-[10px]';
  const initial = size === 'sm' ? 'text-[17px]' : 'text-xl';
  const word = size === 'sm' ? 'text-[20px]' : 'text-[22px]';
  return (
    <Link href="/" className="flex items-center gap-[10px] shrink-0">
      <span className={`${mark} bg-yellow-500 flex items-center justify-center`}>
        <span className={`${initial} font-extrabold text-ink leading-none`}>H</span>
      </span>
      <span className={`${word} font-extrabold ${variant === 'light' ? 'text-white' : 'text-ink'}`}>Hingo</span>
    </Link>
  );
}
