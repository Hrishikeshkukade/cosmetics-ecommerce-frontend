import { useId, useState, type FormEvent, type KeyboardEvent } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate, useSearchParams, ScrollRestoration } from 'react-router';
import { Heart, LayoutDashboard, LogOut, Mail, MapPin, Menu as MenuIcon, MessageCircle, Package, Phone, Search, ShoppingCart, Sparkles, User, UserRound } from 'lucide-react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { authApi, catalogApi } from '@/api/endpoints';
import { useDebounced } from '@/lib/useDebounced';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { useCart } from '@/features/cart/CartProvider';
import { useCategories, useProfile } from '@/api/queries';
import { VERIFICATION_LABEL } from '@/lib/format';
import { BUSINESS } from '@/lib/config';
import { cn } from '@/lib/cn';
import { ButtonLink } from '@/components/ui/Button';
import { Drawer } from '@/components/ui/Overlay';
import { Logo } from './Logo';
import { Menu, menuItemClass } from './Menu';
import { NotificationBell } from './NotificationBell';

/** Signed-in businesses that cannot order yet see why, on every store page. */
function ApprovalNotice() {
  const { data: profile } = useProfile();
  const { pathname } = useLocation();
  const business = profile?.business;
  if (profile?.role !== 'CUSTOMER' || !business || business.canPurchase || pathname.startsWith('/account/business')) return null;
  const message =
    business.verificationStatus === 'INFO_REQUESTED' ? 'Our team needs more details before approving your business.'
    : business.verificationStatus === 'REJECTED' ? 'Your business application was not approved.'
    : business.verificationStatus === 'SUSPENDED' ? 'Ordering is paused for your business.'
    : 'Your business is being verified. You can browse and fill your cart; ordering opens once approved.';
  return (
    <div className="border-t border-amber-200 bg-amber-50 text-amber-900">
      <p className="container-page py-2 text-sm">
        <span className="font-semibold">{VERIFICATION_LABEL[business.verificationStatus]}:</span> {message}{' '}
        <Link to="/account/business" className="font-semibold underline">View application</Link>
      </p>
    </div>
  );
}

/** Customers who have not confirmed their email see a reminder with a "send again" button. */
function EmailNotice() {
  const { data: profile } = useProfile();
  const toast = useToast();
  const resend = useMutation({
    mutationFn: authApi.resendVerification,
    onSuccess: () => toast.success('Email sent', 'Check your inbox for the confirmation link.'),
    onError: (e) => toast.error('Could not send the email', errorMessage(e)),
  });
  if (profile?.role !== 'CUSTOMER' || profile.emailVerified !== false) return null;
  return (
    <div className="border-t border-sky-200 bg-sky-50 text-sky-900">
      <p className="container-page py-2 text-sm">
        <span className="font-semibold">Confirm your email:</span> we sent a link to {profile.email}. Your business cannot be approved until it is confirmed.{' '}
        <button type="button" onClick={() => resend.mutate()} disabled={resend.isPending} className="font-semibold underline disabled:opacity-60">Send it again</button>
      </p>
    </div>
  );
}

