import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link, Navigate, useNavigate } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Banknote, CreditCard, Landmark, Lock, ShieldAlert } from 'lucide-react';
import { orderApi } from '@/api/endpoints';
import { useProfile } from '@/api/queries';
import type { CreateOrderInput, PaymentMethod, User } from '@/api/types';
import { ApiError } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { INDIAN_STATES, isEmail, isIndianPhone, isPincode, useFormErrors } from '@/lib/forms';
import { Button, ButtonLink } from '@/components/ui/Button';
import { Card } from '@/components/ui/Display';
import { Field, FormAlert, Input, Select, Textarea } from '@/components/ui/Form';
import { ProductImage } from '@/components/ui/Controls';
import { EmptyState, PageSpinner } from '@/components/ui/Feedback';
import { useCart } from '@/features/cart/CartProvider';
import { freeUnits } from '@/features/cart/cartReducer';
import { OrderSummary } from '@/features/cart/CartPage';
import { useFreshCart } from '@/features/cart/useFreshCart';
import { useCartPricing } from '@/features/cart/useCartPricing';
import { formatPrice, VERIFICATION_LABEL } from '@/lib/format';

interface ShippingForm {
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingZipCode: string;
  notes: string;
}

const fromProfile = (u?: User): ShippingForm => ({
  customerName: u ? [u.firstName, u.lastName].filter(Boolean).join(' ') : '',
  customerPhone: u?.phoneNumber ?? '',
  customerEmail: u?.email ?? '',
  // Deliveries usually go to the registered shop; the buyer can change it per order.
  shippingAddress: u?.business?.address ?? '',
  shippingCity: u?.business?.city ?? '',
  shippingState: u?.business?.state && INDIAN_STATES.includes(u.business.state) ? u.business.state : 'Maharashtra',
  shippingZipCode: u?.business?.pincode ?? '',
  notes: '',
});

function validate(f: ShippingForm) {
  const e: Partial<Record<keyof ShippingForm, string>> = {};
  if (!f.customerName.trim()) e.customerName = 'Enter the contact name';
  if (!isIndianPhone(f.customerPhone)) e.customerPhone = 'Enter a valid 10-digit mobile number';
  if (f.customerEmail && !isEmail(f.customerEmail)) e.customerEmail = 'Enter a valid email address';
  if (f.shippingAddress.trim().length < 8) e.shippingAddress = 'Enter the full delivery address';
  if (!f.shippingCity.trim()) e.shippingCity = 'Enter the city';
  if (!f.shippingState) e.shippingState = 'Choose the state';
  if (!isPincode(f.shippingZipCode)) e.shippingZipCode = 'Enter a valid 6-digit PIN code';
  return e;
}

function PayOption({ value, current, onSelect, icon, title, text, disabled }: { value: PaymentMethod; current: PaymentMethod; onSelect: (m: PaymentMethod) => void; icon: ReactNode; title: string; text: string; disabled?: boolean }) {
  const on = current === value;
  return (
    <label className={`flex items-start gap-3 rounded-xl border-2 p-4 ${disabled ? 'cursor-not-allowed opacity-60 border-stone-200' : on ? 'cursor-pointer border-brand-600 bg-brand-50/50' : 'cursor-pointer border-stone-200'}`}>
      <input type="radio" name="payment" className="mt-1 accent-brand-700" checked={on} disabled={disabled} onChange={() => onSelect(value)} />
      <span>
        <span className="flex items-center gap-2 font-semibold text-stone-900">{icon}{title}</span>
        <span className="mt-0.5 block text-sm text-stone-600">{text}</span>
      </span>
    </label>
  );
}

