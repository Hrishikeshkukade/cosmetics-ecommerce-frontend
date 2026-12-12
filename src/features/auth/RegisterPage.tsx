import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAuth } from '@/lib/auth';
import { isEmail, isIndianPhone, normalisePhone, useFormErrors } from '@/lib/forms';
import { Button } from '@/components/ui/Button';
import { Checkbox, Field, FormAlert, Input } from '@/components/ui/Form';
import { AuthShell } from './AuthShell';
import { BusinessFields } from '@/features/account/BusinessFields';
import { EMPTY_BUSINESS, toBusinessInput, validateBusiness, type BusinessForm } from '@/features/account/businessForm';

interface RegisterForm {
  firstName: string;
  lastName: string;
  phoneNumber: string;
  email: string;
  username: string;
  password: string;
  confirmPassword: string;
}

const EMPTY: RegisterForm = { firstName: '', lastName: '', phoneNumber: '', email: '', username: '', password: '', confirmPassword: '' };

function validate(f: RegisterForm) {
  const e: Partial<Record<keyof RegisterForm, string>> = {};
  if (!f.firstName.trim()) e.firstName = 'Enter your first name';
  if (!f.lastName.trim()) e.lastName = 'Enter your last name';
  if (!isIndianPhone(f.phoneNumber)) e.phoneNumber = 'Enter a valid 10-digit mobile number';
  if (!isEmail(f.email)) e.email = 'Enter a valid email address';
  if (!/^[a-zA-Z0-9._-]{3,50}$/.test(f.username)) e.username = '3–50 characters: letters, numbers, dot, dash or underscore';
  if (f.password.length < 8) e.password = 'Use at least 8 characters';
  if (f.confirmPassword !== f.password) e.confirmPassword = 'Passwords do not match';
  return e;
}

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [business, setBusiness] = useState<BusinessForm>(EMPTY_BUSINESS);
  const [agreed, setAgreed] = useState(false);
  const [busy, setBusy] = useState(false);
  const { errors, setErrors, fromError, clear } = useFormErrors<RegisterForm & BusinessForm>();

  const update = (field: keyof RegisterForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    clear(field);
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    const problems = { ...validate(form), ...validateBusiness(business) };
    if (Object.keys(problems).length) {
      setErrors({ ...problems, form: 'Please check the highlighted fields.' });
      return;
    }
    if (!agreed) {
      setErrors({ form: 'Please confirm that you are registering on behalf of a business.' });
      return;
    }
    setBusy(true);
    try {
      const res = await register({
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        phoneNumber: normalisePhone(form.phoneNumber),
        email: form.email.trim(),
        username: form.username.trim(),
        password: form.password,
        business: toBusinessInput(business),
      });
      navigate('/register/success', { replace: true, state: { message: res.message, email: form.email.trim() } });
    } catch (err) {
      fromError(err, 'Registration failed.');
      setBusy(false);
    }
  };

  return (
    <AuthShell wide title="Register your business" subtitle="Open an account to order at wholesale prices. Our team verifies every business before the first order.">
      <form onSubmit={submit} noValidate className="space-y-5">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <h2 className="text-sm font-semibold uppercase tracking-wide text-stone-500">Your business</h2>
        <BusinessFields
          form={business}
          errors={errors}
          onChange={(field, value) => {
            setBusiness((b) => ({ ...b, [field]: value }));
            clear(field);
          }}
        />
        <h2 className="border-t border-stone-200 pt-5 text-sm font-semibold uppercase tracking-wide text-stone-500">Owner and sign-in details</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="First name" required error={errors.firstName}>
            {(p) => <Input {...p} autoComplete="given-name" value={form.firstName} onChange={update('firstName')} />}
          </Field>
          <Field label="Last name" required error={errors.lastName}>
            {(p) => <Input {...p} autoComplete="family-name" value={form.lastName} onChange={update('lastName')} />}
          </Field>
        </div>
        <Field label="Mobile number" required error={errors.phoneNumber}>
          {(p) => <Input {...p} type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" value={form.phoneNumber} onChange={update('phoneNumber')} />}
        </Field>
        <Field label="Business email" required error={errors.email}>
          {(p) => <Input {...p} type="email" autoComplete="email" value={form.email} onChange={update('email')} />}
        </Field>
        <Field label="Username" required error={errors.username} hint="You will use this to sign in">
          {(p) => <Input {...p} autoComplete="username" value={form.username} onChange={update('username')} />}
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Password" required error={errors.password}>
            {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.password} onChange={update('password')} />}
          </Field>
          <Field label="Confirm password" required error={errors.confirmPassword}>
            {(p) => <Input {...p} type="password" autoComplete="new-password" value={form.confirmPassword} onChange={update('confirmPassword')} />}
          </Field>
        </div>
        <Checkbox
          label="I am registering on behalf of a parlour, salon, shop or other business."
          checked={agreed}
          onChange={(e) => setAgreed(e.target.checked)}
        />
        <Button type="submit" size="lg" className="w-full" loading={busy}>Submit application</Button>
      </form>
      <p className="mt-8 text-center text-sm text-stone-600">
        Already registered? <Link to="/login" className="font-semibold text-brand-700 hover:text-brand-900">Sign in</Link>
      </p>
    </AuthShell>
  );
}