function SearchBox({ className, onDone }: { className?: string; onDone?: () => void }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const current = location.pathname === '/products' ? params.get('q') ?? '' : '';
  const [value, setValue] = useState(current);
  const [synced, setSynced] = useState(current);
  if (synced !== current) {
    // keep the box in step when the URL changes (back/forward, filter reset)
    setSynced(current);
    setValue(current);
  }

  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const term = useDebounced(value.trim(), 250);
  const suggestions = useQuery({
    queryKey: ['search-suggest', term],
    queryFn: () => catalogApi.search({ keyword: term, size: 5 }),
    enabled: term.length >= 2,
    staleTime: 60_000,
  });
  const items = term.length >= 2 ? suggestions.data?.content ?? [] : [];
  const showList = open && items.length > 0;
  const listId = useId();

  const go = (path: string) => {
    setOpen(false);
    setActive(-1);
    navigate(path);
    onDone?.();
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (showList && active >= 0 && items[active]) return go(`/products/${items[active].id}`);
    const q = value.trim();
    go(q ? `/products?q=${encodeURIComponent(q)}` : '/products');
  };
  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') { setOpen(false); setActive(-1); }
    else if (e.key === 'ArrowDown' && items.length) { e.preventDefault(); setOpen(true); setActive((i) => (i + 1) % items.length); }
    else if (e.key === 'ArrowUp' && items.length) { e.preventDefault(); setActive((i) => (i <= 0 ? items.length - 1 : i - 1)); }
  };

  return (
    <form role="search" onSubmit={submit} className={cn('relative', className)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-stone-500" aria-hidden />
      <input
        type="search"
        role="combobox"
        aria-expanded={showList}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={showList && active >= 0 ? `${listId}-${active}` : undefined}
        autoComplete="off"
        value={value}
        onChange={(e) => { setValue(e.target.value); setOpen(true); setActive(-1); }}
        onFocus={() => setOpen(true)}
        onKeyDown={onKeyDown}
        placeholder="Search products, brands…"
        aria-label="Search products"
        className="h-10 w-full rounded-full border border-stone-300 bg-stone-50 pl-9 pr-4 text-sm placeholder:text-stone-500 focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-600/20"
      />
      <ul id={listId} role="listbox" aria-label="Product suggestions" hidden={!showList} className="absolute left-0 right-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-stone-200 bg-white py-1 shadow-lg">
        {items.map((p, i) => (
          <li key={p.id} id={`${listId}-${i}`} role="option" aria-selected={i === active}>
            <Link to={`/products/${p.id}`} tabIndex={-1} onClick={() => go(`/products/${p.id}`)} onMouseDown={(e) => e.preventDefault()}
              className={cn('flex items-center justify-between gap-3 px-3 py-2 text-sm', i === active ? 'bg-brand-50' : 'hover:bg-stone-50')}>
              <span className="min-w-0 truncate">{p.name}</span>
              <span className="shrink-0 text-xs text-stone-500">{p.brand?.name ?? ''}</span>
            </Link>
          </li>
        ))}
      </ul>
    </form>
  );
}

function AccountMenu() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();
  if (!user) {
    return (
      <div className="hidden items-center gap-2 sm:flex">
        <ButtonLink to="/login" variant="ghost" size="sm">Sign in</ButtonLink>
        <ButtonLink to="/register" size="sm">Register business</ButtonLink>
      </div>
    );
  }
  return (
    <Menu
      label="Account menu"
      trigger={
        <span className="flex items-center gap-2 rounded-full py-1 pl-1 pr-3 hover:bg-stone-100">
          <span className="flex size-8 items-center justify-center rounded-full bg-brand-100 text-sm font-bold text-brand-800">{user.username[0]?.toUpperCase()}</span>
          <span className="hidden max-w-28 truncate text-sm font-medium md:block">{user.username}</span>
        </span>
      }
    >
      <p className="truncate px-3 pb-2 pt-1 text-xs text-stone-500">{user.email}</p>
      {isAdmin && (
        <Link to="/admin" role="menuitem" className={menuItemClass}><LayoutDashboard className="size-4" />Admin panel</Link>
      )}
      {!isAdmin && <Link to="/account/dashboard" role="menuitem" className={menuItemClass}><LayoutDashboard className="size-4" />My dashboard</Link>}
      <Link to="/account/orders" role="menuitem" className={menuItemClass}><Package className="size-4" />My orders</Link>
      {!isAdmin && <Link to="/account/assistant" role="menuitem" className={menuItemClass}><Sparkles className="size-4" />Assistant</Link>}
      <Link to="/account/saved" role="menuitem" className={menuItemClass}><Heart className="size-4" />Saved items</Link>
      <Link to="/account/support" role="menuitem" className={menuItemClass}><MessageCircle className="size-4" />Support chat</Link>
      <Link to="/account" role="menuitem" className={menuItemClass}><UserRound className="size-4" />Profile & settings</Link>
      <div className="my-1 border-t border-stone-100" />
      <button
        type="button"
        role="menuitem"
        className={cn(menuItemClass, 'text-red-600 hover:bg-red-50')}
        onClick={() => {
          logout();
          navigate('/');
        }}
      >
        <LogOut className="size-4" />Sign out
      </button>
    </Menu>
  );
}

