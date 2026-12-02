'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ClaimForm({ orderItemId, warrantyEnd, disabledReason }: { orderItemId: string; warrantyEnd: string; disabledReason?: string }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const router = useRouter();

  if (done) {
    return <p className="text-sm text-success">Klaim terkirim dan sedang diproses admin Hingo.</p>;
  }
  if (disabledReason) {
    return <p className="text-sm text-gray-500">{disabledReason}</p>;
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);
    const fd = new FormData(e.currentTarget);
    fd.set('orderItemId', orderItemId);
    const res = await fetch('/api/claims', { method: 'POST', body: fd });
    const data = await res.json().catch(() => ({}));
    setLoading(false);
    if (!res.ok) {
      setError(data.error ?? 'Gagal mengirim klaim.');
      return;
    }
    setDone(true);
    router.refresh();
  }

  return (
    <div>
      {!open ? (
        <button onClick={() => setOpen(true)} className="btn-secondary">Ajukan klaim garansi</button>
      ) : (
        <form onSubmit={submit} className="rounded-card border border-gray-200 p-5 flex flex-col gap-3 mt-2">
          <p className="text-xs text-gray-500">Garansi berlaku sampai {warrantyEnd}. Klaim wajib disertai foto dan tautan video.</p>
          <div>
            <label className="field-label">Alasan klaim</label>
            <textarea name="reason" required className="field h-20 py-3" placeholder="Jelaskan kerusakan/ketidaksesuaian" />
          </div>
          <div>
            <label className="field-label">Tautan video (YouTube/Drive, unlisted)</label>
            <input name="videoUrl" required className="field" placeholder="https://..." />
          </div>
          <div>
            <label className="field-label">Foto bukti (bisa lebih dari satu)</label>
            <input name="photos" type="file" accept="image/*" multiple required className="field py-2.5 text-sm" />
          </div>
          {error && <p className="text-sm text-danger">{error}</p>}
          <div className="flex gap-3">
            <button type="submit" disabled={loading} className="btn-primary">{loading ? 'Mengirim...' : 'Kirim klaim'}</button>
            <button type="button" onClick={() => setOpen(false)} className="btn-secondary">Batal</button>
          </div>
        </form>
      )}
    </div>
  );
}
