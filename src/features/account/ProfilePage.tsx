import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { qk, useProfile } from '@/api/queries';
import type { ProfileInput, User } from '@/api/types';
import { INDIAN_STATES, isIndianPhone, isPincode, useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Badge, Card, CardHeader } from '@/components/ui/Display';
import { Field, FormAlert, Input, Select, Textarea } from '@/components/ui/Form';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';

type ProfileForm = Required<ProfileInput>;

const toForm = (u: User): ProfileForm => ({
  firstName: u.firstName ?? '',
  lastName: u.lastName ?? '',
  phoneNumber: u.phoneNumber ?? '',
  address: u.address ?? '',
  city: u.city ?? '',
  state: u.state ?? '',
  zipCode: u.zipCode ?? '',
  country: u.country || 'India',
});

function ProfileCard({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState(() => toForm(user));
  const { errors, setErrors, fromError, clear } = useFormErrors<ProfileForm>();
  const save = useMutation({
    mutationFn: authApi.updateProfile,
    onSuccess: (updated) => {
      queryClient.setQueryData(qk.profile, updated);
      toast.success('Profile saved');
    },
    onError: (e) => fromError(e, 'Profile not saved.'),
  });

  const update = (field: keyof ProfileForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    clear(field);
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems: Partial<Record<keyof ProfileForm, string>> = {};
    if (!form.firstName.trim()) problems.firstName = 'Enter your first name';
    if (!form.lastName.trim()) problems.lastName = 'Enter your last name';
    if (form.phoneNumber && !isIndianPhone(form.phoneNumber)) problems.phoneNumber = 'Enter a valid 10-digit mobile number';
    if (form.zipCode && !isPincode(form.zipCode)) problems.zipCode = 'Enter a valid 6-digit PIN code';
    if (Object.keys(problems).length) return setErrors(problems);
    save.mutate(Object.fromEntries(Object.entries(form).map(([k, v]) => [k, v.trim()])) as ProfileForm);
  };

  return (
    <Card>
      <CardHeader
        title="Business profile"
        description="Used to pre-fill your delivery details at checkout."
        action={<Badge tone={user.accountStatus === 'APPROVED' ? 'success' : 'warning'}>{user.accountStatus === 'APPROVED' ? 'Verified business' : user.accountStatus}</Badge>}
      />
      <form onSubmit={submit} noValidate className="grid gap-4 p-5 sm:grid-cols-2">
        {errors.form && <div className="sm:col-span-2"><FormAlert>{errors.form}</FormAlert></div>}
        <Field label="Username" hint="Cannot be changed">{(p) => <Input {...p} value={user.username} disabled />}</Field>
        <Field label="Email" hint="Contact us to change it">{(p) => <Input {...p} value={user.email} disabled />}</Field>
        <Field label="First name" required error={errors.firstName}>{(p) => <Input {...p} value={form.firstName} onChange={update('firstName')} />}</Field>
        <Field label="Last name" required error={errors.lastName}>{(p) => <Input {...p} value={form.lastName} onChange={update('lastName')} />}</Field>
        <Field label="Mobile number" error={errors.phoneNumber}>{(p) => <Input {...p} type="tel" value={form.phoneNumber} onChange={update('phoneNumber')} />}</Field>
        <div className="hidden sm:block" />
        <Field label="Business address" className="sm:col-span-2">{(p) => <Textarea {...p} rows={2} value={form.address} onChange={update('address')} />}</Field>
        <Field label="City">{(p) => <Input {...p} value={form.city} onChange={update('city')} />}</Field>
        <Field label="PIN code" error={errors.zipCode}>{(p) => <Input {...p} inputMode="numeric" maxLength={6} value={form.zipCode} onChange={update('zipCode')} />}</Field>
        <Field label="State">
          {(p) => (
            <Select {...p} value={form.state} onChange={update('state')}>
              <option value="">Choose state</option>
              {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Country">{(p) => <Input {...p} value={form.country} onChange={update('country')} />}</Field>
        <div className="flex items-center justify-between gap-4 sm:col-span-2">
          <p className="text-xs text-stone-500">Member since {formatDate(user.createdAt)}</p>
          <Button type="submit" loading={save.isPending}>Save profile</Button>
        </div>
      </form>
    </Card>
  );
}

interface PasswordForm { currentPassword: string; newPassword: string; confirm: string }

function PasswordCard() {
  const toast = useToast();
  const [form, setForm] = useState<PasswordForm>({ currentPassword: '', newPassword: '', confirm: '' });
  const { errors, setErrors, fromError, clear } = useFormErrors<PasswordForm>();
  const change = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed');
    },
    onError: (e) => fromError(e, 'Password not changed.'),
  });
  const update = (field: keyof PasswordForm) => (e: { target: { value: string } }) => {
    setForm((f) => ({ ...f, [field]: e.target.value }));
    clear(field);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const problems: Partial<Record<keyof PasswordForm, string>> = {};
    if (!form.currentPassword) problems.currentPassword = 'Enter your current password';
    if (form.newPassword.length < 8) problems.newPassword = 'Use at least 8 characters';
    if (form.confirm !== form.newPassword) problems.confirm = 'Passwords do not match';
    if (Object.keys(problems).length) return setErrors(problems);
    change.mutate({ currentPassword: form.currentPassword, newPassword: form.newPassword });
  };
  return (
    <Card>
      <CardHeader title="Password" description="Use a password you do not use anywhere else." />
      <form onSubmit={submit} noValidate className="grid gap-4 p-5 sm:grid-cols-3">
        {errors.form && <div className="sm:col-span-3"><FormAlert>{errors.form}</FormAlert></div>}
        <Field label="Current password" error={errors.currentPassword}>{(p) => <Input {...p} type="password" autoComplete="current-password" value={form.currentPassword} onChange={update('currentPassword')} />}</Field>
        <Field label="New password" error={errors.newPassword}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={form.newPassword} onChange={update('newPassword')} />}</Field>
        <Field label="Confirm new password" error={errors.confirm}>{(p) => <Input {...p} type="password" autoComplete="new-password" value={form.confirm} onChange={update('confirm')} />}</Field>
        <div className="flex justify-end sm:col-span-3">
          <Button type="submit" variant="outline" loading={change.isPending}>Change password</Button>
        </div>
      </form>
    </Card>
  );
}

export default function ProfilePage() {
  const profile = useProfile();
  if (profile.isLoading) return <PageSpinner />;
  if (profile.error || !profile.data) return <ErrorState error={profile.error} onRetry={() => profile.refetch()} />;
  return (
    <div className="space-y-6">
      <ProfileCard user={profile.data} />
      <PasswordCard />
    </div>
  );
}
