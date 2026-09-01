"use client";

/**
 * Add to the transaction ledger -- BUILD_PLAN.md Prompt 10. Two ways in,
 * one destination: a single manual entry, or a bulk CSV import for
 * someone with an existing portfolio to bring in at once.
 *
 * The CSV import is all-or-nothing on the backend
 * (app/services/portfolio.py::import_transactions_csv) -- every row is
 * validated before anything is written, so a bad row anywhere in the
 * file means nothing landed, not a partial import to reconcile later.
 * The full error list is shown so the file can be fixed once rather than
 * discovered one row at a time.
 */

import { useRef, useState, type ChangeEvent } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";

import { importTransactionsCsv, recordTransaction } from "@/lib/session";
import { CasAutoImporterModal } from "@/components/portfolio/CasAutoImporterModal";
import { Sparkles, UploadCloud } from "lucide-react";

const transactionSchema = z.object({
  symbol: z.string().min(1, "Enter a symbol").transform(val => val.trim().toUpperCase()),
  transactionType: z.enum(["buy", "sell"]),
  quantity: z.coerce.number().positive("Quantity must be positive"),
  price: z.coerce.number().min(0, "Price can't be negative"),
  transactionDate: z.string().min(1, "Choose a date"),
  fees: z.string().optional().transform(val => (val && val.trim() ? Number(val) : null)).refine(val => val === null || val >= 0, "Fees cannot be negative"),
});

type TransactionFormData = z.infer<typeof transactionSchema>;

const CSV_COLUMNS_HINT =
  "symbol,transaction_type,quantity,price,transaction_date,fees";

