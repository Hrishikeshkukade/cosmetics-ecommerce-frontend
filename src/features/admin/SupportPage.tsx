import { useCallback, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, MessageCircle } from 'lucide-react';
import { chatApi } from '@/api/endpoints';
import type { ChatMessage, ChatRoom } from '@/api/types';
import { cn } from '@/lib/cn';
import { formatDateTime } from '@/lib/format';
import { Card, PageHeader } from '@/components/ui/Display';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { ChatThread, LiveDot } from '@/features/support/ChatThread';
import { useLiveChat } from '@/features/support/useLiveChat';

function Conversation({ room, onBack }: { room: ChatRoom; onBack: () => void }) {
  const queryClient = useQueryClient();
  // a customer message arriving while the room is open counts as read
  const onIncoming = useCallback(
    (m: ChatMessage) => {
      if (m.senderType === 'USER') void chatApi.markRead(room.id).then(() => queryClient.invalidateQueries({ queryKey: ['admin', 'chat-rooms'] }));
    },
    [room.id, queryClient],
  );
  const chat = useLiveChat(room.id, { onIncoming });
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center gap-3 border-b border-stone-200 px-4 py-3">
        <button type="button" onClick={onBack} className="-ml-1 rounded-lg p-1.5 hover:bg-stone-100 lg:hidden" aria-label="Back to conversations"><ArrowLeft className="size-5" /></button>
        <div className="flex size-9 items-center justify-center rounded-full bg-brand-100 font-bold text-brand-800">{room.userName?.[0]?.toUpperCase() ?? '?'}</div>
        <div className="min-w-0 flex-1">
          <p className="truncate font-semibold">{room.userName}</p>
          <p className="text-xs text-stone-500">Customer #{room.userId}</p>
        </div>
        <LiveDot connected={chat.connected} />
      </div>
      <div className="min-h-0 flex-1">
        <ChatThread chat={chat} mine={(m) => m.senderType === 'ADMIN'} emptyText="No messages in this conversation yet." placeholder="Reply to the customer…" />
      </div>
    </div>
  );
}

export default function AdminSupportPage() {
  const queryClient = useQueryClient();
  const [selected, setSelected] = useState<ChatRoom | null>(null);
  const rooms = useQuery({ queryKey: ['admin', 'chat-rooms'], queryFn: chatApi.rooms, refetchInterval: 15_000 });

  const open = (room: ChatRoom) => {
    setSelected(room);
    if (room.unreadCount > 0) {
      void chatApi.markRead(room.id).then(() => {
        queryClient.invalidateQueries({ queryKey: ['admin', 'chat-rooms'] });
      });
    }
  };

  const sorted = [...(rooms.data ?? [])].sort((a, b) => (b.lastMessageAt ?? b.createdAt).localeCompare(a.lastMessageAt ?? a.createdAt));

  return (
    <>
      <PageHeader title="Support chat" description="Answer questions from your customers in real time." />
      <Card className="grid h-[calc(100vh-14rem)] min-h-[480px] overflow-hidden lg:grid-cols-[300px_1fr]">
        <div className={cn('flex min-h-0 flex-col border-r border-stone-200', selected && 'hidden lg:flex')}>
          <p className="border-b border-stone-200 px-4 py-3 text-sm font-semibold">Conversations ({sorted.length})</p>
          <div className="flex-1 overflow-y-auto">
            {rooms.error ? (
              <div className="p-4"><ErrorState error={rooms.error} onRetry={() => rooms.refetch()} /></div>
            ) : rooms.isLoading ? (
              <div className="space-y-2 p-4">{Array.from({ length: 4 }, (_, i) => <Skeleton key={i} className="h-14" />)}</div>
            ) : !sorted.length ? (
              <p className="p-6 text-center text-sm text-stone-500">No conversations yet. Customers start them from their account.</p>
            ) : (
              sorted.map((room) => (
                <button
                  key={room.id}
                  type="button"
                  onClick={() => open(room)}
                  className={cn('flex w-full items-center gap-3 border-b border-stone-100 px-4 py-3 text-left hover:bg-stone-50', selected?.id === room.id && 'bg-brand-50 hover:bg-brand-50')}
                >
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-stone-100 font-bold text-stone-600">{room.userName?.[0]?.toUpperCase() ?? '?'}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold">{room.userName}</span>
                    <span className="block text-xs text-stone-500">{formatDateTime(room.lastMessageAt ?? room.createdAt)}</span>
                  </span>
                  {room.unreadCount > 0 && selected?.id !== room.id && <span className="rounded-full bg-accent-500 px-2 py-0.5 text-xs font-bold text-white">{room.unreadCount}</span>}
                </button>
              ))
            )}
          </div>
        </div>
        <div className={cn('min-h-0', !selected && 'hidden lg:block')}>
          {selected ? (
            <Conversation key={selected.id} room={selected} onBack={() => setSelected(null)} />
          ) : (
            <div className="flex h-full items-center justify-center p-6">
              <EmptyState icon={<MessageCircle className="size-6" />} title="Choose a conversation" description="Select a customer on the left to read and reply." />
            </div>
          )}
        </div>
      </Card>
    </>
  );
}

