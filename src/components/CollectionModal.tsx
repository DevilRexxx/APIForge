import { useState } from 'react';
import { Check, Copy, Download, FileJson, Upload, X } from 'lucide-react';
import type { Collection } from '../types/api';
import { exportCollectionToPostman, importCollectionFromJson } from '../lib/postman';

interface CollectionModalProps {
  open: boolean;
  onClose: () => void;
  collections: Collection[];
  onImportCollection: (col: Collection) => void;
}

export function CollectionModal({
  open,
  onClose,
  collections,
  onImportCollection,
}: CollectionModalProps) {
  const [mode, setMode] = useState<'import' | 'export'>('export');
  const [selectedColId, setSelectedColId] = useState<string>(collections[0]?.id ?? '');
  const [importText, setImportText] = useState('');
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const selectedCol =
    collections.find((c) => c.id === selectedColId) ?? collections[0];
  const exportedJson = selectedCol ? exportCollectionToPostman(selectedCol) : '';

  const handleDownload = () => {
    if (!selectedCol) return;
    const blob = new Blob([exportedJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedCol.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.postman_collection.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleCopyExport = async () => {
    try {
      await navigator.clipboard.writeText(exportedJson);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  const handleImportSubmit = () => {
    setError('');
    try {
      const col = importCollectionFromJson(importText);
      onImportCollection(col);
      setImportText('');
      onClose();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to parse JSON');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setImportText(String(reader.result ?? ''));
      setError('');
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-xl border border-slate-800 bg-[#0f131a] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b0e14]">
          <div className="flex items-center gap-2">
            <FileJson className="w-4 h-4 text-orange-400" />
            <h2 className="text-sm font-semibold text-slate-100">
              Collection Import / Export (Postman v2.1)
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-2 px-4 py-2.5 border-b border-slate-800 bg-[#0d1118]">
          <button
            type="button"
            onClick={() => setMode('export')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium ${
              mode === 'export'
                ? 'bg-orange-500 text-slate-950 font-semibold'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            Export Collection
          </button>
          <button
            type="button"
            onClick={() => setMode('import')}
            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium ${
              mode === 'import'
                ? 'bg-orange-500 text-slate-950 font-semibold'
                : 'bg-slate-800 text-slate-300 hover:text-white'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            Import Collection
          </button>
        </div>

        {mode === 'export' ? (
          <div className="flex-1 flex flex-col min-h-0 p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <select
                value={selectedCol?.id ?? ''}
                onChange={(e) => setSelectedColId(e.target.value)}
                className="px-3 py-1.5 rounded-lg bg-[#090b10] border border-slate-700 text-xs text-slate-100"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.requests.length} requests)
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyExport}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-200 border border-slate-700"
                >
                  {copied ? (
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  {copied ? 'Copied' : 'Copy JSON'}
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 text-xs font-semibold text-slate-950"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download .json
                </button>
              </div>
            </div>

            <pre className="flex-1 min-h-[220px] overflow-auto p-3 rounded-lg bg-[#090b10] border border-slate-800 font-mono text-[11px] text-slate-300 leading-5">
              {exportedJson}
            </pre>
          </div>
        ) : (
          <div className="flex-1 flex flex-col min-h-0 p-4 space-y-3">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="text-slate-400">
                Paste Postman Collection v2.1 JSON or upload a <code>.json</code> file:
              </span>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer">
                <Upload className="w-3.5 h-3.5 text-orange-400" />
                Choose File
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              value={importText}
              onChange={(e) => setImportText(e.target.value)}
              placeholder='{"info": {"name": "My API", "schema": "..."}, "item": [...]}'
              spellCheck={false}
              className="flex-1 min-h-[220px] p-3 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none font-mono text-xs text-slate-100 resize-none"
            />

            {error && <p className="text-xs text-rose-400 font-mono">{error}</p>}

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-3 py-1.5 rounded-lg bg-slate-800 text-xs text-slate-300 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={!importText.trim()}
                className="px-4 py-1.5 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-50 text-xs font-semibold text-slate-950"
              >
                Import Collection
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
