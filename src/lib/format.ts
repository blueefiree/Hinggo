export function rupiah(n: number | null | undefined): string {
  if (n === null || n === undefined) return '-';
  return 'Rp' + new Intl.NumberFormat('id-ID').format(n);
}

export function rupiahShort(n: number): string {
  if (n >= 1_000_000) return 'Rp' + (n / 1_000_000).toLocaleString('id-ID') + ' juta';
  return rupiah(n);
}

const WIB_OFFSET = 7 * 60 * 60 * 1000;

export function formatDate(iso: string | Date | null | undefined): string {
  if (!iso) return '-';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function formatDateTime(iso: string | Date | null | undefined): string {
  if (!iso) return '-';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    timeZone: 'Asia/Jakarta',
  }).format(d) + ' WIB';
}

export function formatDateLong(iso: string | Date | null | undefined): string {
  if (!iso) return '-';
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Jakarta',
  }).format(d);
}

export function daysBetween(a: Date, b: Date): number {
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}

export function daysSince(iso: string | Date): number {
  const d = typeof iso === 'string' ? new Date(iso) : iso;
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86400000));
}

export function orderCode(id: string, createdAt: string): string {
  const d = new Date(createdAt);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `GRL-${y}${m}${day}-${id.slice(0, 4).toUpperCase()}`;
}

export function itemCode(id: string, kategori: string): string {
  return `${kategori}-${id.slice(0, 4).toUpperCase()}`;
}
