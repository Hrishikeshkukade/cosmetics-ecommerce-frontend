import { useQuery } from '@tanstack/react-query';
import { chatApi } from '@/api/endpoints';
import { useAuth } from '@/lib/auth';
import { BUSINESS } from '@/lib/config';
import { Card, CardHeader } from '@/components/ui/Display';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { ChatThread, LiveDot } from '@/features/support/ChatThread';
import { useLiveChat } from '@/features/support/useLiveChat';

export default function SupportPage() {
  const { user } = useAuth();
  const room = useQuery({ queryKey: ['chat', 'my-room'], queryFn: chatApi.myRoom, staleTime: Infinity });
  const chat = useLiveChat(room.data?.id);

  if (room.isLoading) return <PageSpinner />;
  if (room.error) return <ErrorState error={room.error} onRetry={() => room.refetch()} />;

  return (
    <Card className="flex h-[70vh] min-h-[480px] flex-col overflow-hidden">
      <CardHeader title="Chat with our team" description={`Usually answered during business hours (${BUSINESS.hours}).`} action={<LiveDot connected={chat.connected} />} />
      <div className="min-h-0 flex-1">
        <ChatThread
          chat={chat}
          mine={(m) => m.senderId === user?.id}
          emptyText="Ask about products, stock, bulk pricing or an order. Our team replies here."
        />
      </div>
    </Card>
  );
}
