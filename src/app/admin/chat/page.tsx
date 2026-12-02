import Link from 'next/link';
import { createAdminClient } from '@/lib/supabase/server';
import { ChatComposer } from '@/components/chat/ChatComposer';
import { formatDateTime } from '@/lib/format';
import type { ChatMessage, ChatThread } from '@/lib/types';

export const revalidate = 0;

export default async function AdminChatPage({ searchParams }: { searchParams: { thread?: string } }) {
  const admin = createAdminClient();
  const { data: threadsRaw } = await admin.from('chat_threads').select('*').order('created_at', { ascending: false }).limit(50);
  const threads = (threadsRaw ?? []) as ChatThread[];
  const userIds = [...new Set(threads.map((t) => t.user_id))];
  const { data: users } = userIds.length ? await admin.from('profiles').select('id,nama,email').in('id', userIds) : { data: [] };

  const active = threads.find((t) => t.id === searchParams.thread) ?? threads[0] ?? null;
  const { data: messagesRaw } = active
    ? await admin.from('chat_messages').select('*').eq('thread_id', active.id).order('created_at', { ascending: true })
    : { data: [] as ChatMessage[] };
  const messages = (messagesRaw ?? []) as ChatMessage[];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h1 className="text-h2 font-bold text-ink">Chat masuk</h1>
        <p className="text-sm text-gray-500">Balas pesan consignor (admin) dan pembeli (CS).</p>
      </div>
      <div className="grid lg:grid-cols-[300px_1fr] gap-4 items-start">
        <div className="rounded-card border border-gray-200 bg-white p-3">
          {threads.length === 0 && <p className="text-sm text-gray-500 p-2">Belum ada chat.</p>}
          {threads.map((t) => (
            <Link
              key={t.id}
              href={`/admin/chat?thread=${t.id}`}
              className={`block rounded-lg px-3 py-2 text-sm ${active?.id === t.id ? 'bg-yellow-100 font-semibold text-ink' : 'text-gray-700 hover:bg-gray-100'}`}
            >
              {(users ?? []).find((u) => u.id === t.user_id)?.nama ?? 'Pengguna'} · {t.kind === 'admin' ? 'Admin' : 'CS'}
              <span className="block text-xs text-gray-500">{formatDateTime(t.created_at)}</span>
            </Link>
          ))}
        </div>
        <div className="rounded-card border border-gray-200 bg-white p-5 min-h-[380px] flex flex-col">
          {!active ? (
            <p className="text-sm text-gray-500 m-auto">Pilih thread.</p>
          ) : (
            <>
              <div className="flex-1 flex flex-col gap-3 mb-4">
                {messages.map((m) => (
                  <div key={m.id} className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${m.is_admin ? 'bg-yellow-500 text-ink self-end' : 'bg-gray-100 text-ink self-start'}`}>
                    <p className="text-[11px] font-semibold mb-0.5">{m.is_admin ? 'Admin' : 'Pengguna'}</p>
                    <p>{m.body}</p>
                    <p className="text-[10px] text-gray-500 mt-1">{formatDateTime(m.created_at)}</p>
                  </div>
                ))}
              </div>
              <ChatComposer threadId={active.id} />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
