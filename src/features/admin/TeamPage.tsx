import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import type { AdminInput, User } from '@/api/types';
import { useAuth } from '@/lib/auth';
import { errorMessage } from '@/lib/http';
import { isEmail, useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { formatDate } from '@/lib/format';
import { Button } from '@/components/ui/Button';
import { Badge, Card, PageHeader, Table } from '@/components/ui/Display';
import { Field, FormAlert, Input } from '@/components/ui/Form';
import { ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Modal, useConfirm } from '@/components/ui/Overlay';

type FormValues = Required<AdminInput>;

function AdminModal({ admin, onClose }: { admin?: User; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [values, setValues] = useState<FormValues>({
    username: admin?.username ?? '',
    email: admin?.email ?? '',
    password: '',
    firstName: admin?.firstName ?? '',
    lastName: admin?.lastName ?? '',
    phoneNumber: admin?.phoneNumber ?? '',
  });
  const { errors, setErrors, fromError, clear } = useFormErrors<FormValues>();
  const save = useMutation({
    mutationFn: () => {
      const body: AdminInput = { ...values, password: values.password || undefined, phoneNumber: values.phoneNumber || undefined };
      return admin ? adminApi.updateAdmin(admin.id, body) : adminApi.createAdmin(body);
    },
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'admins'] });
      toast.success(admin ? 'Admin updated' : 'Admin added', admin ? saved.username : `Share the password with ${saved.firstName} privately. It is not emailed.`);
      onClose();
    },
    onError: (e) => fromError(e, 'Not saved.'),
  });
  const update = (field: keyof FormValues) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    clear(field);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const p: Partial<Record<keyof FormValues, string>> = {};
    if (!admin && !/^[a-zA-Z0-9._-]{3,50}$/.test(values.username)) p.username = '3–50 characters: letters, numbers, dot, dash or underscore';
    if (!isEmail(values.email)) p.email = 'Enter a valid email address';
    if (!values.firstName.trim()) p.firstName = 'Required';
    if (!values.lastName.trim()) p.lastName = 'Required';
    if ((!admin || values.password) && values.password.length < 8) p.password = 'Use at least 8 characters';
    if (Object.keys(p).length) return setErrors(p);
    save.mutate();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={admin ? `Edit ${admin.username}` : 'Add an admin'}
      description={admin ? undefined : 'Admins can manage products, orders, customers and other admins.'}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="admin-form" loading={save.isPending}>Save</Button>
        </>
      }
    >
      <form id="admin-form" onSubmit={submit} noValidate className="grid gap-4 sm:grid-cols-2">
        {errors.form && <div className="sm:col-span-2"><FormAlert>{errors.form}</FormAlert></div>}
        <Field label="First name" required error={errors.firstName}>{(p) => <Input {...p} value={values.firstName} onChange={update('firstName')} />}</Field>
        <Field label="Last name" required error={errors.lastName}>{(p) => <Input {...p} value={values.lastName} onChange={update('lastName')} />}</Field>
        <Field label="Username" required error={errors.username} hint={admin ? 'Cannot be changed' : undefined}>{(p) => <Input {...p} autoComplete="off" value={values.username} onChange={update('username')} disabled={!!admin} />}</Field>
        <Field label="Email" required error={errors.email}>{(p) => <Input {...p} type="email" value={values.email} onChange={update('email')} />}</Field>
        <Field label="Phone" error={errors.phoneNumber}>{(p) => <Input {...p} type="tel" value={values.phoneNumber} onChange={update('phoneNumber')} />}</Field>
        <Field label={admin ? 'New password' : 'Password'} required={!admin} error={errors.password} hint={admin ? 'Leave empty to keep the current password' : undefined}>
          {(p) => <Input {...p} type="password" autoComplete="new-password" value={values.password} onChange={update('password')} />}
        </Field>
      </form>
    </Modal>
  );
}

export default function TeamPage() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<User | 'new' | null>(null);
  const admins = useQuery({ queryKey: ['admin', 'admins'], queryFn: adminApi.admins });
  const remove = useMutation({
    mutationFn: (a: User) => adminApi.deleteAdmin(a.id),
    onSuccess: (_, a) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'admins'] });
      toast.success('Admin removed', a.username);
    },
    onError: (e) => toast.error('Not removed', errorMessage(e)),
  });

  return (
    <>
      <PageHeader title="Admin team" description="People who can manage the store." actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Add admin</Button>} />
      <Card>
        {admins.error ? (
          <div className="p-5"><ErrorState error={admins.error} onRetry={() => admins.refetch()} /></div>
        ) : admins.isLoading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 3 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : (
          <Table>
            <thead><tr><th>Name</th><th>Email</th><th>Added</th><th /></tr></thead>
            <tbody>
              {admins.data?.map((a) => {
                const self = a.id === user?.id;
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <span className="flex size-9 items-center justify-center rounded-full bg-brand-100 text-brand-800"><ShieldCheck className="size-4" /></span>
                        <div>
                          <p className="font-medium">{a.firstName} {a.lastName} {self && <Badge tone="brand" className="ml-1">You</Badge>}</p>
                          <p className="text-xs text-stone-500">@{a.username}</p>
                        </div>
                      </div>
                    </td>
                    <td>{a.email}</td>
                    <td className="text-stone-600">{formatDate(a.createdAt)}</td>
                    <td>
                      <div className="flex justify-end gap-1">
                        <Button size="sm" variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setEditing(a)}>Edit</Button>
                        {!self && (
                          <Button
                            size="sm"
                            variant="ghost"
                            className="text-red-600 hover:bg-red-50"
                            icon={<Trash2 className="size-4" />}
                            onClick={async () => {
                              if (await confirm({ title: `Remove ${a.username}?`, description: 'They will no longer be able to sign in to the admin panel.', confirmLabel: 'Remove admin' })) remove.mutate(a);
                            }}
                          >
                            Remove
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      {editing && <AdminModal admin={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} />}
    </>
  );
}
