import { useRef, useState, type ChangeEvent } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RotateCcw,
  Upload,
  X,
} from 'lucide-react';
import type { GrievanceRecord } from '../types/grievance';
import {
  buildSampleCsvTemplate,
  parseGrievancePayload,
  triggerFileDownload,
} from '../utils/dataParser';

interface UploadModalProps {
  isOpen: boolean;
  isCustomDataset: boolean;
  currentCount: number;
  onClose: () => void;
  onImportRecords: (records: GrievanceRecord[], sourceName: string) => void;
  onResetToSample: () => void;
}

export function UploadModal({
  isOpen,
  isCustomDataset,
  currentCount,
  onClose,
  onImportRecords,
  onResetToSample,
}: UploadModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [rawText, setRawText] = useState('');
  const [fileName, setFileName] = useState('pasted-data.csv');
  const [errors, setErrors] = useState<string[]>([]);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [previewCount, setPreviewCount] = useState<number | null>(null);

  if (!isOpen) return null;

  const validateAndImport = (content: string, name: string) => {
    const result = parseGrievancePayload(content, name);
    setErrors(result.errors);
    setWarnings(result.warnings);

    if (result.errors.length === 0 && result.records.length > 0) {
      setPreviewCount(result.records.length);
      onImportRecords(result.records, name);
      onClose();
    } else {
      setPreviewCount(result.records.length);
    }
  };

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const text = await file.text();
    setRawText(text);
    validateAndImport(text, file.name);
  };

  const handleDownloadTemplate = () => {
    const csv = buildSampleCsvTemplate();
    triggerFileDownload(csv, 'rootcause-gov-template.csv');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Upload Grievance Data"
    >
      <div className="bg-white border border-slate-200 rounded-2xl shadow-xl max-w-2xl w-full overflow-hidden">
        <div className="px-6 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-slate-900 flex items-center gap-2">
              <FileSpreadsheet className="w-4 h-4 text-indigo-600" />
              Upload Grievance Data (CSV / JSON)
            </h2>
            <p className="text-xs text-slate-500">
              Currently analyzing <strong className="font-mono">{currentCount}</strong> records{' '}
              ({isCustomDataset ? 'Custom Dataset' : 'Built-in Municipal Seed Dataset'}).
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close upload modal"
            className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
          <div className="flex flex-wrap items-center justify-between gap-2 bg-indigo-50/60 border border-indigo-200 rounded-xl p-3 text-xs text-slate-700">
            <div>
              Required columns: <code className="font-mono text-indigo-800">id, createdAt, department, ward, category</code>.
              Optional: <code className="font-mono text-indigo-800">assetOrLocationId, contractorId, reopenedCount, status, slaHours, resolvedHours</code>.
            </div>
            <button
              type="button"
              onClick={handleDownloadTemplate}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-white border border-indigo-200 text-indigo-700 font-semibold hover:bg-indigo-50 cursor-pointer shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Download Sample CSV
            </button>
          </div>

          {/* File Picker */}
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.json,text/csv,application/json"
              onChange={handleFileChange}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-800 cursor-pointer"
            >
              <Upload className="w-4 h-4 text-indigo-600" />
              Choose CSV or JSON File
            </button>
            <span className="text-xs text-slate-500">or paste raw CSV / JSON below</span>
          </div>

          <div>
            <label htmlFor="raw-grievance-input" className="sr-only">
              Paste CSV or JSON grievance payload
            </label>
            <textarea
              id="raw-grievance-input"
              rows={6}
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (errors.length > 0) setErrors([]);
              }}
              placeholder="Paste CSV lines (with header row) or a JSON array of grievance objects..."
              className="w-full rounded-xl border border-slate-300 p-3 font-mono text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          {/* Validation Errors */}
          {errors.length > 0 && (
            <div className="bg-rose-50 border border-rose-200 rounded-xl p-3.5 space-y-1.5">
              <div className="text-xs font-semibold text-rose-800 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" />
                Schema Validation Failed ({errors.length} issue{errors.length > 1 ? 's' : ''})
              </div>
              <ul className="list-disc list-inside text-xs text-rose-700 space-y-1 break-words">
                {errors.map((err, i) => (
                  <li key={i} className="break-words">{err}</li>
                ))}
              </ul>
              {previewCount !== null && previewCount > 0 && (
                <p className="text-[11px] text-rose-600 pt-1">
                  Fix malformed rows before importing ({previewCount} valid rows found).
                </p>
              )}
            </div>
          )}

          {/* Warnings */}
          {warnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-1">
              <div className="text-xs font-semibold text-amber-800">Normalization Notes</div>
              <ul className="list-disc list-inside text-xs text-amber-700">
                {warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onResetToSample();
              setErrors([]);
              setWarnings([]);
              setRawText('');
              onClose();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-100 text-xs font-semibold text-slate-700 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Load Sample Dataset (230 records)
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-200/70 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => validateAndImport(rawText, fileName)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold cursor-pointer"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Validate &amp; Analyze
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
