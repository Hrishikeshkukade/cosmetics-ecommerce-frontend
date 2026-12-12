import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { authApi } from '@/api/endpoints';
import { qk, useProfile } from '@/api/queries';
import type { ProfileInput, User } from '@/api/types';
import { isIndianPhone, normalisePhone, useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { useAuth } from '@/lib/auth';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, VerificationBadge } from '@/components/ui/Display';
import { Field, FormAlert, Input } from '@/components/ui/Form';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';

type ProfileForm = { firstName: string; lastName: string; phoneNumber: string };

const toForm = (u: User): ProfileForm => ({
  firstName: u.firstName ?? '',
  lastName: u.lastName ?? '',
  phoneNumber: u.phoneNumber ?? '',
});

function ProfileCard({ user }: { user: User }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [form, setForm] = useState(() => toForm(user));
  const { errors, setErrors, fromError, clear } = useFormErrors<ProfileForm>();
  const save = useMutation({
    mutationFn: (body: ProfileInput) => authApi.updateProfile(body),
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
    if (Object.keys(problems).length) return setErrors(problems);
    save.mutate({
      firstName: form.firstName.trim(),
      lastName: form.lastName.trim(),
      phoneNumber: form.phoneNumber.trim() ? normalisePhone(form.phoneNumber) : undefined,
    });
  };

  return (
    <Card>
      <CardHeader
        title="Your details"
        description={user.business ? <>Business address and GST details are on <Link to="/account/business" className="font-medium text-brand-700 hover:underline">My business</Link>.</> : undefined}
        action={<VerificationBadge status={user.accountStatus} />}
      />
      <form onSubmit={submit} noValidate className="grid gap-4 p-5 sm:grid-cols-2">
        {errors.form && <div className="sm:col-span-2"><FormAlert>{errors.form}</FormAlert></div>}
        <Field label="Username" hint="Cannot be changed">{(p) => <Input {...p} value={user.username} disabled />}</Field>
        <Field label="Email" hint="Contact us to change it">{(p) => <Input {...p} value={user.email} disabled />}</Field>
        <Field label="First name" required error={errors.firstName}>{(p) => <Input {...p} value={form.firstName} onChange={update('firstName')} />}</Field>
        <Field label="Last name" required error={errors.lastName}>{(p) => <Input {...p} value={form.lastName} onChange={update('lastName')} />}</Field>
        <Field label="Mobile number" error={errors.phoneNumber}>{(p) => <Input {...p} type="tel" value={form.phoneNumber} onChange={update('phoneNumber')} />}</Field>
        <div className="flex items-end justify-between gap-4 sm:col-span-2">
          <p className="text-xs text-stone-500">Member since {formatDate(user.createdAt)}</p>
          <Button type="submit" loading={save.isPending}>Save details</Button>
        </div>
      </form>
    </Card>
  );
}

interface PasswordForm { currentPassword: string; newPassword: string; confirm: string }

function PasswordCard() {
  const { logout } = useAuth();
  const [form, setForm] = useState<PasswordForm>({ currentPassword: '', newPassword: '', confirm: '' });
  const { errors, setErrors, fromError, clear } = useFormErrors<PasswordForm>();
  const change = useMutation({
    mutationFn: authApi.changePassword,
    onSuccess: () => {
      // The server ended every sign-in of this account, so sign in again with the new password.
      logout({ title: 'Password changed', description: 'Please sign in again with your new password.' });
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
