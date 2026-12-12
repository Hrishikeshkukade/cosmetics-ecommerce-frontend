import { useEffect, useRef, useState, type FormEvent } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import type { ChatMessage } from '@/api/types';
import { cn } from '@/lib/cn';
import { errorMessage } from '@/lib/http';
import { formatDate, formatTime } from '@/lib/format';
import { Spinner } from '@/components/ui/Feedback';
import type { useLiveChat } from './useLiveChat';

/** Conversation view. `mine` decides which side a message is drawn on. */
export function ChatThread({ chat, mine, emptyText, placeholder = 'Type a message…' }: { chat: ReturnType<typeof useLiveChat>; mine: (m: ChatMessage) => boolean; emptyText: string; placeholder?: string }) {
  const [text, setText] = useState('');
  const endRef = useRef<HTMLDivElement>(null);
  const list = chat.messages.data ?? [];

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [list.length]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value || chat.send.isPending) return;
    chat.send.mutate(value, { onSuccess: () => setText('') });
  };

  let lastDay = '';
  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex-1 space-y-3 overflow-y-auto bg-stone-50/60 p-4" aria-live="polite">
        {chat.messages.isLoading ? (
          <div className="flex h-full items-center justify-center"><Spinner /></div>
        ) : list.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center text-center text-stone-500">
            <MessageCircle className="mb-3 size-10 text-stone-300" />
            <p className="max-w-xs text-sm">{emptyText}</p>
          </div>
        ) : (
          list.map((m) => {
            const day = formatDate(m.timestamp);
            const showDay = day !== lastDay;
            lastDay = day;
            const own = mine(m);
            return (
              <div key={m.id}>
                {showDay && <p className="my-3 text-center text-xs font-medium text-stone-400">{day}</p>}
                <div className={cn('flex', own ? 'justify-end' : 'justify-start')}>
                  <div className={cn('max-w-[80%] rounded-2xl px-4 py-2.5 shadow-sm', own ? 'rounded-br-md bg-brand-800 text-white' : 'rounded-bl-md border border-stone-200 bg-white text-stone-800')}>
                    {!own && <p className="mb-0.5 text-xs font-semibold text-brand-700">{m.senderType === 'ADMIN' ? 'Shree Samarth team' : m.senderName}</p>}
                    <p className="whitespace-pre-wrap break-words text-sm">{m.message}</p>
                    <p className={cn('mt-1 text-right text-[11px]', own ? 'text-brand-200' : 'text-stone-400')}>{formatTime(m.timestamp)}</p>
                  </div>
                </div>
              </div>
            );
          })
        )}
        <div ref={endRef} />
      </div>
      <form onSubmit={submit} className="border-t border-stone-200 bg-white p-3">
        {chat.send.isError && <p className="mb-2 text-sm text-red-600">{errorMessage(chat.send.error, 'Message not sent.')}</p>}
        <div className="flex items-end gap-2">
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) submit(e);
            }}
            rows={1}
            maxLength={2000}
            placeholder={placeholder}
            aria-label="Message"
            className="max-h-32 min-h-10 flex-1 resize-none rounded-xl border border-stone-300 px-3 py-2 text-sm focus:border-brand-600 focus:outline-none focus:ring-2 focus:ring-brand-600/20"
          />
          <button type="submit" disabled={!text.trim() || chat.send.isPending} className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-brand-800 text-white hover:bg-brand-900 disabled:opacity-40" aria-label="Send message">
            <Send className="size-4" />
          </button>
        </div>
      </form>
    </div>
  );
}

export function LiveDot({ connected }: { connected: boolean }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500">
      <span className={cn('size-2 rounded-full', connected ? 'bg-emerald-500' : 'bg-amber-400')} />
      {connected ? 'Live' : 'Connecting…'}
    </span>
  );
}
