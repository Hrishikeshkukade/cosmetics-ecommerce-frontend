import type { BusinessType } from '@/api/types';
import { BUSINESS_TYPE_LABEL } from '@/lib/format';
import { INDIAN_STATES, type Errors } from '@/lib/forms';
import type { BusinessForm } from './businessForm';
import { Field, Input, Select, Textarea } from '@/components/ui/Form';

interface Props {
  form: BusinessForm;
  errors: Errors<BusinessForm>;
  onChange: (field: keyof BusinessForm, value: string) => void;
  /** Name, type, GSTIN and registration number are locked (under review or approved). */
  identityLocked?: boolean;
}

/** Business details, shared by registration and the "My business" page. */
export function BusinessFields({ form, errors, onChange, identityLocked = false }: Props) {
  const set = (field: keyof BusinessForm) => (e: { target: { value: string } }) => onChange(field, e.target.value);
  const lockedHint = identityLocked ? 'Verified detail. Contact us to change it.' : undefined;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business name" required error={errors.businessName} hint={lockedHint}>
          {(p) => <Input {...p} autoComplete="organization" value={form.businessName} onChange={set('businessName')} disabled={identityLocked} />}
        </Field>
        <Field label="Type of business" required error={errors.businessType}>
          {(p) => (
            <Select {...p} value={form.businessType} onChange={set('businessType')} disabled={identityLocked}>
              <option value="">Choose…</option>
              {(Object.keys(BUSINESS_TYPE_LABEL) as BusinessType[]).map((t) => (
                <option key={t} value={t}>{BUSINESS_TYPE_LABEL[t]}</option>
              ))}
            </Select>
          )}
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="GSTIN" error={errors.gstin} hint={identityLocked ? lockedHint : 'Optional. Needed for GST invoices.'}>
          {(p) => (
            <Input {...p} value={form.gstin} maxLength={15} placeholder="27ABCDE1234F1Z5" className="uppercase placeholder:normal-case"
              onChange={(e) => onChange('gstin', e.target.value.toUpperCase())} disabled={identityLocked} />
          )}
        </Field>
        <Field label="Shop / Udyam registration no." error={errors.registrationNumber} hint={identityLocked ? lockedHint : 'Optional. Helps us verify you faster.'}>
          {(p) => <Input {...p} value={form.registrationNumber} maxLength={50} onChange={set('registrationNumber')} disabled={identityLocked} />}
        </Field>
      </div>
      <Field label="Shop address" required error={errors.address}>
        {(p) => <Textarea {...p} rows={2} autoComplete="street-address" value={form.address} onChange={set('address')} />}
      </Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="City" required error={errors.city}>
          {(p) => <Input {...p} autoComplete="address-level2" value={form.city} onChange={set('city')} />}
        </Field>
        <Field label="State" required error={errors.state}>
          {(p) => (
            <Select {...p} value={form.state} onChange={set('state')}>
              <option value="">Choose…</option>
              {INDIAN_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
            </Select>
          )}
        </Field>
        <Field label="Pincode" required error={errors.pincode}>
          {(p) => <Input {...p} inputMode="numeric" maxLength={6} autoComplete="postal-code" value={form.pincode} onChange={set('pincode')} />}
        </Field>
      </div>
    </div>
  );
}
