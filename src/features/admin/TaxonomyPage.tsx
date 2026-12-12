import { useState, type FormEvent } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Pencil, Plus } from 'lucide-react';
import { errorMessage } from '@/lib/http';
import { useFormErrors } from '@/lib/forms';
import { useToast } from '@/lib/toast';
import { Button } from '@/components/ui/Button';
import { Badge, Card, PageHeader, Table } from '@/components/ui/Display';
import { Field, FormAlert, Input, Textarea } from '@/components/ui/Form';
import { EmptyState, ErrorState, Skeleton } from '@/components/ui/Feedback';
import { Modal, useConfirm } from '@/components/ui/Overlay';

/** Shared screen for categories and brands: both are a name, description, picture and active flag. */
interface Item { id: number; name: string; description?: string | null; isActive: boolean; imageUrl?: string | null; logoUrl?: string | null }
interface Values { name: string; description: string; image: string }

export interface TaxonomyConfig<T extends Item> {
  singular: string;
  plural: string;
  description: string;
  imageField: 'imageUrl' | 'logoUrl';
  imageLabel: string;
  queryKey: string;
  list: () => Promise<T[]>;
  create: (body: Partial<T>) => Promise<T>;
  update: (id: number, body: Partial<T>) => Promise<T>;
  deactivate: (id: number) => Promise<unknown>;
  activate: (id: number) => Promise<unknown>;
}

export function TaxonomyPage<T extends Item>({ config }: { config: TaxonomyConfig<T> }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const [editing, setEditing] = useState<T | 'new' | null>(null);
  const items = useQuery({ queryKey: ['admin', config.queryKey], queryFn: config.list });

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', config.queryKey] });
    queryClient.invalidateQueries({ queryKey: [config.queryKey] }); // storefront lists
  };

  const toggle = useMutation({
    mutationFn: (item: T) => (item.isActive ? config.deactivate(item.id) : config.activate(item.id)),
    onSuccess: (_, item) => {
      refresh();
      toast.success(item.isActive ? `${config.singular} hidden` : `${config.singular} visible again`, item.name);
    },
    onError: (e) => toast.error('Change not saved', errorMessage(e)),
  });

  return (
    <>
      <PageHeader title={config.plural} description={config.description} actions={<Button icon={<Plus className="size-4" />} onClick={() => setEditing('new')}>Add {config.singular.toLowerCase()}</Button>} />
      <Card>
        {items.error ? (
          <div className="p-5"><ErrorState error={items.error} onRetry={() => items.refetch()} /></div>
        ) : items.isLoading ? (
          <div className="space-y-2 p-5">{Array.from({ length: 5 }, (_, i) => <Skeleton key={i} className="h-12" />)}</div>
        ) : !items.data?.length ? (
          <div className="p-5"><EmptyState title={`No ${config.plural.toLowerCase()} yet`} action={<Button onClick={() => setEditing('new')}>Add {config.singular.toLowerCase()}</Button>} /></div>
        ) : (
          <Table>
            <thead><tr><th>Name</th><th>Description</th><th>Status</th><th /></tr></thead>
            <tbody>
              {items.data.map((item) => {
                const image = item[config.imageField];
                return (
                  <tr key={item.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        {image ? <img src={image} alt="" className="size-9 rounded-lg border border-stone-200 object-cover" /> : <span className="flex size-9 items-center justify-center rounded-lg bg-brand-50 font-bold text-brand-700">{item.name[0]}</span>}
                        <span className="font-medium">{item.name}</span>
                      </div>
                    </td>
                    <td className="max-w-md truncate text-stone-600">{item.description || '—'}</td>
                    <td><Badge tone={item.isActive ? 'success' : 'neutral'}>{item.isActive ? 'Visible' : 'Hidden'}</Badge></td>
                    <td>
                      <div className="flex justify-end gap-2">
                        <Button size="sm" variant="ghost" icon={<Pencil className="size-4" />} onClick={() => setEditing(item)}>Edit</Button>
                        <Button
                          size="sm"
                          variant="outline"
                          loading={toggle.isPending && toggle.variables?.id === item.id}
                          onClick={async () => {
                            if (item.isActive && !(await confirm({ title: `Hide ${item.name}?`, description: `Customers will no longer see this ${config.singular.toLowerCase()} in the shop. You can show it again at any time.`, confirmLabel: 'Hide' }))) return;
                            toggle.mutate(item);
                          }}
                        >
                          {item.isActive ? 'Hide' : 'Show'}
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Card>
      {editing && <EditModal config={config} item={editing === 'new' ? undefined : editing} onClose={() => setEditing(null)} onSaved={refresh} />}
    </>
  );
}

function EditModal<T extends Item>({ config, item, onClose, onSaved }: { config: TaxonomyConfig<T>; item?: T; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [values, setValues] = useState<Values>({ name: item?.name ?? '', description: item?.description ?? '', image: item?.[config.imageField] ?? '' });
  const { errors, setErrors, fromError, clear } = useFormErrors<Values>();
  const save = useMutation({
    mutationFn: () => {
      const body = { name: values.name.trim(), description: values.description.trim() || undefined, [config.imageField]: values.image.trim() || undefined } as Partial<T>;
      return item ? config.update(item.id, body) : config.create(body);
    },
    onSuccess: (saved) => {
      onSaved();
      toast.success(item ? `${config.singular} updated` : `${config.singular} added`, saved.name);
      onClose();
    },
    onError: (e) => fromError(e, `${config.singular} not saved.`),
  });
  const update = (field: keyof Values) => (e: { target: { value: string } }) => {
    setValues((v) => ({ ...v, [field]: e.target.value }));
    clear(field);
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!values.name.trim()) return setErrors({ name: 'Enter a name' });
    if (values.image && !/^https?:\/\/\S+$/.test(values.image.trim())) return setErrors({ image: 'Enter a full link starting with https://' });
    save.mutate();
  };
  return (
    <Modal
      open
      onClose={onClose}
      title={item ? `Edit ${item.name}` : `Add ${config.singular.toLowerCase()}`}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button type="submit" form="taxonomy-form" loading={save.isPending}>Save</Button>
        </>
      }
    >
      <form id="taxonomy-form" onSubmit={submit} noValidate className="space-y-4">
        {errors.form && <FormAlert>{errors.form}</FormAlert>}
        <Field label="Name" required error={errors.name}>{(p) => <Input {...p} autoFocus maxLength={100} value={values.name} onChange={update('name')} />}</Field>
        <Field label="Description" error={errors.description}>{(p) => <Textarea {...p} rows={3} maxLength={500} value={values.description} onChange={update('description')} />}</Field>
        <Field label={config.imageLabel} error={errors.image} hint="Optional link to an image">{(p) => <Input {...p} type="url" placeholder="https://…" value={values.image} onChange={update('image')} />}</Field>
      </form>
    </Modal>
  );
}
