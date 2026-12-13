import { Clock, Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { BUSINESS } from '@/lib/config';
import { useAuth } from '@/lib/auth';
import { ButtonLink } from '@/components/ui/Button';
import { Card, PageHeader } from '@/components/ui/Display';

export default function ContactPage() {
  const { isAuthenticated } = useAuth();
  const items = [
    BUSINESS.phone && { icon: Phone, label: 'Phone', value: BUSINESS.phone, href: `tel:${BUSINESS.phone}` },
    BUSINESS.whatsapp && { icon: MessageCircle, label: 'WhatsApp', value: BUSINESS.whatsapp, href: `https://wa.me/${BUSINESS.whatsapp.replace(/\D/g, '')}` },
    { icon: Mail, label: 'Email', value: BUSINESS.email, href: `mailto:${BUSINESS.email}` },
    BUSINESS.address && { icon: MapPin, label: 'Address', value: BUSINESS.address },
    { icon: Clock, label: 'Business hours', value: BUSINESS.hours },
  ].filter(Boolean) as { icon: typeof Phone; label: string; value: string; href?: string }[];

  return (
    <div className="container-page py-10">
      <PageHeader title="Contact us" description="Questions about products, bulk orders or your account? We are happy to help." />
      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_380px]">
        <div className="grid gap-4 sm:grid-cols-2">
          {items.map(({ icon: Icon, label, value, href }) => (
            <Card key={label} className="flex items-start gap-4 p-5">
              <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-700"><Icon className="size-5" /></span>
              <div className="min-w-0">
                <p className="text-sm text-stone-500">{label}</p>
                {href ? (
                  <a href={href} className="break-words font-semibold text-stone-900 hover:text-brand-800" target={href.startsWith('http') ? '_blank' : undefined} rel="noreferrer">{value}</a>
                ) : (
                  <p className="font-semibold text-stone-900">{value}</p>
                )}
              </div>
            </Card>
          ))}
        </div>
        <Card className="bg-brand-900 p-6 text-white">
          <MessageCircle className="size-8 text-accent-300" />
          <h2 className="mt-4 text-xl font-bold text-white">Chat with our team</h2>
          <p className="mt-2 text-brand-100">Registered businesses can message us directly from their account and get replies in the same place.</p>
          <ButtonLink to={isAuthenticated ? '/account/support' : '/login'} variant="accent" className="mt-6">
            {isAuthenticated ? 'Open support chat' : 'Sign in to chat'}
          </ButtonLink>
        </Card>
      </div>
    </div>
  );
}
