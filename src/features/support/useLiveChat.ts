import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Client } from '@stomp/stompjs';
import SockJS from 'sockjs-client/dist/sockjs.min.js';
import { chatApi } from '@/api/endpoints';
import type { ChatMessage } from '@/api/types';
import { WS_URL } from '@/lib/config';
import { useAuth } from '@/lib/auth';

/** One authenticated STOMP connection; reconnects automatically. */
function useStomp() {
  const { session } = useAuth();
  const token = session?.token;
  const [state, setState] = useState<{ client: Client | null; connected: boolean }>({ client: null, connected: false });

  useEffect(() => {
    if (!token) return;
    const client = new Client({
      webSocketFactory: () => new SockJS(WS_URL),
      connectHeaders: { Authorization: `Bearer ${token}` },
      reconnectDelay: 5000,
      heartbeatIncoming: 10000,
      heartbeatOutgoing: 10000,
      onConnect: () => setState({ client, connected: true }),
      onWebSocketClose: () => setState({ client, connected: false }),
    });
    client.activate();
    return () => {
      void client.deactivate();
    };
  }, [token]);

  return state;
}

const messagesKey = (roomId: number) => ['chat', roomId, 'messages'] as const;

const appendUnique = (list: ChatMessage[] | undefined, message: ChatMessage) =>
  list?.some((m) => m.id === message.id) ? list : [...(list ?? []), message];

/** Messages of one chat room: history over REST, new messages pushed over the socket, sending over REST. */
export function useLiveChat(roomId: number | null | undefined, options: { onIncoming?: (m: ChatMessage) => void } = {}) {
  const { client, connected } = useStomp();
  const queryClient = useQueryClient();
  const { onIncoming } = options;

  const messages = useQuery({
    queryKey: messagesKey(roomId ?? 0),
    queryFn: () => chatApi.messages(roomId!),
    enabled: !!roomId,
  });

  useEffect(() => {
    if (!roomId || !client || !connected) return;
    const sub = client.subscribe(`/topic/messages/${roomId}`, (frame) => {
      const message = JSON.parse(frame.body) as ChatMessage;
      queryClient.setQueryData<ChatMessage[]>(messagesKey(roomId), (list) => appendUnique(list, message));
      onIncoming?.(message);
    });
    return () => sub.unsubscribe();
  }, [roomId, client, connected, queryClient, onIncoming]);

  const send = useMutation({
    mutationFn: (text: string) => chatApi.send(roomId!, text),
    onSuccess: (message) => queryClient.setQueryData<ChatMessage[]>(messagesKey(message.chatRoomId), (list) => appendUnique(list, message)),
  });

  return { messages, send, connected };
}
