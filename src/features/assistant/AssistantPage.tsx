import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { useMutation } from '@tanstack/react-query';
import { Send, ShieldCheck, Sparkles } from 'lucide-react';
import { assistantApi, catalogApi } from '@/api/endpoints';
import type { AssistantAnswer, AssistantProduct, AssistantProposal, AssistantTable } from '@/api/types';
import { ApiError } from '@/lib/http';
import { useAuth } from '@/lib/auth';
import { formatPrice } from '@/lib/format';
import { useAddToCart } from '@/components/product/useProductActions';
import { useConfirm } from '@/components/ui/Overlay';
import { Button } from '@/components/ui/Button';
import { Card, PageHeader } from '@/components/ui/Display';
import { useToast } from '@/lib/toast';

const CUSTOMER_IDEAS = [
  'What should I reorder?',
  'Which products are best sellers?',
  'Recommend products for dry skin',
  'I need products for a bridal package under ₹10,000',
  'Compare Argan Hair Serum and Keratin Shampoo',
  'Suggest products based on my previous purchases',
];
const ADMIN_IDEAS = [
  'Which products are low in stock?',
  'Which brand generated the highest sales this month?',
  'Which products are likely to run out soon?',
  'Which customers have not ordered recently?',
  'Which batches expire in the next 60 days?',
];

interface Turn { question: string; answer?: AssistantAnswer; error?: string }

/** Add one suggested product to the cart (loads the full product so the usual stock checks apply). */
function useAddSuggested() {
  const addToCart = useAddToCart();
  const toast = useToast();
  return async (card: Pick<AssistantProduct, 'id' | 'minOrderQuantity'>, quantity?: number) => {
    try {
      addToCart(await catalogApi.product(card.id), quantity ?? card.minOrderQuantity);
    } catch (e) {
      toast.error('Could not add to cart', e instanceof ApiError ? e.message : 'Try again.');
    }
  };
}

function ProductRow({ p }: { p: AssistantProduct }) {
  const add = useAddSuggested();
  return (
    <li className="flex flex-wrap items-center gap-3 py-3">
      <div className="min-w-0 flex-1">
        <Link to={`/products/${p.id}`} className="font-semibold text-brand-800 hover:underline">{p.name}</Link>
        <p className="text-sm text-stone-600">
          {[p.brand, p.category, p.size].filter(Boolean).join(' · ')}
          {p.scheme && <span className="ml-2 rounded bg-emerald-50 px-1.5 py-0.5 text-xs font-medium text-emerald-700">{p.scheme}</span>}
        </p>
        {p.reason && <p className="text-xs text-stone-500">{p.reason}</p>}
      </div>
      {(
        <div className="text-right text-sm">
          <p className="font-semibold">{formatPrice(p.unitPrice)}</p>
          <p className="text-xs text-stone-500">min. {p.minOrderQuantity} · {p.inStock} in stock</p>
        </div>
      )}
      <Button size="sm" variant="secondary" onClick={() => add(p)}>Add to cart</Button>
    </li>
  );
}