function CheckoutForm({ profile, onPlaced }: { profile?: User; onPlaced: () => void }) {
  const cart = useCart();
  const toast = useToast();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const idempotencyKey = useRef(crypto.randomUUID()); // one key per checkout visit: a double click can never place two orders
  const options = useQuery({ queryKey: ['orders', 'payment-options'], queryFn: orderApi.paymentOptions });
  const [method, setMethod] = useState<PaymentMethod>('CASH_ON_DELIVERY');
  const [form, setForm] = useState<ShippingForm>(() => fromProfile(profile));
  const { errors, setErrors, fromError, clear } = useFormErrors<ShippingForm>();
  useFreshCart();

  const place = useMutation({
    mutationFn: (body: CreateOrderInput) => orderApi.create(body, idempotencyKey.current),
    onSuccess: (order) => {
      onPlaced(); // the cart is about to empty: do not bounce back to the cart page
      cart.clear();
      queryClient.invalidateQueries({ queryKey: ['orders'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['product'] });
      navigate(`/account/orders/${order.id}`, { replace: true, state: { placed: true } });
    },
    onError: (error) => {
      if (error instanceof ApiError && error.code === 'BELOW_MINIMUM_QUANTITY') {
        queryClient.invalidateQueries({ queryKey: ['product'] }); // pick up the new minimum
        setErrors({ form: `${error.message}. Please update your cart.` });
      } else if (error instanceof ApiError && error.code === 'ACCOUNT_NOT_APPROVED') {
        queryClient.invalidateQueries({ queryKey: ['me'] });
        setErrors({ form: error.message });
      } else if (error instanceof ApiError && error.code === 'INSUFFICIENT_STOCK') {
        queryClient.invalidateQueries({ queryKey: ['product'] }); // re-check stock in the cart
        setErrors({ form: `${error.message}. Please update your cart.` });
      } else {
        fromError(error, 'Your order could not be placed.');
      }
      toast.error('Order not placed', error instanceof ApiError ? error.message : undefined);
    },
  });

  const update = (field: keyof ShippingForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    clear(field);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems = validate(form);
    if (Object.keys(problems).length) {
      setErrors({ ...problems, form: 'Please check the highlighted fields.' });
      return;
    }
    place.mutate({
      items: cart.lines.map((l) => ({ productId: l.productId, quantity: l.quantity })),
      paymentMethod: method,
      customerName: form.customerName.trim(),
      customerPhone: form.customerPhone.replace(/\s/g, ''),
      customerEmail: form.customerEmail.trim() || undefined,
      shippingAddress: form.shippingAddress.trim(),
      shippingCity: form.shippingCity.trim(),
      shippingState: form.shippingState,
      shippingZipCode: form.shippingZipCode.trim(),
      shippingCountry: 'India',
      notes: form.notes.trim() || undefined,
    });
  };

  const credit = options.data?.credit ?? null;
  const priced = useCartPricing();
  const blocked = priced.lines.some((l) => l.stock <= 0 || l.quantity > l.stock || l.belowMinimum);

  return (
    <form onSubmit={submit} noValidate className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="space-y-6">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}

        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Contact</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Contact name" required error={errors.customerName} className="sm:col-span-2">
              {(p) => <Input {...p} autoComplete="name" value={form.customerName} onChange={update('customerName')} />}
            </Field>
            <Field label="Mobile number" required error={errors.customerPhone}>
              {(p) => <Input {...p} type="tel" autoComplete="tel" inputMode="tel" value={form.customerPhone} onChange={update('customerPhone')} placeholder="98765 43210" />}
            </Field>
            <Field label="Email" error={errors.customerEmail} hint="For the order confirmation">
              {(p) => <Input {...p} type="email" autoComplete="email" value={form.customerEmail} onChange={update('customerEmail')} />}
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Delivery address</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Field label="Shop / building, street, area" required error={errors.shippingAddress} className="sm:col-span-2">
              {(p) => <Textarea {...p} rows={3} autoComplete="street-address" value={form.shippingAddress} onChange={update('shippingAddress')} />}
            </Field>
            <Field label="City" required error={errors.shippingCity}>
              {(p) => <Input {...p} autoComplete="address-level2" value={form.shippingCity} onChange={update('shippingCity')} />}
            </Field>
            <Field label="PIN code" required error={errors.shippingZipCode}>
              {(p) => <Input {...p} inputMode="numeric" autoComplete="postal-code" maxLength={6} value={form.shippingZipCode} onChange={update('shippingZipCode')} />}
            </Field>
            <Field label="State" required error={errors.shippingState}>
              {(p) => (
                <Select {...p} autoComplete="address-level1" value={form.shippingState} onChange={update('shippingState')}>
                  {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
                </Select>
              )}
            </Field>
            <Field label="Country">{(p) => <Input {...p} value="India" disabled />}</Field>
            <Field label="Notes for our team" className="sm:col-span-2" hint="Delivery timing, landmark, GST invoice details…">
              {(p) => <Textarea {...p} rows={2} maxLength={1000} value={form.notes} onChange={update('notes')} />}
            </Field>
          </div>
        </Card>

        <Card className="p-5 sm:p-6">
          <h2 className="text-lg font-semibold">Payment</h2>
          <div className="mt-4 space-y-3" role="radiogroup" aria-label="Payment method">
            <PayOption value="CASH_ON_DELIVERY" current={method} onSelect={setMethod} icon={<Banknote className="size-5 text-brand-700" />} title="Pay on delivery" text="Pay by cash or UPI when your order is delivered." />
            {credit && (
              <PayOption
                value="CREDIT_ACCOUNT" current={method} onSelect={setMethod} icon={<Landmark className="size-5 text-brand-700" />} title="Pay later with your credit account"
                disabled={credit.available < priced.subtotal}
                text={`Available credit ${formatPrice(credit.available)} · payment due ${credit.paymentTermsDays} days after the order.${credit.available < priced.subtotal ? ' Not enough credit for this order.' : ''}`}
              />
            )}
            {options.data?.online && (
              <PayOption value="UPI" current={method} onSelect={setMethod} icon={<CreditCard className="size-5 text-brand-700" />} title="Pay online (test gateway)" text="Test mode only: you choose success or failure on the next page. No real money moves." />
            )}
          </div>
        </Card>
      </div>

      <div className="space-y-4 lg:sticky lg:top-32 lg:self-start">
        <Card className="max-h-80 divide-y divide-stone-100 overflow-y-auto">
          {priced.lines.map((l) => (
            <div key={l.productId} className="flex items-center gap-3 p-3">
              <ProductImage src={l.imageUrl} alt={l.name} className="size-12 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{l.name}</p>
                <p className="text-xs text-stone-500">{l.quantity} × {formatPrice(l.price)}{freeUnits(l, l.quantity) > 0 ? ` + ${freeUnits(l, l.quantity)} free` : ''}</p>
              </div>
              <p className="text-sm font-semibold">{formatPrice(l.lineTotal)}</p>
            </div>
          ))}
        </Card>
        <OrderSummary>
          {blocked && <p className="mt-4 text-sm text-red-600">Some items are out of stock or below their minimum order. <Link to="/cart" className="font-semibold underline">Update your cart</Link>.</p>}
          <Button type="submit" size="lg" className="mt-5 w-full" loading={place.isPending} disabled={blocked || priced.pending} icon={<Lock className="size-4" />}>
            Place order · {formatPrice(priced.subtotal)}
          </Button>
          <p className="mt-3 text-center text-xs text-stone-500">Final prices and stock are confirmed when you place the order.</p>
        </OrderSummary>
      </div>
    </form>
  );
}

export default function CheckoutPage() {
  const cart = useCart();
  const profile = useProfile();
  const [placed, setPlaced] = useState(false);
  if (cart.lines.length === 0 && !placed) return <Navigate to="/cart" replace />;
  if (profile.isLoading) return <PageSpinner />;
  const business = profile.data?.business;
  if (profile.data?.role === 'CUSTOMER' && !business?.canPurchase && !placed) {
    return (
      <div className="container-page py-16">
        <EmptyState
          icon={<ShieldAlert className="size-6" />}
          title="Your business is not approved for ordering yet"
          description={`Status: ${business ? VERIFICATION_LABEL[business.verificationStatus] : 'unknown'}. Your cart is saved; you can place the order as soon as our team approves your business.`}
          action={<ButtonLink to="/account/business">View application</ButtonLink>}
        />
      </div>
    );
  }
  return (
    <div className="container-page py-8">
      <h1 className="mb-6 text-2xl font-bold sm:text-3xl">Checkout</h1>
      <CheckoutForm profile={profile.data} onPlaced={() => setPlaced(true)} />
    </div>
  );
}
