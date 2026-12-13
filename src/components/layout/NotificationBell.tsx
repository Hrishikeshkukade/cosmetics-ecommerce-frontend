import { useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell } from 'lucide-react';
import { notificationApi } from '@/api/endpoints';
import type { AppNotification } from '@/api/types';
import { formatDateTime } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Menu } from './Menu';

const KEY = ['notifications'] as const;

/** Bell with an unread count (checked every 30 s while the tab is open) and the latest messages. */
export function NotificationBell({ tone = 'dark' }: { tone?: 'dark' | 'light' }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const unread = useQuery({ queryKey: [...KEY, 'unread'], queryFn: notificationApi.unread, refetchInterval: 30_000 });
  const list = useQuery({ queryKey: [...KEY, 'list'], queryFn: () => notificationApi.list(0, 10), refetchInterval: 30_000 });
  const refresh = () => queryClient.invalidateQueries({ queryKey: KEY });
  const readOne = useMutation({ mutationFn: notificationApi.read, onSuccess: refresh });
  const readAll = useMutation({ mutationFn: notificationApi.readAll, onSuccess: refresh });
  const count = unread.data?.unread ?? 0;

  const open = (n: AppNotification) => {
    if (!n.read) readOne.mutate(n.id);
    if (n.link) navigate(n.link);
  };

  return (
    <Menu
      label={`Notifications, ${count} unread`}
      className="w-80 max-w-[90vw] p-0"
      trigger={
        <span className={cn('relative rounded-full p-2 hover:bg-stone-100', tone === 'dark' ? 'text-stone-600 hover:text-stone-900' : 'text-stone-600')}>
          <Bell className="size-5" />
          {count > 0 && (
            <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-accent-700 px-1 text-[11px] font-bold leading-5 text-white">
              {count > 99 ? '99+' : count}
            </span>
          )}
        </span>
      }
    >
      <div className="flex items-center justify-between border-b border-stone-100 px-4 py-2.5">
        <p className="text-sm font-semibold">Notifications</p>
        {count > 0 && (
          <button type="button" className="text-xs font-semibold text-brand-700 hover:underline" onClick={(e) => { e.stopPropagation(); readAll.mutate(); }}>
            Mark all as read
          </button>
        )}
      </div>
      <ul className="max-h-96 overflow-y-auto">
        {list.data?.notifications.content.map((n) => (
          <li key={n.id}>
            <button type="button" role="menuitem" onClick={() => open(n)} className={cn('block w-full px-4 py-3 text-left hover:bg-stone-50', !n.read && 'bg-brand-50/60')}>
              <span className="flex items-start gap-2">
                {!n.read && <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-600" aria-label="Unread" />}
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-stone-900">{n.title}</span>
                  <span className="block text-sm text-stone-600">{n.message}</span>
                  <span className="mt-0.5 block text-xs text-stone-500">{formatDateTime(n.createdAt)}</span>
                </span>
              </span>
            </button>
          </li>
        ))}
        {!list.data?.notifications.content.length && <li className="px-4 py-8 text-center text-sm text-stone-500">Nothing yet. Updates about your orders will show here.</li>}
      </ul>
    </Menu>
  );
}
