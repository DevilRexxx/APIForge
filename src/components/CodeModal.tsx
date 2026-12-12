import { useMemo, useState } from 'react';
import { Check, Code2, Copy, X } from 'lucide-react';
import type { ApiRequest, Environment } from '../types/api';
import { CODE_LANGUAGES, generateCodeSnippet, type CodeLanguage } from '../lib/codeGen';

interface CodeModalProps {
  open: boolean;
  onClose: () => void;
  request: ApiRequest;
  environment: Environment | undefined;
}

export function CodeModal({ open, onClose, request, environment }: CodeModalProps) {
  const [lang, setLang] = useState<CodeLanguage>('curl');
  const [copied, setCopied] = useState(false);

  const snippet = useMemo(
    () => generateCodeSnippet(request, environment, lang),
    [request, environment, lang],
  );

  if (!open) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(snippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl rounded-xl border border-slate-800 bg-[#0f131a] shadow-2xl overflow-hidden flex flex-col max-h-[85vh]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-800 bg-[#0b0e14]">
          <div className="flex items-center gap-2">
            <Code2 className="w-4 h-4 text-orange-400" />
            <h2 className="text-sm font-semibold text-slate-100">Generate Code Snippet</h2>
            <span className="text-xs text-slate-500 font-mono truncate max-w-[240px]">
              ({request.method} {request.name})
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 border-b border-slate-800/80 bg-[#0d1118]">
          <div className="flex flex-wrap gap-1.5">
            {CODE_LANGUAGES.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => setLang(l.id)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors ${
                  lang === l.id
                    ? 'bg-orange-500 text-slate-950 font-semibold'
                    : 'bg-slate-800/70 text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-xs font-medium text-slate-200 border border-slate-700"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copied ? 'Copied!' : 'Copy Code'}
          </button>
        </div>

        <div className="flex-1 overflow-auto p-4 bg-[#090b10]">
          <pre className="font-mono text-xs text-emerald-200 leading-6 whitespace-pre-wrap break-all select-all">
            {snippet}
          </pre>
        </div>
      </div>
    </div>
  );
}
