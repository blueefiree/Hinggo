'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function PaymentUploader({ orderId }: { orderId: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const router = useRouter();

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    const res = await fetch(`/api/orders/${orderId}/payment`, { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? 'Gagal mengunggah bukti.');
      return;
    }
    setDone(true);
    router.refresh();
  }

  if (done) {
    return (
      <div className="rounded-card border border-success/30 bg-success-bg p-5 text-sm text-success">
        Bukti transfer terkirim. Menunggu verifikasi admin (maks. 1x24 jam).
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="rounded-card border border-gray-200 p-5 flex flex-col gap-3">
      <div>
        <label className="field-label" htmlFor="proof">Unggah bukti transfer</label>
        <input id="proof" name="file" type="file" accept="image/*,application/pdf" required className="field py-2.5 text-sm" />
        <p className="text-xs text-gray-500 mt-1">Foto bukti transfer, maks. 10 MB.</p>
      </div>
      {error && <p className="text-sm text-danger">{error}</p>}
      <button type="submit" disabled={loading} className="btn-primary">
        {loading ? 'Mengunggah...' : 'Kirim bukti transfer'}
      </button>
    </form>
  );
}
