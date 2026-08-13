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

import { useRef, useState, type ChangeEvent, type FormEvent } from "react";

import { importTransactionsCsv, recordTransaction } from "@/lib/session";

const CSV_COLUMNS_HINT =
  "symbol,transaction_type,quantity,price,transaction_date,fees";

export function RecordTransactionForm({ onRecorded }: { onRecorded: () => void }) {
  const [symbol, setSymbol] = useState("");
  const [transactionType, setTransactionType] = useState<"buy" | "sell">("buy");
  const [quantity, setQuantity] = useState("");
  const [price, setPrice] = useState("");
  const [transactionDate, setTransactionDate] = useState("");
  const [fees, setFees] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [importing, setImporting] = useState(false);
  const [importedCount, setImportedCount] = useState<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);

    const parsedQuantity = Number(quantity);
    const parsedPrice = Number(price);
    if (!symbol.trim()) {
      setFormError("Enter a company symbol.");
      return;
    }
    if (!Number.isFinite(parsedQuantity) || parsedQuantity <= 0) {
      setFormError("Quantity must be a positive number.");
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError("Price can't be negative.");
      return;
    }
    if (!transactionDate) {
      setFormError("Choose a transaction date.");
      return;
    }
    const parsedFees = fees.trim() ? Number(fees) : null;
    if (parsedFees !== null && (isNaN(parsedFees) || parsedFees < 0)) {
      setFormError("Fees cannot be negative.");
      return;
    }

    setSubmitting(true);
    try {
      await recordTransaction({
        symbol: symbol.trim().toUpperCase(),
        transaction_type: transactionType,
        quantity: parsedQuantity,
        price: parsedPrice,
        transaction_date: transactionDate,
        fees: parsedFees,
      });
      setSymbol("");
      setQuantity("");
      setPrice("");
      setTransactionDate("");
      setFees("");
      onRecorded();
    } catch (caught) {
      // The server's own reason -- "Unknown symbol: 'ZZZ'" is actionable,
      // a generic "couldn't save" isn't.
      setFormError(caught instanceof Error ? caught.message : "Couldn't record that transaction.");
    }
    setSubmitting(false);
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
      <form onSubmit={handleSubmit} className="flex flex-col gap-4" noValidate>
        {formError ? (
          <p
            role="alert"
            className="rounded-md border-l-4 border-loss bg-surface px-4 py-3 text-body text-text-primary"
          >
            {formError}
          </p>
        ) : null}

        <div className="flex flex-wrap items-end gap-3">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="txn-symbol" className="text-label uppercase text-text-secondary">
              Symbol
            </label>
            <input
              id="txn-symbol"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="TCS"
              className="w-32 rounded-md border border-border bg-surface px-3 py-2 text-body uppercase text-text-primary focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-label uppercase text-text-secondary">Type</span>
            <div className="flex gap-3 py-2">
              <label className="flex items-center gap-2 text-body text-text-primary">
                <input
                  type="radio"
                  name="txn-type"
                  checked={transactionType === "buy"}
                  onChange={() => setTransactionType("buy")}
                />
                Buy
              </label>
              <label className="flex items-center gap-2 text-body text-text-primary">
                <input
                  type="radio"
                  name="txn-type"
                  checked={transactionType === "sell"}
                  onChange={() => setTransactionType("sell")}
                />
                Sell
              </label>
            </div>
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="txn-quantity" className="text-label uppercase text-text-secondary">
              Quantity
            </label>
            <input
              id="txn-quantity"
              type="number"
              min={0}
              step="any"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              className="w-28 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="txn-price" className="text-label uppercase text-text-secondary">
              Price
            </label>
            <input
              id="txn-price"
              type="number"
              min={0}
              step="any"
              value={price}
              onChange={(e) => setPrice(e.target.value)}
              className="w-28 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="txn-date" className="text-label uppercase text-text-secondary">
              Date
            </label>
            <input
              id="txn-date"
              type="date"
              value={transactionDate}
              onChange={(e) => setTransactionDate(e.target.value)}
              className="rounded-md border border-border bg-surface px-3 py-2 text-body text-text-primary focus:border-accent focus:outline-none"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="txn-fees" className="text-label uppercase text-text-secondary">
              Fees (optional)
            </label>
            <input
              id="txn-fees"
              type="number"
              min={0}
              step="any"
              value={fees}
              onChange={(e) => setFees(e.target.value)}
              className="w-24 rounded-md border border-border bg-surface px-3 py-2 text-body tabular-nums text-text-primary focus:border-accent focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="rounded-md bg-accent px-4 py-2.5 text-body font-medium text-[color:theme(colors.base)] transition-opacity hover:opacity-90 disabled:opacity-60"
          >
            {submitting ? "Adding…" : "Add transaction"}
          </button>
        </div>
      </form>

      <div className="flex flex-col gap-2 border-t border-border pt-4">
        <label htmlFor="txn-csv" className="text-label uppercase text-text-secondary">
          Or import a CSV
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
  );
}
