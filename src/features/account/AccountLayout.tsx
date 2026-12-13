import { NavLink, Outlet } from 'react-router';
import { Heart, LayoutDashboard, Landmark, MessageCircle, Package, Sparkles, Store, Undo2, UserRound } from 'lucide-react';
import { useAuth } from '@/lib/auth';
import { cn } from '@/lib/cn';

const LINKS = [
  { to: '/account/dashboard', label: 'Dashboard', icon: LayoutDashboard, customerOnly: true },
  { to: '/account/business', label: 'My business', icon: Store, customerOnly: true },
  { to: '/account/orders', label: 'Orders', icon: Package },
  { to: '/account/returns', label: 'Returns', icon: Undo2, customerOnly: true },
  { to: '/account/credit', label: 'Credit account', icon: Landmark, customerOnly: true },
  { to: '/account/assistant', label: 'Assistant', icon: Sparkles, customerOnly: true },
  { to: '/account/saved', label: 'Saved items', icon: Heart },
  { to: '/account/support', label: 'Support chat', icon: MessageCircle },
  { to: '/account', label: 'Profile & security', icon: UserRound, end: true },
];

export default function AccountLayout() {
  const { user, isAdmin } = useAuth();
  return (
    <div className="container-page py-8">
      <div className="mb-6">
        <p className="text-sm text-stone-500">My account</p>
        <h1 className="text-2xl font-bold sm:text-3xl">Hello, {user?.username}</h1>
      </div>
      <div className="grid gap-8 lg:grid-cols-[220px_1fr]">
        <nav aria-label="Account" className="flex gap-1 overflow-x-auto lg:flex-col">
          {LINKS.filter((l) => !(l.customerOnly && isAdmin)).map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                cn('flex shrink-0 items-center gap-2.5 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors', isActive ? 'bg-brand-800 text-white' : 'text-stone-700 hover:bg-stone-100')
              }
            >
              <Icon className="size-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="min-w-0">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
