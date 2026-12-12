import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, Loader2, UploadCloud } from 'lucide-react';
import { importApi } from '@/api/endpoints';
import type { ImportJob, ImportRow, ImportStatus } from '@/api/types';
import { errorMessage } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { formatDateTime, formatNumber, formatPrice } from '@/lib/format';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Badge, Card, CardHeader, PageHeader, Table } from '@/components/ui/Display';
import { FormAlert } from '@/components/ui/Form';
import { ErrorState, PageSpinner } from '@/components/ui/Feedback';
import { useConfirm } from '@/components/ui/Overlay';

const MAX_MB = 10;

const STATUS: Record<ImportStatus, { label: string; tone: 'neutral' | 'brand' | 'success' | 'danger' | 'warning' }> = {
  PREVIEW: { label: 'Waiting for confirmation', tone: 'warning' },
  RUNNING: { label: 'Importing', tone: 'brand' },
  COMPLETED: { label: 'Finished', tone: 'success' },
  FAILED: { label: 'Stopped', tone: 'danger' },
  CANCELLED: { label: 'Cancelled', tone: 'neutral' },
};

/** Picks the file and uploads it for a preview. Nothing is saved until the admin confirms. */
function UploadCard({ onUploaded }: { onUploaded: (job: ImportJob) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const upload = useMutation({ mutationFn: importApi.upload, onSuccess: onUploaded });

  const choose = (f: File | undefined) => {
    setProblem(null);
    upload.reset();
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.xlsx')) return setProblem('Choose an Excel file (.xlsx). Older .xls files must be saved as .xlsx first.');
    if (f.size > MAX_MB * 1024 * 1024) return setProblem(`The file is larger than ${MAX_MB} MB.`);
    upload.mutate(f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    choose(e.dataTransfer.files[0]);
  };

  return (
    <Card className="p-5">
      <div
        onDragOver={(e) => { e.preventDefault(); setDragging(true); }}
        onDragLeave={() => setDragging(false)}
        onDrop={onDrop}
        className={cn('flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors', dragging ? 'border-brand-500 bg-brand-50' : 'border-stone-300')}
      >
        {upload.isPending ? <Loader2 className="size-10 animate-spin text-brand-600" /> : <UploadCloud className="size-10 text-brand-600" />}
        <p className="mt-4 font-semibold">{upload.isPending ? 'Checking the file…' : 'Drag your Excel file here'}</p>
        {!upload.isPending && (
          <>
            <p className="mt-1 text-sm text-stone-500">or</p>
            <Button variant="outline" className="mt-3" onClick={() => inputRef.current?.click()}>Choose file</Button>
          </>
        )}
        <input ref={inputRef} type="file" aria-label="Excel file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
      </div>
      {problem && <div className="mt-4"><FormAlert>{problem}</FormAlert></div>}
      {upload.isError && <div className="mt-4"><FormAlert>{errorMessage(upload.error, 'The file could not be read.')}</FormAlert></div>}
    </Card>
  );
}

function Count({ label, value, tone = 'neutral', icon }: { label: string; value: number; tone?: 'neutral' | 'success' | 'danger' | 'brand'; icon?: ReactNode }) {
  const tones = { neutral: 'bg-stone-50 text-stone-900', success: 'bg-emerald-50 text-emerald-800', danger: 'bg-red-50 text-red-800', brand: 'bg-brand-50 text-brand-900' };
  return (
    <div className={cn('rounded-xl p-4', tones[tone])}>
      <p className="flex items-center gap-1 text-sm opacity-80">{icon}{label}</p>
      <p className="text-2xl font-bold tabular-nums">{formatNumber(value)}</p>
    </div>
  );
}

function ProblemTable({ rows }: { rows: ImportRow[] }) {
  return (
    <Table>
      <thead><tr><th>Row</th><th>SKU</th><th>Product</th><th>What to fix</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.row}>
            <td className="tabular-nums text-stone-500">{r.row}</td>
            <td className="font-mono text-xs">{r.sku ?? '—'}</td>
            <td className="max-w-56 truncate">{r.name ?? '—'}</td>
            <td>
              <ul className="space-y-0.5 text-sm text-red-700">{r.errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function SampleTable({ rows }: { rows: ImportRow[] }) {
  return (
    <Table>
      <thead><tr><th>Row</th><th /><th>SKU</th><th>Product</th><th>Category / brand</th><th className="text-right">MRP</th><th className="text-right">Stock in</th></tr></thead>
      <tbody>
        {rows.map((r) => (
          <tr key={r.row}>
            <td className="tabular-nums text-stone-500">{r.row}</td>
            <td><Badge tone={r.action === 'CREATE' ? 'success' : 'info'}>{r.action === 'CREATE' ? 'New' : 'Update'}</Badge></td>
            <td className="font-mono text-xs">{r.sku ?? 'auto'}</td>
            <td className="max-w-56 truncate">{r.name ?? <span className="text-stone-400">unchanged</span>}</td>
            <td className="text-stone-600">{[r.category, r.brand].filter(Boolean).join(' · ') || '—'}</td>
            <td className="text-right">{r.mrp != null ? formatPrice(r.mrp) : '—'}</td>
            <td className="text-right whitespace-nowrap">
              {r.receiveQuantity ? <>{formatNumber(r.receiveQuantity)}<p className="font-mono text-xs text-stone-500">{r.batchNumber}{r.expiryDate ? ` · ${r.expiryDate}` : ''}</p></> : '—'}
            </td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function JobView({ jobId, onDone }: { jobId: number; onDone: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const confirm = useConfirm();
  const job = useQuery({
    queryKey: ['imports', jobId],
    queryFn: () => importApi.get(jobId),
    refetchInterval: (q) => (q.state.data?.status === 'RUNNING' ? 1500 : false),
  });
  const finished = (j: ImportJob) => {
    queryClient.setQueryData(['imports', jobId], j);
    queryClient.invalidateQueries({ queryKey: ['imports', 'recent'] });
  };
  const start = useMutation({ mutationFn: () => importApi.confirm(jobId), onSuccess: finished, onError: (e) => toast.error('Import not started', errorMessage(e)) });
  const cancel = useMutation({ mutationFn: () => importApi.cancel(jobId), onSuccess: () => { queryClient.invalidateQueries({ queryKey: ['imports', 'recent'] }); onDone(); }, onError: (e) => toast.error('Could not cancel', errorMessage(e)) });

  const status = job.data?.status;
  const previous = useRef(status);
  useEffect(() => {
    // Refresh the catalogue and inventory once, when the background import ends.
    if ((previous.current === 'RUNNING' || previous.current === 'PREVIEW') && (status === 'COMPLETED' || status === 'FAILED')) {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['inventory'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      queryClient.invalidateQueries({ queryKey: ['imports', 'recent'] });
    }
    previous.current = status;
  }, [status, queryClient]);

  if (job.isLoading) return <PageSpinner />;
  if (job.error || !job.data) return <ErrorState error={job.error} onRetry={() => job.refetch()} />;
  const j = job.data;
  const downloadProblems = () => importApi.problems(j.id, j.fileName).catch((e) => toast.error('Download failed', errorMessage(e)));
  const moreProblems = j.problemCount > j.problems.length;

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader
          title={<span className="flex items-center gap-2"><FileSpreadsheet className="size-5 text-emerald-600" />{j.fileName}</span>}
          description={`Uploaded ${formatDateTime(j.createdAt)} · ${formatNumber(j.totalRows)} rows`}
          action={<Badge tone={STATUS[j.status].tone}>{STATUS[j.status].label}</Badge>}
        />
        <div className="space-y-5 p-5">
          {j.status === 'PREVIEW' && (
            <>
              <p className="text-sm text-stone-600">Nothing has been saved yet. Check the numbers below, then import.</p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Count label="New products" value={j.createRows} tone="success" />
                <Count label="Products updated" value={j.updateRows} tone="brand" />
                <Count label={`Units received (${formatNumber(j.receiveRows)} rows)`} value={j.receiveUnits} />
                <Count label="Rows with problems (skipped)" value={j.errorRows} tone={j.errorRows ? 'danger' : 'neutral'} icon={j.errorRows ? <AlertTriangle className="size-4" /> : undefined} />
              </div>
              {j.validRows === 0 ? (
                <FormAlert>No row can be imported. Fix the problems below and upload the file again.</FormAlert>
              ) : j.errorRows > 0 ? (
                <FormAlert tone="info">You can import the {formatNumber(j.validRows)} good rows now and upload the fixed rows later, or fix the file first.</FormAlert>
              ) : null}
              <div className="flex flex-wrap gap-2">
                <Button disabled={j.validRows === 0} loading={start.isPending} onClick={() => start.mutate()}>
                  Import {formatNumber(j.validRows)} row{j.validRows === 1 ? '' : 's'}
                </Button>
                {j.problemCount > 0 && <Button variant="outline" icon={<Download className="size-4" />} onClick={downloadProblems}>Download problems</Button>}
                <Button variant="ghost" loading={cancel.isPending}
                  onClick={async () => { if (await confirm({ title: 'Discard this file?', description: 'Nothing from it will be imported.', confirmLabel: 'Discard' })) cancel.mutate(); }}>
                  Discard and upload another file
                </Button>
              </div>
            </>
          )}

          {j.status === 'RUNNING' && (
            <div>
              <div className="mb-2 flex justify-between text-sm"><span>Importing… you can leave this page; it carries on.</span><span className="tabular-nums">{formatNumber(j.processedRows)} / {formatNumber(j.validRows)}</span></div>
              <div className="h-3 overflow-hidden rounded-full bg-stone-100" role="progressbar" aria-valuemin={0} aria-valuemax={j.validRows} aria-valuenow={j.processedRows}>
                <div className="h-full rounded-full bg-brand-700 transition-all" style={{ width: `${j.validRows ? Math.round((j.processedRows / j.validRows) * 100) : 0}%` }} />
              </div>
            </div>
          )}

          {(j.status === 'COMPLETED' || j.status === 'FAILED') && (
            <>
              {j.status === 'FAILED' && <FormAlert>{j.failureMessage ?? 'The import stopped.'} Rows already imported are kept. Upload the file again to import the rest: known SKUs are updated, not duplicated.</FormAlert>}
              <div className="grid gap-4 sm:grid-cols-3">
                <Count label="Imported" value={j.importedRows} tone="success" icon={<CheckCircle2 className="size-4" />} />
                <Count label="Failed while importing" value={j.failedRows} tone={j.failedRows ? 'danger' : 'neutral'} />
                <Count label="Skipped (problems)" value={j.errorRows} tone={j.errorRows ? 'danger' : 'neutral'} />
              </div>
              <div className="flex flex-wrap gap-2">
                <Button onClick={onDone}>Import another file</Button>
                {j.problemCount > 0 && <Button variant="outline" icon={<Download className="size-4" />} onClick={downloadProblems}>Download problems</Button>}
              </div>
            </>
          )}

          {j.status === 'CANCELLED' && <Button onClick={onDone}>Upload a file</Button>}
        </div>
      </Card>

      {j.problems.length > 0 && (
        <Card>
          <CardHeader title={`Rows with problems (${formatNumber(j.problemCount)})`} description={moreProblems ? `The first ${j.problems.length} are shown. Download the list for all of them.` : 'Fix these in your sheet and upload them again.'} />
          <ProblemTable rows={j.problems} />
        </Card>
      )}

      {j.status === 'PREVIEW' && j.sample.length > 0 && (
        <Card>
          <CardHeader title="First rows to import" description="Check that the columns were read correctly." />
          <SampleTable rows={j.sample} />
        </Card>
      )}
    </div>
  );
}

function RecentImports({ onOpen }: { onOpen: (id: number) => void }) {
  const recent = useQuery({ queryKey: ['imports', 'recent'], queryFn: importApi.recent });
  if (!recent.data?.length) return null;
  return (
    <Card>
      <CardHeader title="Recent imports" />
      <Table>
        <thead><tr><th>File</th><th>Uploaded</th><th>Status</th><th className="text-right">Rows</th><th className="text-right">Imported</th><th className="text-right">Problems</th></tr></thead>
        <tbody>
          {recent.data.map((r) => (
            <tr key={r.id}>
              <td><button type="button" onClick={() => onOpen(r.id)} className="max-w-64 truncate text-left font-medium text-brand-800 hover:underline">{r.fileName}</button></td>
              <td className="whitespace-nowrap text-stone-500">{formatDateTime(r.createdAt)}</td>
              <td><Badge tone={STATUS[r.status].tone}>{STATUS[r.status].label}</Badge></td>
              <td className="text-right tabular-nums">{formatNumber(r.totalRows)}</td>
              <td className="text-right tabular-nums">{formatNumber(r.importedRows)}</td>
              <td className="text-right tabular-nums">{formatNumber(r.errorRows + r.failedRows)}</td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}

export default function ImportPage() {
  const [params, setParams] = useSearchParams();
  const toast = useToast();
  const queryClient = useQueryClient();
  const jobId = Number(params.get('job')) || undefined;
  const open = (id?: number) => setParams(id ? { job: String(id) } : {}, { replace: false });

  return (
    <>
      <PageHeader title="Import products" description="Add or update many products and receive stock from one Excel sheet (up to 5,000 rows)." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-6">
          {jobId ? (
            <JobView key={jobId} jobId={jobId} onDone={() => open()} />
          ) : (
            <UploadCard onUploaded={(job) => { queryClient.setQueryData(['imports', job.id], job); queryClient.invalidateQueries({ queryKey: ['imports', 'recent'] }); open(job.id); }} />
          )}
          <RecentImports onOpen={open} />
        </div>

        <Card className="h-fit p-5">
          <h2 className="font-semibold">How it works</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-stone-600">
            <li>Download the template. It lists your categories and brands.</li>
            <li>One product per row. A <strong>SKU you already have updates</strong> that product; empty cells keep what is there. A new or empty SKU adds a product.</li>
            <li>To receive stock, fill quantity, batch number and expiry. Stock is <strong>added</strong> as a new batch, never overwritten.</li>
            <li>Upload. You see every problem and what will change before anything is saved.</li>
          </ol>
          <Button variant="secondary" className="mt-5 w-full" icon={<Download className="size-4" />}
            onClick={() => importApi.template().catch((e) => toast.error('Download failed', errorMessage(e)))}>
            Download template
          </Button>
          <p className="mt-3 text-xs text-stone-500">Files made with the old bulk-upload template are not accepted: it set stock numbers directly.</p>
        </Card>
      </div>
    </>
  );
}
