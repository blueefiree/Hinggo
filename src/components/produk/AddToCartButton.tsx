'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function AddToCartButton({ itemId, disabled }: { itemId: string; disabled?: boolean }) {
  const [state, setState] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const router = useRouter();

  async function add() {
    setState('loading');
    setMessage('');
    const res = await fetch('/api/cart', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ itemId }),
    });
    if (res.status === 401) {
      router.push(`/masuk?next=/produk/${itemId}`);
      return;
    }
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setState('error');
      setMessage(data.error ?? 'Gagal menambahkan ke keranjang.');
      return;
    }
    setState('done');
    router.refresh();
  }

  if (disabled) {
    return <button disabled className="btn-secondary flex-1">Tidak tersedia</button>;
  }

  return (
    <div className="flex-1 flex flex-col gap-1">
      <button onClick={add} disabled={state === 'loading'} className="btn-primary w-full">
        {state === 'loading' ? 'Menambahkan...' : state === 'done' ? 'Masuk keranjang ✓' : 'Tambah keranjang'}
      </button>
      {message && <p className="text-xs text-danger">{message}</p>}
    </div>
  );
}