function Header() {
  const { totals } = useCart();
  const { isAuthenticated, isAdmin, logout } = useAuth();
  const { data: categories } = useCategories();
  const [mobileOpen, setMobileOpen] = useState(false);
  const navLink = ({ isActive }: { isActive: boolean }) =>
    cn('rounded-lg px-3 py-2 text-sm font-medium transition-colors', isActive ? 'text-brand-800' : 'text-stone-600 hover:text-stone-900');

  return (
    <header className="sticky top-0 z-30 border-b border-stone-200 bg-white/95 backdrop-blur">
      <div className="bg-brand-900 text-brand-100">
        <div className="container-page flex h-9 items-center justify-between text-xs">
          <p className="truncate">Wholesale prices for verified parlours, salons & retailers</p>
          <div className="hidden items-center gap-4 sm:flex">
            {BUSINESS.phone && (
              <a href={`tel:${BUSINESS.phone}`} className="flex items-center gap-1.5 hover:text-white"><Phone className="size-3.5" />{BUSINESS.phone}</a>
            )}
            <a href={`mailto:${BUSINESS.email}`} className="flex items-center gap-1.5 hover:text-white"><Mail className="size-3.5" />{BUSINESS.email}</a>
          </div>
        </div>
      </div>

      <div className="container-page flex h-16 items-center gap-3 lg:gap-6">
        <button type="button" className="-ml-2 rounded-lg p-2 text-stone-700 hover:bg-stone-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
          <MenuIcon className="size-5" />
        </button>
        <Logo />
        <nav className="ml-2 hidden items-center lg:flex" aria-label="Main">
          <NavLink to="/products" className={navLink} end>Catalogue</NavLink>
          <NavLink to="/brands" className={navLink}>Brands</NavLink>
          <NavLink to="/contact" className={navLink}>Contact</NavLink>
        </nav>
        <SearchBox className="ml-auto hidden w-full max-w-sm md:block" />
        <div className="ml-auto flex items-center gap-1 md:ml-0">
          {isAuthenticated && (
            <Link to="/account/saved" className="hidden rounded-full p-2 text-stone-600 hover:bg-stone-100 hover:text-stone-900 sm:block" aria-label="Saved items">
              <Heart className="size-5" />
            </Link>
          )}
          {isAuthenticated && <NotificationBell />}
          <Link to="/cart" className="relative rounded-full p-2 text-stone-600 hover:bg-stone-100 hover:text-stone-900" aria-label={`Cart, ${totals.lines} products`}>
            <ShoppingCart className="size-5" />
            {totals.lines > 0 && (
              <span className="absolute -right-0.5 -top-0.5 flex min-w-5 items-center justify-center rounded-full bg-accent-700 px-1 text-[11px] font-bold leading-5 text-white">
                {totals.lines > 99 ? '99+' : totals.lines}
              </span>
            )}
          </Link>
          <AccountMenu />
        </div>
      </div>
      <div className="container-page pb-3 md:hidden">
        <SearchBox />
      </div>

      <Drawer open={mobileOpen} onClose={() => setMobileOpen(false)} title="Menu" side="left">
        <nav className="flex flex-col p-3" aria-label="Mobile" onClick={() => setMobileOpen(false)}>
          {[
            ['/products', 'Catalogue'],
            ['/brands', 'Brands'],
            ['/contact', 'Contact us'],
          ].map(([to, label]) => (
            <Link key={to} to={to!} className="rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-stone-100">{label}</Link>
          ))}
          {!!categories?.length && (
            <>
              <p className="px-3 pb-1 pt-4 text-xs font-semibold uppercase tracking-wide text-stone-500">Categories</p>
              {categories.map((c) => (
                <Link key={c.id} to={`/products?category=${c.id}`} className="rounded-lg px-3 py-2 text-sm text-stone-700 hover:bg-stone-100">{c.name}</Link>
              ))}
            </>
          )}
          <div className="mt-4 border-t border-stone-100 pt-4">
            {isAuthenticated ? (
              <>
                {isAdmin && <Link to="/admin" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-stone-100"><LayoutDashboard className="size-4" />Admin panel</Link>}
                <Link to="/account/orders" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-stone-100"><Package className="size-4" />My orders</Link>
                <Link to="/account" className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium hover:bg-stone-100"><User className="size-4" />My account</Link>
                <button type="button" onClick={() => logout()} className="flex w-full items-center gap-2 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 hover:bg-red-50"><LogOut className="size-4" />Sign out</button>
              </>
            ) : (
              <div className="flex flex-col gap-2 px-3">
                <ButtonLink to="/register">Register your business</ButtonLink>
                <ButtonLink to="/login" variant="outline">Sign in</ButtonLink>
              </div>
            )}
          </div>
        </nav>
      </Drawer>
      <EmailNotice />
      <ApprovalNotice />
    </header>
  );
}

function Footer() {
  const { data: categories } = useCategories();
  return (
    <footer className="mt-20 bg-brand-950 text-brand-100">
      <div className="container-page grid gap-10 py-14 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <Logo light />
          <p className="mt-4 text-sm leading-relaxed text-brand-200">
            Genuine cosmetics and professional salon supplies, delivered to parlours, salons and retailers at wholesale prices.
          </p>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Shop</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/products" className="hover:text-white">Full catalogue</Link></li>
            {(categories ?? []).slice(0, 5).map((c) => (
              <li key={c.id}><Link to={`/products?category=${c.id}`} className="hover:text-white">{c.name}</Link></li>
            ))}
            <li><Link to="/brands" className="hover:text-white">Brands</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">For businesses</h3>
          <ul className="mt-4 space-y-2.5 text-sm">
            <li><Link to="/register" className="hover:text-white">Register your business</Link></li>
            <li><Link to="/login" className="hover:text-white">Sign in</Link></li>
            <li><Link to="/account/orders" className="hover:text-white">Track orders</Link></li>
            <li><Link to="/contact" className="hover:text-white">Contact & support</Link></li>
          </ul>
        </div>
        <div>
          <h3 className="text-sm font-semibold text-white">Get in touch</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {BUSINESS.address && <li className="flex gap-2"><MapPin className="mt-0.5 size-4 shrink-0" />{BUSINESS.address}</li>}
            {BUSINESS.phone && <li className="flex gap-2"><Phone className="mt-0.5 size-4 shrink-0" /><a href={`tel:${BUSINESS.phone}`} className="hover:text-white">{BUSINESS.phone}</a></li>}
            <li className="flex gap-2"><Mail className="mt-0.5 size-4 shrink-0" /><a href={`mailto:${BUSINESS.email}`} className="break-all hover:text-white">{BUSINESS.email}</a></li>
            <li className="text-brand-300">{BUSINESS.hours}</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-brand-300 sm:flex-row sm:items-center sm:justify-between">
          <p>© {new Date().getFullYear()} {BUSINESS.name}. All rights reserved.</p>
          {BUSINESS.gstin && <p>GSTIN: {BUSINESS.gstin}</p>}
        </div>
      </div>
    </footer>
  );
}

export function StoreLayout() {
  return (
    <div className="flex min-h-screen flex-col">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2">
        Skip to content
      </a>
      <Header />
      <main id="main" className="flex-1">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