export function RecordTransactionForm({ onRecorded }: { onRecorded: () => void }) {
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(transactionSchema),
    defaultValues: {
      symbol: "",
      transactionType: "buy" as const,
      quantity: "",
      price: "",
      transactionDate: "",
      fees: "",
    },
  });

  const [formError, setFormError] = useState<string | null>(null);

  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const [isCasModalOpen, setIsCasModalOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function onSubmit(data: TransactionFormData) {
    setFormError(null);

    try {
      await recordTransaction({
        symbol: data.symbol,
        transaction_type: data.transactionType,
        quantity: data.quantity,
        price: data.price,
        transaction_date: data.transactionDate,
        fees: data.fees as number | null,
      });
      reset();
      onRecorded();
    } catch (caught) {
      setFormError(caught instanceof Error ? caught.message : "Couldn't record that transaction.");
    }
  }

  async function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;

    setImportErrors([]);
    setImportedCount(null);
    setImporting(true);
    try {
      const text = await file.text();
      const result = await importTransactionsCsv(text);
      if (result.errors.length > 0) {
        setImportErrors(result.errors);
      } else {
        setImportedCount(result.imported);
        onRecorded();
      }
    } catch (caught) {
      setImportErrors([
        caught instanceof Error ? caught.message : "Couldn't import that file.",
      ]);
    }
    setImporting(false);
    // Cleared so re-selecting the same filename (after fixing it) fires
    // a change event -- the browser doesn't fire one for an unchanged path.
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        {formError ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {formError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5 relative">
            <label htmlFor="txn-symbol" className="text-label uppercase text-text-secondary">
              Symbol
            </label>
            <input
              id="txn-symbol"
              {...register("symbol")}
              placeholder="TCS"
              className={`w-32 rounded-md border bg-surface px-3 py-2 text-body uppercase text-text-primary focus:border-accent focus:outline-none ${errors.symbol ? 'border-loss' : 'border-border'}`}
            />
            {errors.symbol && <span className="absolute -bottom-5 left-0 text-xs text-loss w-max">{errors.symbol.message}</span>}
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-label uppercase text-text-secondary">Type</span>
            <div className="flex gap-3 py-2">
              <label className="flex items-center gap-2 text-body text-text-primary">
                <input
                  type="radio"
                  value="buy"
                  {...register("transactionType")}
                />
                Buy
              </label>
              <label className="flex items-center gap-2 text-body text-text-primary">
                <input
                  type="radio"
                  value="sell"
                  {...register("transactionType")}
                />
                Sell
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-1.5 relative">
            <label htmlFor="txn-quantity" className="text-label uppercase text-text-secondary">
              Quantity
            </label>
            <input
              id="txn-quantity"
              type="number"
              min={0}
              step="any"
              {...register("quantity")}
              className={`w-28 rounded-md border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none ${errors.quantity ? 'border-loss' : 'border-border'}`}
            />
            {errors.quantity && <span className="absolute -bottom-5 left-0 text-xs text-loss w-max">{errors.quantity.message}</span>}
          </div>

          <div className="flex flex-col gap-1.5 relative">
            <label htmlFor="txn-price" className="text-label uppercase text-text-secondary">
              Price
            </label>
            <input
              id="txn-price"
              type="number"
              min={0}
              step="any"
              {...register("price")}
              className={`w-28 rounded-md border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none ${errors.price ? 'border-loss' : 'border-border'}`}
            />
            {errors.price && <span className="absolute -bottom-5 left-0 text-xs text-loss w-max">{errors.price.message}</span>}
          </div>

          <div className="flex flex-col gap-1.5 relative">
            <label htmlFor="txn-date" className="text-label uppercase text-text-secondary">
              Date
            </label>
            <input
              id="txn-date"
              type="date"
              {...register("transactionDate")}
              className={`rounded-md border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none ${errors.transactionDate ? 'border-loss' : 'border-border'}`}
            />
            {errors.transactionDate && <span className="absolute -bottom-5 left-0 text-xs text-loss w-max">{errors.transactionDate.message}</span>}
          </div>

          <div className="flex flex-col gap-1.5 relative">
            <label htmlFor="txn-fees" className="text-label uppercase text-text-secondary">
              Fees (optional)
            </label>
            <input
              id="txn-fees"
              type="number"
              min={0}
              step="any"
              {...register("fees")}
              className={`w-24 rounded-md border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none ${errors.fees ? 'border-loss' : 'border-border'}`}
            />
            {errors.fees && <span className="absolute -bottom-5 left-0 text-xs text-loss w-max">{errors.fees.message}</span>}
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-md bg-accent px-4 py-2.5 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {isSubmitting ? "Adding…" : "Add transaction"}
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-3 border-t border-border pt-4">
        {/* 1-Click CAS Auto-Importer Trigger */}
        <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-xl border border-accent/30 bg-accent/5">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-accent" />
              <span className="text-xs font-bold text-text-primary">
                1-Click CAMS / CDSL / Broker CAS Auto-Importer
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-gain/15 text-gain-strong border border-gain/30">
                100% In-Memory Privacy
              </span>
            </div>
            <p className="text-[11px] text-text-secondary mt-0.5">
              Auto-detect and parse mutual fund folios, demat equity statements, and tradebooks with zero cloud upload.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setIsCasModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-accent text-accent-contrast text-xs font-bold shadow-xs hover:opacity-90 transition-opacity press-scale"
          >
            <UploadCloud className="w-3.5 h-3.5" /> Launch CAS Importer
          </button>
        </div>

        {/* Fallback Manual CSV Upload */}
        <div className="flex flex-col gap-2 pt-2">
          <label htmlFor="txn-csv" className="text-label uppercase text-text-secondary">
            Or upload a custom CSV ledger
          </label>
          <input
            ref={fileInputRef}
            id="txn-csv"
            type="file"
            accept=".csv,text/csv"
            onChange={handleFileChange}
            disabled={importing}
            className="text-body text-text-primary file:mr-3 file:rounded-md file:border file:border-border file:bg-surface file:px-3 file:py-1.5 file:text-body file:text-text-primary"
          />
          <p className="text-label text-text-secondary">
            Columns: {CSV_COLUMNS_HINT}. All rows must be valid or nothing is
            imported.
          </p>
          {importing ? <p className="text-body text-text-secondary">Importing…</p> : null}
          {importedCount !== null ? (
            <p className="text-body text-gain">
              Imported {importedCount} transaction{importedCount === 1 ? "" : "s"}.
            </p>
          ) : null}
          {importErrors.length > 0 ? (
            <div
              role="alert"
              className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
            >
              <p className="mb-1">Nothing was imported. Fix these and try again:</p>
              <ul className="list-disc pl-5">
                {importErrors.map((error, index) => (
                  <li key={index}>{error}</li>
                ))}
              </ul>
            </div>
          ) : null}
        </div>
      </div>

      {/* CAS Auto-Importer Modal */}
      <CasAutoImporterModal
        isOpen={isCasModalOpen}
        onClose={() => setIsCasModalOpen(false)}
        onImportComplete={() => {
          setIsCasModalOpen(false);
          onRecorded();
        }}
      />
    </div>
  );
}
