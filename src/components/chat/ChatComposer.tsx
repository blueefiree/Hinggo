'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';

export function ChatComposer({ threadId }: { threadId: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <form
      className="flex gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget;
        const body = String(new FormData(form).get('body') ?? '').trim();
        if (!body) return;
        setLoading(true);
        await fetch('/api/chat/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ threadId, body }),
        });
        form.reset();
        setLoading(false);
        router.refresh();
      }}
    >
      <input name="body" className="field flex-1" placeholder="Tulis pesan..." />
      <button disabled={loading} className="btn-primary">{loading ? '...' : 'Kirim'}</button>
    </form>
  );
}

export function StartChat({ itemId, orderId, kind, label }: { itemId?: string; orderId?: string; kind: 'admin' | 'cs'; label: string }) {
  const [loading, setLoading] = useState(false);
  const router = useRouter();
  return (
    <button
      disabled={loading}
      className="btn-primary"
      onClick={async () => {
        setLoading(true);
        const res = await fetch('/api/chat/thread', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ itemId, orderId, kind }),
        });
        const data = await res.json().catch(() => ({}));
        setLoading(false);
        if (res.ok && data.threadId) router.push(`/chat?thread=${data.threadId}`);
      }}
    >
      {loading ? 'Membuka...' : label}
    </button>
  );
}
