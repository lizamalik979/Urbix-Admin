'use client';

import React, { useCallback, useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react';
import { toast } from 'react-toastify';
import {
  CheckCircle2,
  ChevronRight,
  Download,
  FileDown,
  FileSpreadsheet,
  ListChecks,
  RefreshCw,
  UploadCloud,
} from 'lucide-react';
import { Badge, Button, Callout, Modal } from '../ui';
import { downloadCsv } from '../../lib/csv';
import {
  MAX_IMPORT_ROWS,
  changeCount,
  checkImportFile,
  plural,
  rowErrorsCsv,
  rowsLabel,
  type ImportReport,
} from '../../lib/productCsv';
import {
  describeCsvFailure,
  downloadProductCsv,
  uploadProductCsv,
  type ImportFailure,
} from '../../lib/productCsvApi';

export interface ProductImportModalProps {
  isOpen: boolean;
  onClose: () => void;
  backendUrl: string;
  token: string;
  /** Called after products were written, so the page can reload its list. */
  onImported?: (report: ImportReport) => void;
}

/**
 * pick → checking (dry run) → review → importing → done.
 * A failed check or import goes to `problem`; the file was not imported either way (the API is all or nothing).
 */
type Phase =
  | { kind: 'pick' }
  | { kind: 'checking' }
  | { kind: 'review'; report: ImportReport }
  | { kind: 'importing'; report: ImportReport }
  | { kind: 'done'; report: ImportReport; message: string }
  | { kind: 'problem'; failure: ImportFailure; during: 'check' | 'import' };

const formatBytes = (bytes: number): string =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${(bytes / 1024).toFixed(1)} KB` : `${(bytes / 1024 / 1024).toFixed(2)} MB`;

const STALE_HINT = /changed after this file was exported/i;
const CATEGORY_HINT = /categor/i;

export default function ProductImportModal({ isOpen, onClose, backendUrl, token, onImported }: ProductImportModalProps) {
  const [phase, setPhase] = useState<Phase>({ kind: 'pick' });
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState<string | null>(null);
  const [createCategories, setCreateCategories] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [templateLoading, setTemplateLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  // Only the latest check may update the screen (the admin can change the file or the option mid-check)
  const requestId = useRef(0);

  useEffect(() => {
    if (!isOpen) return;
    requestId.current += 1;
    setPhase({ kind: 'pick' });
    setFile(null);
    setFileError(null);
    setCreateCategories(false);
    setDragging(false);
  }, [isOpen]);

  const busy = phase.kind === 'checking' || phase.kind === 'importing';

  const check = useCallback(
    async (target: File, withCategories: boolean) => {
      const id = ++requestId.current;
      setPhase({ kind: 'checking' });
      try {
        const { report } = await uploadProductCsv(backendUrl, token, target, { dryRun: true, createCategories: withCategories });
        if (id === requestId.current) setPhase({ kind: 'review', report });
      } catch (err) {
        const failure = await describeCsvFailure(err, 'Could not check the file');
        if (id === requestId.current) setPhase({ kind: 'problem', failure, during: 'check' });
      }
    },
    [backendUrl, token],
  );

  const chooseFile = (picked: File | undefined) => {
    if (!picked || busy) return;
    const problem = checkImportFile(picked);
    if (problem) {
      // Back to the drop zone, which shows why
      requestId.current += 1;
      setFile(null);
      setFileError(problem);
      setPhase({ kind: 'pick' });
      return;
    }
    setFileError(null);
    setFile(picked);
    void check(picked, createCategories);
  };

  const toggleCreateCategories = (value: boolean) => {
    setCreateCategories(value);
    if (file && !busy && phase.kind !== 'done') void check(file, value);
  };

  const runImport = async (report: ImportReport) => {
    if (!file) return;
    const id = ++requestId.current;
    setPhase({ kind: 'importing', report });
    try {
      const result = await uploadProductCsv(backendUrl, token, file, { dryRun: false, createCategories });
      if (id !== requestId.current) return;
      setPhase({ kind: 'done', report: result.report, message: result.message });
      onImported?.(result.report);
      toast.success(result.message || 'Products imported');
    } catch (err) {
      const failure = await describeCsvFailure(err, 'The import failed; nothing was saved');
      if (id === requestId.current) setPhase({ kind: 'problem', failure, during: 'import' });
    }
  };

  const downloadTemplate = async () => {
    setTemplateLoading(true);
    try {
      await downloadProductCsv(backendUrl, token, 'bulk-template');
    } catch (err) {
      toast.error((await describeCsvFailure(err, 'Could not download the template')).message);
    } finally {
      setTemplateLoading(false);
    }
  };

  const openPicker = () => {
    if (inputRef.current) inputRef.current.value = '';
    inputRef.current?.click();
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragging(false);
    chooseFile(e.dataTransfer.files?.[0]);
  };

  const close = () => {
    if (!busy) onClose();
  };

  const hiddenInput = (
    <input
      ref={inputRef}
      type="file"
      accept=".csv,text/csv"
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(e) => chooseFile(e.target.files?.[0])}
    />
  );

  const categoriesOption = (
    <label className="flex items-start gap-3 rounded-xl border border-border px-4 py-3 cursor-pointer hover:bg-canvas transition-colors has-[:disabled]:opacity-60 has-[:disabled]:cursor-not-allowed">
      <input
        type="checkbox"
        className="w-4 h-4 mt-0.5 cursor-pointer accent-[var(--color-primary)]"
        checked={createCategories}
        disabled={busy}
        onChange={(e) => toggleCreateCategories(e.target.checked)}
      />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-ink">Create categories that don&apos;t exist yet</span>
        <span className="block text-xs text-ink-muted mt-0.5">
          Off: a row with an unknown category is reported as a problem, which catches typos.
        </span>
      </span>
    </label>
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={close}
      maxWidth="max-w-2xl"
      title="Import products"
      subtitle="Add new products or update existing ones from a CSV. Nothing is saved until you confirm."
    >
      {hiddenInput}

      {phase.kind === 'pick' ? (
        <div className="space-y-5">
          <ol className="grid sm:grid-cols-3 gap-3">
            <Step n={1} title="Get a file">
              Download the template for new products, or use <b className="font-semibold text-ink-secondary">Export</b> on the Products page to edit the ones you have.
            </Step>
            <Step n={2} title="One row per variant">
              Rows with the same <code className="text-[11px]">handle</code> become one product. Separate lists with <code>|</code>.
            </Step>
            <Step n={3} title="Check, then import">
              We check every row first and show you what will change.
            </Step>
          </ol>

          <div
            onDragEnter={(e) => { e.preventDefault(); setDragging(true); }}
            onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDragging(false);
            }}
            onDrop={onDrop}
            className={`rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
              dragging ? 'border-primary bg-primary-50 dark:bg-primary/10' : 'border-border bg-canvas hover:border-primary/40'
            }`}
          >
            <span className="mx-auto mb-3 flex w-12 h-12 items-center justify-center rounded-xl bg-sand text-primary dark:bg-primary/20 dark:text-primary-300">
              <UploadCloud className="w-6 h-6" />
            </span>
            <p className="text-h4">{dragging ? 'Drop to check the file' : 'Drop your CSV here'}</p>
            <p className="text-sm text-ink-muted mt-1">
              or{' '}
              <button type="button" onClick={openPicker} className="font-semibold text-primary dark:text-primary-300 underline underline-offset-2 cursor-pointer">
                browse your computer
              </button>
            </p>
            <p className="text-xs text-ink-faint mt-3">CSV UTF-8 · up to 2 MB and {MAX_IMPORT_ROWS.toLocaleString('en-IN')} rows</p>
          </div>

          {fileError && (
            <Callout tone="danger" title="That file can't be imported">
              {fileError}
            </Callout>
          )}

          {categoriesOption}

          <Footer>
            <Button variant="ghost" size="md" icon={<FileDown className="w-4 h-4" />} loading={templateLoading} onClick={downloadTemplate}>
              Download template
            </Button>
            <Button variant="secondary" size="md" onClick={close}>
              Cancel
            </Button>
          </Footer>
        </div>
      ) : (
        <div className="space-y-5">
          {file && (
            <FileChip
              file={file}
              rows={'report' in phase ? phase.report.rows : null}
              onChange={phase.kind === 'done' || busy ? undefined : openPicker}
            />
          )}

          {phase.kind === 'checking' && (
            <div className="flex flex-col items-center justify-center gap-3 py-12 text-center">
              <span className="w-8 h-8 border-[3px] border-primary border-t-transparent rounded-full animate-spin" />
              <p className="text-h4">Checking every row…</p>
              <p className="text-sm text-ink-muted">Nothing is saved yet.</p>
            </div>
          )}

          {(phase.kind === 'review' || phase.kind === 'importing') && (
            <>
              <ReportSummary report={phase.report} />
              {categoriesOption}
              <Footer>
                <span />
                <div className="flex gap-2">
                  <Button variant="secondary" size="md" onClick={close} disabled={busy}>
                    Cancel
                  </Button>
                  <Button
                    variant="primary"
                    size="md"
                    loading={phase.kind === 'importing'}
                    disabled={changeCount(phase.report) === 0}
                    onClick={() => runImport(phase.report)}
                  >
                    {phase.kind === 'importing'
                      ? 'Importing…'
                      : changeCount(phase.report) === 0
                        ? 'Nothing to import'
                        : `Import ${plural(changeCount(phase.report), 'product')}`}
                  </Button>
                </div>
              </Footer>
            </>
          )}

          {phase.kind === 'problem' && (
            <ProblemView
              failure={phase.failure}
              during={phase.during}
              createCategories={createCategories}
              categoriesOption={phase.during === 'check' ? categoriesOption : null}
              footer={
                <Footer>
                  {phase.failure.errors.length > 0 ? (
                    <Button
                      variant="ghost"
                      size="md"
                      icon={<Download className="w-4 h-4" />}
                      onClick={() => downloadCsv(`import-problems-${new Date().toISOString().slice(0, 10)}.csv`, rowErrorsCsv(phase.failure.errors))}
                    >
                      Download problem list
                    </Button>
                  ) : (
                    <span />
                  )}
                  <div className="flex gap-2">
                    {file && phase.failure.errors.length === 0 && (
                      <Button variant="secondary" size="md" icon={<RefreshCw className="w-4 h-4" />} onClick={() => check(file, createCategories)}>
                        Try again
                      </Button>
                    )}
                    <Button variant="primary" size="md" onClick={openPicker}>
                      Choose another file
                    </Button>
                  </div>
                </Footer>
              }
            />
          )}

          {phase.kind === 'done' && (
            <>
              <div className="flex items-start gap-3">
                <span className="flex w-10 h-10 shrink-0 items-center justify-center rounded-xl bg-status-success-bg text-status-success dark:bg-status-success-deep dark:text-status-success-soft">
                  <CheckCircle2 className="w-5 h-5" />
                </span>
                <div>
                  <p className="text-h3">Import complete</p>
                  <p className="text-sm text-ink-muted mt-0.5">{phase.message}</p>
                </div>
              </div>
              <ReportSummary report={phase.report} />
              <Footer>
                <span />
                <Button variant="primary" size="md" onClick={close}>
                  Done
                </Button>
              </Footer>
            </>
          )}
        </div>
      )}
    </Modal>
  );
}

/* ───────────────────────── pieces ───────────────────────── */

function Footer({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-0 -mx-4 sm:-mx-6 -mb-4 sm:-mb-6 mt-6 px-4 sm:px-6 py-4 border-t border-border bg-surface flex flex-wrap items-center justify-between gap-2">
      {children}
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: ReactNode }) {
  return (
    <li className="rounded-xl border border-border px-4 py-3.5">
      <span className="flex items-center gap-2">
        <span className="flex w-5 h-5 items-center justify-center rounded-full bg-tertiary text-tertiary-foreground text-[11px] font-semibold dark:bg-neutral-50 dark:text-neutral-950">
          {n}
        </span>
        <span className="text-sm font-semibold text-ink">{title}</span>
      </span>
      <p className="text-xs text-ink-muted mt-1.5 leading-relaxed">{children}</p>
    </li>
  );
}

function FileChip({ file, rows, onChange }: { file: File; rows: number | null; onChange?: () => void }) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-canvas px-4 py-3">
      <FileSpreadsheet className="w-5 h-5 text-primary dark:text-primary-300 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-ink truncate">{file.name}</p>
        <p className="text-xs text-ink-muted">
          {formatBytes(file.size)}
          {rows !== null && ` · ${plural(rows, 'row')}`}
        </p>
      </div>
      {onChange && (
        <Button variant="ghost" size="sm" onClick={onChange}>
          Change
        </Button>
      )}
    </div>
  );
}

const tileTone = {
  success: 'text-status-success dark:text-status-success-soft',
  info: 'text-status-info dark:text-status-info-soft',
  warning: 'text-status-warning dark:text-status-warning-soft',
  muted: 'text-ink',
} as const;

function Tile({ value, label, tone }: { value: number; label: string; tone: keyof typeof tileTone }) {
  return (
    <div className="rounded-[20px] border border-border px-4 py-3">
      <p className={`font-heading text-2xl font-semibold tabular-nums leading-none ${value > 0 ? tileTone[tone] : 'text-ink-faint'}`}>{value}</p>
      <p className="text-xs text-ink-muted mt-1.5">{label}</p>
    </div>
  );
}

function ReportSummary({ report }: { report: ImportReport }) {
  const preview = report.dryRun;
  const placeholders = report.created.filter((p) => p.placeholderImages);
  const notes = report.created.filter((p) => p.note);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <Tile value={report.created.length} label={preview ? 'New products' : 'Created'} tone="success" />
        <Tile value={report.updated.length} label={preview ? 'To update' : 'Updated'} tone="info" />
        <Tile value={report.unchanged.length} label="Unchanged" tone="muted" />
        <Tile value={report.skipped.length} label="Skipped" tone="warning" />
      </div>

      {preview && changeCount(report) === 0 && (
        <Callout tone="info" title="This file doesn't change anything">
          Every product in it is already in the catalogue with the same details.
        </Callout>
      )}

      {report.categoriesCreated.length > 0 && (
        <Callout tone="info" title={`${report.categoriesCreated.length} new ${report.categoriesCreated.length === 1 ? 'category' : 'categories'}${preview ? ' will be created' : ' created'}`}>
          {report.categoriesCreated.join(', ')}
        </Callout>
      )}

      {placeholders.length > 0 && (
        <Callout tone="warning" title={`${plural(placeholders.length, 'new product')} without images`}>
          {preview ? 'They will get a placeholder image.' : 'They have a placeholder image.'} Add real photos from the product&apos;s edit page.
        </Callout>
      )}

      {notes.length > 0 && (
        <Callout tone="warning" title="Some product IDs weren't found">
          {plural(notes.length, 'row group')} had a productId this catalogue doesn&apos;t have (for example a file exported from another
          store), so {notes.length === 1 ? 'it' : 'they'} {preview ? 'will be created' : 'were created'} as new products.
        </Callout>
      )}

      <div className="rounded-xl border border-border divide-y divide-border overflow-hidden">
        <Group title={preview ? 'New products' : 'Created'} count={report.created.length} defaultOpen>
          {report.created.map((p) => (
            <ItemRow key={`c-${p.rows.join()}`} name={p.name} category={p.category} rows={p.rows}>
              <Badge variant="neutral" size="sm">{plural(p.variants, 'variant')}</Badge>
            </ItemRow>
          ))}
        </Group>
        <Group title={preview ? 'Updates' : 'Updated'} count={report.updated.length} defaultOpen>
          {report.updated.map((p) => (
            <ItemRow key={`u-${p.id}`} name={p.name} category={p.category} rows={p.rows}>
              {p.changes.map((c) => (
                <Badge key={c} variant="info" size="sm">{c}</Badge>
              ))}
            </ItemRow>
          ))}
        </Group>
        <Group title="Skipped" count={report.skipped.length} hint="New products whose name is already used in that category">
          {report.skipped.map((p) => (
            <ItemRow key={`s-${p.rows.join()}`} name={p.name} category={p.category} rows={p.rows}>
              <span className="text-xs text-ink-muted">{p.reason}</span>
            </ItemRow>
          ))}
        </Group>
        <Group title="Unchanged" count={report.unchanged.length}>
          {report.unchanged.map((p) => (
            <ItemRow key={`n-${p.id}`} name={p.name} category={p.category} rows={p.rows} />
          ))}
        </Group>
      </div>
    </div>
  );
}

function Group({ title, count, hint, defaultOpen, children }: { title: string; count: number; hint?: string; defaultOpen?: boolean; children: ReactNode }) {
  if (count === 0) return null;
  return (
    <details open={defaultOpen && count <= 25} className="group/details">
      <summary className="flex items-center gap-2 px-4 py-3 cursor-pointer list-none select-none hover:bg-canvas transition-colors [&::-webkit-details-marker]:hidden">
        <ChevronRight className="w-4 h-4 text-ink-muted transition-transform group-open/details:rotate-90" />
        <span className="text-sm font-semibold text-ink">{title}</span>
        <span className="text-xs text-ink-muted tabular-nums">{count}</span>
        {hint && <span className="hidden sm:inline text-xs text-ink-faint ml-auto">{hint}</span>}
      </summary>
      <ul className="max-h-64 overflow-y-auto divide-y divide-hairline border-t border-hairline">{children}</ul>
    </details>
  );
}

function ItemRow({ name, category, rows, children }: { name: string; category: string; rows: number[]; children?: ReactNode }) {
  return (
    <li className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 px-4 py-2.5">
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-ink truncate">{name}</p>
        <p className="text-xs text-ink-muted truncate">
          {category} · {rowsLabel(rows)}
        </p>
      </div>
      {children && <div className="flex flex-wrap gap-1 sm:justify-end">{children}</div>}
    </li>
  );
}

function ProblemView({
  failure,
  during,
  createCategories,
  categoriesOption,
  footer,
}: {
  failure: ImportFailure;
  during: 'check' | 'import';
  createCategories: boolean;
  categoriesOption: ReactNode;
  footer: ReactNode;
}) {
  const { errors } = failure;
  const stale = errors.some((e) => STALE_HINT.test(e.message)) || failure.status === 409;
  const categoryProblem = !createCategories && errors.some((e) => CATEGORY_HINT.test(e.message));

  return (
    <div className="space-y-5">
      <Callout
        tone="danger"
        title={errors.length > 0 ? `${plural(errors.length, 'problem')} found. Nothing was imported.` : during === 'import' ? 'The import failed. Nothing was saved.' : "The file couldn't be checked"}
      >
        {errors.length > 0
          ? 'Fix these rows in your spreadsheet, save it as CSV UTF-8, and upload it again. Row numbers count the header as row 1.'
          : failure.message}
      </Callout>

      {stale && (
        <Callout tone="warning" title="Some products changed after you exported">
          An order or another admin changed them since the file was made, so your copy is out of date. Export again, redo your edits to
          those products, and upload the new file.
        </Callout>
      )}

      {categoryProblem && (
        <Callout tone="info" title="Unknown categories?">
          If the categories are new and spelled the way you want, turn on the option below and the file is checked again.
        </Callout>
      )}

      {errors.length > 0 && (
        <div className="rounded-xl border border-border overflow-hidden">
          <div className="flex items-center gap-2 px-4 py-2.5 bg-canvas border-b border-border">
            <ListChecks className="w-4 h-4 text-ink-muted" />
            <span className="text-xs font-semibold uppercase tracking-wide text-ink-muted">Problems</span>
          </div>
          <ul className="max-h-80 overflow-y-auto divide-y divide-hairline">
            {errors.map((e, i) => (
              <li key={i} className="flex gap-3 px-4 py-2.5">
                <span className="shrink-0 whitespace-nowrap pt-0.5">
                  <Badge variant="danger" size="sm">{rowsLabel(e.rows)}</Badge>
                </span>
                <span className="min-w-0 text-sm">
                  {e.product && <span className="font-semibold text-ink">{e.product}: </span>}
                  <span className="text-ink-secondary break-words">{e.message}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {categoriesOption}
      {footer}
    </div>
  );
}
