import { useState } from 'react';
import { Link, NavLink, Outlet, ScrollRestoration, useNavigate } from 'react-router';
import { useQuery } from '@tanstack/react-query';
import { BadgePercent, BarChart3, Boxes, ExternalLink, FolderTree, LayoutDashboard, LogOut, Menu as MenuIcon, MessageCircle, Package, ScrollText, ShieldCheck, ShoppingBag, Store, Tags, Undo2, Upload, Landmark, Mail, Sparkles } from 'lucide-react';
import { chatApi, inventoryApi } from '@/api/endpoints';
import { useBusinessStats } from './businessStats';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';
import { NotificationBell } from '@/components/layout/NotificationBell';
import { Logo } from '@/components/layout/Logo';
import { Drawer } from '@/components/ui/Overlay';

type Item = { to: string; label: string; icon: typeof Package; end?: boolean; badge?: number };

function useNav(): { title: string; items: Item[] }[] {
  const stats = useBusinessStats(60_000);
  const rooms = useQuery({ queryKey: ['admin', 'chat-rooms'], queryFn: chatApi.rooms, refetchInterval: 15_000 });
  const unread = rooms.data?.reduce((n, r) => n + (r.unreadCount ?? 0), 0) ?? 0;
  const summary = useQuery({ queryKey: ['inventory', 'summary'], queryFn: inventoryApi.summary, refetchInterval: 5 * 60_000 });
  const stockAlerts = summary.data ? summary.data.outOfStock + summary.data.batchesExpiringIn30Days : 0;
  return [
    { title: 'Overview', items: [
      { to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true },
      { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
    ] },
    { title: 'Sales', items: [
      { to: '/admin/orders', label: 'Orders', icon: ShoppingBag },
      { to: '/admin/returns', label: 'Returns', icon: Undo2 },
      { to: '/admin/credit', label: 'Credit accounts', icon: Landmark },
      { to: '/admin/businesses', label: 'Businesses', icon: Store, badge: stats.data?.PENDING },
      { to: '/admin/support', label: 'Support chat', icon: MessageCircle, badge: unread },
    ] },
    { title: 'Catalogue', items: [
      { to: '/admin/products', label: 'Products', icon: Package },
      { to: '/admin/inventory', label: 'Inventory', icon: Boxes, badge: stockAlerts },
      { to: '/admin/categories', label: 'Categories', icon: FolderTree },
      { to: '/admin/brands', label: 'Brands', icon: Tags },
      { to: '/admin/pricing', label: 'Pricing & discounts', icon: BadgePercent },
      { to: '/admin/imports', label: 'Import products', icon: Upload },
    ] },
    { title: 'Settings', items: [
      { to: '/admin/team', label: 'Admin team', icon: ShieldCheck },
      { to: '/admin/audit', label: 'Audit log', icon: ScrollText },
      { to: '/admin/email-log', label: 'Email log', icon: Mail },
      { to: '/admin/assistant', label: 'Assistant', icon: Sparkles },
    ] },
  ];
}

function Sidebar({ onNavigate }: { onNavigate?: () => void }) {
  const groups = useNav();
  return (
    <nav aria-label="Admin" className="flex flex-col gap-6 p-4">
      {groups.map((g) => (
        <div key={g.title}>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-brand-300/70">{g.title}</p>
          <div className="space-y-0.5">
            {g.items.map(({ to, label, icon: Icon, end, badge }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                onClick={onNavigate}
                className={({ isActive }) =>
                  cn('flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive ? 'bg-white/12 text-white' : 'text-brand-100/80 hover:bg-white/6 hover:text-white')
                }
              >
                <Icon className="size-4" />
                <span className="flex-1">{label}</span>
                {!!badge && <span className="rounded-full bg-accent-500 px-2 py-0.5 text-[11px] font-bold text-white">{badge}</span>}
              </NavLink>
            ))}
          </div>
        </div>
      ))}
    </nav>
  );
}

export default function AdminLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);

  return (
    <div className="min-h-screen bg-stone-100/70 lg:pl-64">
      <aside className="fixed inset-y-0 left-0 hidden w-64 flex-col bg-brand-950 lg:flex">
        <div className="flex h-16 items-center border-b border-white/10 px-5">
          <Logo to="/admin" light />
        </div>
        <div className="flex-1 overflow-y-auto">
          <Sidebar />
        </div>
      </aside>

      <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-stone-200 bg-white/95 px-4 backdrop-blur sm:px-6">
        <button type="button" className="-ml-2 rounded-lg p-2 hover:bg-stone-100 lg:hidden" onClick={() => setOpen(true)} aria-label="Open admin menu">
          <MenuIcon className="size-5" />
        </button>
        <span className="text-sm font-semibold text-stone-500 lg:hidden">Admin</span>
        <div className="ml-auto flex items-center gap-2">
          <Link to="/" className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-600 hover:bg-stone-100 sm:flex">
            <ExternalLink className="size-4" /> View store
          </Link>
          <NotificationBell />
          <span className="hidden text-sm text-stone-500 md:block">{user?.username}</span>
          <button
            type="button"
            onClick={() => {
              logout();
              navigate('/login');
            }}
            className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-stone-600 hover:bg-red-50 hover:text-red-700"
          >
            <LogOut className="size-4" /> Sign out
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>

      <Drawer open={open} onClose={() => setOpen(false)} title="Admin menu" side="left">
        <div className="min-h-full bg-brand-950">
          <Sidebar onNavigate={() => setOpen(false)} />
        </div>
      </Drawer>
      <ScrollRestoration />
    </div>
  );
}