function TableView({ t }: { t: AssistantTable }) {
  return (
    <div className="mt-3 overflow-x-auto rounded-lg border border-stone-200">
      <p className="border-b border-stone-200 bg-stone-50 px-3 py-2 text-sm font-semibold">{t.title}</p>
      <table className="w-full text-left text-sm">
        <thead><tr>{t.columns.map((c, i) => <th key={i} className="px-3 py-2 font-medium text-stone-600">{c}</th>)}</tr></thead>
        <tbody>{t.rows.map((r, i) => <tr key={i} className="border-t border-stone-100">{r.map((c, j) => <td key={j} className="px-3 py-2">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function ProposalView({ p }: { p: AssistantProposal }) {
  const confirm = useConfirm();
  const add = useAddSuggested();
  const toast = useToast();
  const addAll = async () => {
    const ok = await confirm({
      title: 'Add this set to your cart?',
      description: `${p.items.length} products, about ${formatPrice(p.total)}. Nothing is ordered until you check out.`,
      confirmLabel: 'Add to cart',
      tone: 'primary',
    });
    if (!ok) return;
    for (const i of p.items) await add(i.product, i.quantity);
    toast.success('Added to your cart', 'Review it, then check out when ready.');
  };
  return (
    <div className="mt-3 rounded-lg border border-brand-200 bg-brand-50/40 p-3">
      <p className="font-semibold">{p.title}</p>
      <ul className="divide-y divide-brand-100">
        {p.items.map((i) => (
          <li key={i.product.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="min-w-0 truncate">{i.quantity} × {i.product.name}</span>
            <span className="font-medium">{formatPrice(i.lineTotal)}</span>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm">Total <strong>{formatPrice(p.total)}</strong> of {formatPrice(p.budget)} budget</p>
        <Button size="sm" onClick={addAll}>Add all to cart…</Button>
      </div>
    </div>
  );
}

function AnswerView({ a }: { a: AssistantAnswer }) {
  return (
    <div>
      <p className={a.refused ? 'text-amber-800' : undefined}>{a.text}</p>
      {a.proposal && <ProposalView p={a.proposal} />}
      {!a.proposal && a.products.length > 0 && (
        <ul className="mt-2 divide-y divide-stone-100">{a.products.map((p) => <ProductRow key={p.id} p={p} />)}</ul>
      )}
      {a.table && <TableView t={a.table} />}
    </div>
  );
}

export default function AssistantPage() {
  const { isAdmin } = useAuth();
  const [turns, setTurns] = useState<Turn[]>([]);
  const [text, setText] = useState('');
  const end = useRef<HTMLDivElement>(null);
  const ask = useMutation({ mutationFn: assistantApi.chat });

  useEffect(() => {
    end.current?.scrollIntoView?.({ behavior: 'smooth', block: 'end' });
  }, [turns]);

  const send = (question: string) => {
    const q = question.trim();
    if (q.length < 2 || ask.isPending) return;
    setText('');
    const index = turns.length;
    setTurns((t) => [...t, { question: q }]);
    ask.mutate(q, {
      onSuccess: (answer) => setTurns((t) => t.map((x, i) => (i === index ? { ...x, answer } : x))),
      onError: (e) => setTurns((t) => t.map((x, i) => (i === index ? { ...x, error: e instanceof ApiError ? e.message : 'Something went wrong. Try again.' } : x))),
    });
  };
  const onSubmit = (e: FormEvent) => { e.preventDefault(); send(text); };
  const ideas = isAdmin ? ADMIN_IDEAS : CUSTOMER_IDEAS;

  return (
    <>
      <PageHeader
        title={<span className="flex items-center gap-2"><Sparkles className="size-6 text-brand-700" />Assistant</span>}
        description={isAdmin ? 'Ask about stock, sales, expiry and customers. Answers come from your live data.' : 'Ask for product ideas, reorder reminders or a set within your budget.'}
      />
      <Card className="flex min-h-[28rem] flex-col p-0">
        <div className="flex-1 space-y-4 overflow-y-auto p-4" aria-live="polite">
          {turns.length === 0 && (
            <div>
              <p className="mb-3 text-stone-600">Try one of these:</p>
              <div className="flex flex-wrap gap-2">
                {ideas.map((i) => (
                  <button key={i} type="button" onClick={() => send(i)} className="rounded-full border border-stone-300 px-3 py-1.5 text-sm hover:bg-stone-50">{i}</button>
                ))}
              </div>
            </div>
          )}
          {turns.map((t, i) => (
            <div key={i} className="space-y-2">
              <p className="ml-auto w-fit max-w-[85%] rounded-2xl rounded-br-sm bg-brand-700 px-4 py-2 text-white">{t.question}</p>
              <div className="max-w-[95%] rounded-2xl rounded-bl-sm bg-stone-100 px-4 py-3">
                {t.answer ? <AnswerView a={t.answer} /> : t.error ? <p className="text-red-700">{t.error}</p> : <p className="text-stone-500">Looking it up…</p>}
              </div>
            </div>
          ))}
          <div ref={end} />
        </div>
        <form onSubmit={onSubmit} className="flex gap-2 border-t border-stone-200 p-3">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            maxLength={500}
            aria-label="Your question"
            placeholder={isAdmin ? 'e.g. Which products are low in stock?' : 'e.g. Recommend a serum for dry hair'}
            className="h-11 min-w-0 flex-1 rounded-lg border border-stone-300 px-3 focus:border-brand-600 focus:outline-none"
          />
          <Button type="submit" icon={<Send className="size-4" />} loading={ask.isPending} disabled={text.trim().length < 2}>Ask</Button>
        </form>
      </Card>
      <p className="mt-3 flex items-start gap-2 text-sm text-stone-500">
        <ShieldCheck className="mt-0.5 size-4 shrink-0" />
        The assistant only looks things up and suggests. It never places orders, changes prices or stock, or shows other customers' information.
        Nothing goes into your cart until you press the button.
      </p>
    </>
  );
}
