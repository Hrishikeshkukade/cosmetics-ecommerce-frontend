import { useRef, useState, type DragEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Download, FileSpreadsheet, UploadCloud, X } from 'lucide-react';
import { adminApi } from '@/api/endpoints';
import { errorMessage } from '@/lib/http';
import { useToast } from '@/lib/toast';
import { cn } from '@/lib/cn';
import { Button } from '@/components/ui/Button';
import { Card, CardHeader, PageHeader } from '@/components/ui/Display';
import { FormAlert } from '@/components/ui/Form';

const MAX_MB = 10;

export default function BulkUploadPage() {
  const queryClient = useQueryClient();
  const toast = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  const upload = useMutation({
    mutationFn: (f: File) => adminApi.uploadProducts(f),
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['products'] });
      queryClient.invalidateQueries({ queryKey: ['admin'] });
      setFile(null);
      toast.success('Upload finished', `${result.successCount} added, ${result.errorCount} skipped.`);
    },
  });

  const choose = (f: File | undefined) => {
    setProblem(null);
    upload.reset();
    if (!f) return;
    if (!f.name.toLowerCase().endsWith('.xlsx')) return setProblem('Choose an Excel file (.xlsx). Older .xls files must be saved as .xlsx first.');
    if (f.size > MAX_MB * 1024 * 1024) return setProblem(`The file is larger than ${MAX_MB} MB.`);
    setFile(f);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    choose(e.dataTransfer.files[0]);
  };

  const result = upload.data;

  return (
    <>
      <PageHeader title="Bulk upload" description="Add many products at once from an Excel sheet (up to 5,000 rows)." />
      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          <Card className="p-5">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={onDrop}
              className={cn('flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-6 py-12 text-center transition-colors', dragging ? 'border-brand-500 bg-brand-50' : 'border-stone-300')}
            >
              <UploadCloud className="size-10 text-brand-600" />
              <p className="mt-4 font-semibold">Drag your Excel file here</p>
              <p className="mt-1 text-sm text-stone-500">or</p>
              <Button variant="outline" className="mt-3" onClick={() => inputRef.current?.click()}>Choose file</Button>
              <input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" className="hidden" onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ''; }} />
            </div>

            {problem && <div className="mt-4"><FormAlert>{problem}</FormAlert></div>}
            {upload.isError && <div className="mt-4"><FormAlert>{errorMessage(upload.error, 'Upload failed.')}</FormAlert></div>}

            {file && (
              <div className="mt-4 flex items-center gap-3 rounded-xl border border-stone-200 p-3">
                <FileSpreadsheet className="size-8 text-emerald-600" />
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{file.name}</p>
                  <p className="text-xs text-stone-500">{(file.size / 1024).toFixed(0)} KB</p>
                </div>
                <button type="button" onClick={() => setFile(null)} className="rounded-lg p-2 text-stone-400 hover:bg-stone-100" aria-label="Remove file"><X className="size-4" /></button>
                <Button loading={upload.isPending} onClick={() => upload.mutate(file)}>Upload</Button>
              </div>
            )}
          </Card>

          {result && (
            <Card>
              <CardHeader title="Upload result" />
              <div className="grid gap-4 p-5 sm:grid-cols-3">
                <div className="rounded-xl bg-stone-50 p-4"><p className="text-sm text-stone-500">Rows read</p><p className="text-2xl font-bold">{String(result.totalRows ?? result.successCount + result.errorCount)}</p></div>
                <div className="rounded-xl bg-emerald-50 p-4"><p className="flex items-center gap-1 text-sm text-emerald-700"><CheckCircle2 className="size-4" />Added</p><p className="text-2xl font-bold text-emerald-800">{result.successCount}</p></div>
                <div className="rounded-xl bg-red-50 p-4"><p className="flex items-center gap-1 text-sm text-red-700"><AlertTriangle className="size-4" />Skipped</p><p className="text-2xl font-bold text-red-800">{result.errorCount}</p></div>
              </div>
              {result.errors.length > 0 && (
                <div className="border-t border-stone-100 p-5">
                  <p className="mb-2 text-sm font-semibold">Rows that were skipped — fix them in the sheet and upload just those rows again:</p>
                  <ul className="max-h-72 space-y-1 overflow-y-auto rounded-lg bg-red-50/60 p-3 font-mono text-xs text-red-800">
                    {result.errors.map((e, i) => <li key={i}>{e}</li>)}
                  </ul>
                </div>
              )}
            </Card>
          )}
        </div>

        <Card className="h-fit p-5">
          <h2 className="font-semibold">How it works</h2>
          <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm text-stone-600">
            <li>Download the template and fill one product per row.</li>
            <li>Category and brand names must match ones you have already added (capital letters do not matter).</li>
            <li>Upload the file. Good rows are added even if some rows have problems.</li>
          </ol>
          <Button
            variant="secondary"
            className="mt-5 w-full"
            icon={<Download className="size-4" />}
            onClick={() => adminApi.downloadTemplate().catch((e) => toast.error('Download failed', errorMessage(e)))}
          >
            Download template
          </Button>
        </Card>
      </div>
    </>
  );
}
