import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getSession } from '@/lib/auth';
import { createAdminClient } from '@/lib/supabase/server';
import { ChatComposer, StartChat } from '@/components/chat/ChatComposer';
import { formatDateTime } from '@/lib/format';
import type { ChatMessage, ChatThread } from '@/lib/types';

export const revalidate = 0;

export default async function ChatPage({
  searchParams,
}: {
  searchParams: { thread?: string; item?: string; order?: string };
}) {
  const session = await getSession();
  if (!session) redirect('/masuk?next=/chat');
  const admin = createAdminClient();

  const { data: threadsRaw } = await admin
    .from('chat_threads').select('*').eq('user_id', session.userId).order('created_at', { ascending: false });
  const threads = (threadsRaw ?? []) as ChatThread[];

  let active = threads.find((t) => t.id === searchParams.thread) ?? null;
  let itemContext: { id: string; merek: string; model: string } | null = null;
  if (!active && (searchParams.item || searchParams.order)) {
    const kind = searchParams.order ? 'cs' : 'admin';
    const { data: existing } = await admin
      .from('chat_threads').select('*').eq('user_id', session.userId).eq('kind', kind)
      .eq(searchParams.item ? 'item_id' : 'user_id', searchParams.item ?? session.userId)
      .maybeSingle();
    active = (existing as ChatThread) ?? null;
  }
  if (searchParams.item) {
    const { data: it } = await admin.from('items').select('id,merek,model').eq('id', searchParams.item).maybeSingle();
    itemContext = it ?? null;
  }

  const { data: messagesRaw } = active
    ? await admin.from('chat_messages').select('*').eq('thread_id', active.id).order('created_at', { ascending: true })
    : { data: [] as ChatMessage[] };
  const messages = (messagesRaw ?? []) as ChatMessage[];

  if ((searchParams.item || searchParams.order) && !active) {
    return (
      <div className="max-w-[900px] mx-auto px-5 lg:px-0 py-10 text-center">
        <h1 className="text-h2 font-bold text-ink mb-2">Chat dengan {searchParams.order ? 'CS Hingo' : 'admin Hingo'}</h1>
        <p className="text-sm text-gray-500 mb-4">
          {itemContext ? `Topik: ${itemContext.merek} ${itemContext.model}.` : 'Topik: pesananmu.'} Komunikasi berjalan lewat Hingo agar tercatat.
        </p>
        <StartChat
          itemId={searchParams.item}
          orderId={searchParams.order}
          kind={searchParams.order ? 'cs' : 'admin'}
          label="Mulai chat"
        />
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-5 lg:px-20 py-6">
      <p className="text-xs text-gray-500 mb-2">BANTUAN / CHAT</p>
      <h1 className="text-h2 font-bold text-ink mb-5">Chat admin &amp; CS</h1>

      <div className="grid lg:grid-cols-[300px_1fr] gap-6 items-start">
        <div className="rounded-card border border-gray-200 p-4">
          <div className="flex flex-col gap-2 mb-3">
            <StartChat kind="cs" label="+ Chat CS Hingo" />
          </div>
          {threads.length === 0 ? (
            <p className="text-sm text-gray-500">Belum ada thread.</p>
          ) : (
            <ul className="flex flex-col">
              {threads.map((t) => (
                <li key={t.id}>
                  <Link
                    href={`/chat?thread=${t.id}`}
                    className={`block rounded-xl px-3 py-2 text-sm ${active?.id === t.id ? 'bg-yellow-100 text-ink font-semibold' : 'text-gray-700 hover:bg-gray-100'}`}
                  >
                    {t.kind === 'admin' ? 'Admin Hingo' : 'CS Hingo'} · {formatDateTime(t.created_at)}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="rounded-card border border-gray-200 p-5 min-h-[420px] flex flex-col">
          {!active ? (
            <p className="text-sm text-gray-500 m-auto">Pilih thread atau mulai chat baru.</p>
          ) : (
            <>
              <div className="flex-1 flex flex-col gap-3 mb-4">
                {messages.length === 0 && <p className="text-sm text-gray-500">Belum ada pesan. Sapa admin Hingo dulu.</p>}
                {messages.map((m) => (
                  <div key={m.id} className={`max-w-[75%] rounded-2xl px-4 py-2 text-sm ${m.is_admin ? 'bg-gray-100 text-ink self-start' : 'bg-yellow-500 text-ink self-end'}`}>
                    <p className="text-[11px] font-semibold mb-0.5">{m.is_admin ? 'Admin Hingo' : 'Kamu'}</p>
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
