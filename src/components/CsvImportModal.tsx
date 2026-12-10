import { FileSpreadsheet, RotateCcw, Upload, X } from 'lucide-react';
import { useRef, useState } from 'react';
import type { SaleRecord } from '../types/sales';
import { parseSalesCsv } from '../utils/csvParser';

interface CsvImportModalProps {
  isOpen: boolean;
  isCustomDataset: boolean;
  datasetName: string;
  onClose: () => void;
  onImport: (records: SaleRecord[], fileName: string) => void;
  onRestoreDefault: () => void;
}

export function CsvImportModal({
  isOpen,
  isCustomDataset,
  datasetName,
  onClose,
  onImport,
  onRestoreDefault,
}: CsvImportModalProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);

  if (!isOpen) return null;

  const processFile = async (file: File) => {
    setError(null);
    try {
      const text = await file.text();
      const { records, errors } = parseSalesCsv(text);
      if (records.length === 0) {
        setError(errors[0] ?? 'No valid rows found. Check that columns match Order Number, Product, Price, Date, Payment Method.');
        return;
      }
      onImport(records, file.name);
      onClose();
    } catch {
      setError('Unable to read the selected file.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-csv-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-[1px]"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-lg border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-800 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="import-csv-title"
              className="font-display text-lg font-semibold text-slate-900 dark:text-white"
            >
              Import Sales CSV
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Active dataset: <span className="font-mono text-slate-700 dark:text-slate-200">{datasetName}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            const file = e.dataTransfer.files?.[0];
            if (file) void processFile(file);
          }}
          className={`mt-5 flex flex-col items-center justify-center rounded-lg border border-dashed px-6 py-8 text-center transition-colors ${
            dragging
              ? 'border-blue-600 bg-blue-50/50 dark:bg-blue-950/30'
              : 'border-slate-300 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-950/40'
          }`}
        >
          <FileSpreadsheet className="h-8 w-8 text-slate-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-medium text-slate-800 dark:text-slate-200">
            Drop a CSV file here, or browse from your device
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Expected columns: Order Number, Product, Price, Date (YYYY-MM-DD), Payment Method
          </p>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,text/csv,text/plain"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void processFile(file);
            }}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="mt-4 inline-flex items-center gap-2 whitespace-nowrap rounded-md bg-blue-700 px-4 py-2 text-xs font-medium text-white hover:bg-blue-800"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            Choose CSV File
          </button>
        </div>

        {error && (
          <p className="mt-3 rounded-md border border-red-200 bg-red-50 px-3 py-2 text-xs text-red-700 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 dark:border-slate-800">
          {isCustomDataset ? (
            <button
              type="button"
              onClick={() => {
                onRestoreDefault();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-700 hover:underline dark:text-blue-400"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              Restore Original Sales Dataset
            </button>
          ) : (
            <span className="text-xs text-slate-400">Using attached sales dataset</span>
          )}
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-200 px-4 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
