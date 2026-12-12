import { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Copy,
  Check,
  Database,
  FileCode2,
  Globe,
  HardDrive,
  ShieldAlert,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { ResponseData } from '../types/api';
import { formatBytes, getStatusBadgeClass } from '../lib/styles';
import { JsonTreeViewer } from './JsonTreeViewer';

interface ResponseInspectorProps {
  response: ResponseData | null;
  loading: boolean;
  onTryMockDemo?: () => void;
}

type RespTab = 'pretty' | 'raw' | 'headers' | 'tests';

export function ResponseInspector({ response, loading, onTryMockDemo }: ResponseInspectorProps) {
  const [activeTab, setActiveTab] = useState<RespTab>('pretty');
  const [rawCopied, setRawCopied] = useState(false);
  const [wrapRaw, setWrapRaw] = useState(true);

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-400 gap-3 bg-[#0b0e14]">
        <div className="w-8 h-8 rounded-full border-2 border-orange-500/30 border-t-orange-500 animate-spin" />
        <p className="text-sm font-medium text-slate-300">Sending request...</p>
      </div>
    );
  }

  if (!response) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-center px-6 bg-[#0b0e14]">
        <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center mb-3 text-orange-400">
          <Sparkles className="w-6 h-6" />
        </div>
        <h3 className="text-sm font-semibold text-slate-200 mb-1">Ready to Send</h3>
        <p className="text-xs text-slate-400 max-w-md leading-relaxed mb-4">
          Hit <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[11px]">Send</kbd> or press{' '}
          <kbd className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-200 font-mono text-[11px]">Ctrl/Cmd + Enter</kbd>.
          Use <code className="text-orange-300 font-mono">mock://api.apiforge.dev/...</code> for zero-CORS stateful CRUD, JWT auth &amp; GraphQL!
        </p>
        {onTryMockDemo && (
          <button
            type="button"
            onClick={onTryMockDemo}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-xs font-medium text-slate-200 transition-colors"
          >
            <Database className="w-3.5 h-3.5 text-orange-400" />
            Run Mock Login Demo
          </button>
        )}
      </div>
    );
  }

  const passedCount = response.assertions.filter((a) => a.passed).length;
  const totalAssertions = response.assertions.length;
  const allPassed = totalAssertions > 0 && passedCount === totalAssertions;
  const headerEntries = Object.entries(response.headers);

  const copyRaw = async () => {
    try {
      await navigator.clipboard.writeText(response.bodyText);
      setRawCopied(true);
      setTimeout(() => setRawCopied(false), 1500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#0b0e14]">
      {/* Metrics & Status Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 border-b border-slate-800/80 bg-[#0f131a]">
        <div className="flex items-center gap-1">
          {(['pretty', 'raw', 'headers', 'tests'] as RespTab[]).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors flex items-center gap-1.5 ${
                  isActive
                    ? 'bg-slate-800 text-white border border-slate-700/80'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                {tab === 'pretty' && 'Pretty'}
                {tab === 'raw' && 'Raw'}
                {tab === 'headers' && (
                  <>
                    Headers
                    <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
                      {headerEntries.length}
                    </span>
                  </>
                )}
                {tab === 'tests' && (
                  <>
                    Test Results
                    {totalAssertions > 0 && (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-semibold ${
                          allPassed
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300'
                        }`}
                      >
                        {passedCount}/{totalAssertions}
                      </span>
                    )}
                  </>
                )}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border font-mono font-semibold ${getStatusBadgeClass(
              response.status,
            )}`}
          >
            <Activity className="w-3 h-3" />
            {response.status === 0 ? 'ERR' : response.status} {response.statusText}
          </span>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 font-mono">
            <Clock className="w-3 h-3 text-sky-400" />
            {response.durationMs} ms
          </span>

          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-slate-900 border border-slate-800 text-slate-300 font-mono">
            <HardDrive className="w-3 h-3 text-violet-400" />
            {formatBytes(response.sizeBytes)}
          </span>

          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-medium ${
              response.source === 'mock'
                ? 'bg-orange-500/10 border-orange-500/30 text-orange-300'
                : 'bg-sky-500/10 border-sky-500/30 text-sky-300'
            }`}
          >
            {response.source === 'mock' ? (
              <>
                <Database className="w-3 h-3" /> Mock Sandbox
              </>
            ) : (
              <>
                <Globe className="w-3 h-3" /> Live Network
              </>
            )}
          </span>

          {totalAssertions > 0 && (
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                allPassed
                  ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/15 border-rose-500/30 text-rose-300'
              }`}
            >
              {allPassed ? (
                <CheckCircle2 className="w-3 h-3" />
              ) : (
                <XCircle className="w-3 h-3" />
              )}
              {passedCount}/{totalAssertions} Tests
            </span>
          )}
        </div>
      </div>

      {/* Response Body / Error / Tabs */}
      <div className="flex-1 min-h-0 overflow-hidden">
        {response.error ? (
          <div className="h-full overflow-auto p-5">
            <div className="max-w-2xl rounded-xl border border-rose-500/30 bg-rose-950/20 p-4">
              <div className="flex items-start gap-3">
                <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-2 text-xs">
                  <h4 className="text-sm font-semibold text-rose-200">{response.error.title}</h4>
                  <p className="text-slate-300 font-mono break-all">
                    Target: {response.resolvedUrl}
                  </p>
                  <p className="text-rose-300/90">Details: {response.error.message}</p>

                  {response.error.isCorsLikely && (
                    <div className="mt-3 p-3 rounded-lg bg-[#0d1118] border border-slate-800 space-y-2 text-slate-300 leading-relaxed">
                      <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Why did this happen in a browser?
                      </div>
                      <p>
                        Browsers enforce <strong>CORS (Cross-Origin Resource Sharing)</strong> on{' '}
                        <code>fetch()</code> calls. If the remote API server does not return{' '}
                        <code className="text-sky-300">Access-Control-Allow-Origin</code> headers,
                        or if you are offline / targeting an unreachable localhost port, the browser
                        blocks reading the response.
                      </p>
                      <ul className="list-disc pl-4 space-y-1 text-slate-400">
                        <li>
                          Switch environment to <strong>Mock Sandbox</strong> and use{' '}
                          <code className="text-orange-300">mock://api.apiforge.dev/users</code> for
                          instant offline CRUD, JWT auth, and GraphQL testing.
                        </li>
                        <li>
                          For real live tests, try CORS-enabled public APIs like{' '}
                          <code className="text-emerald-300">
                            https://jsonplaceholder.typicode.com/posts/1
                          </code>{' '}
                          or <code className="text-emerald-300">https://api.github.com/users/DevilRexxx</code>.
                        </li>
                      </ul>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        ) : activeTab === 'pretty' ? (
          response.isJson ? (
            <JsonTreeViewer data={response.jsonBody} rawText={response.bodyText} />
          ) : (
            <div className="h-full overflow-auto p-3 font-mono text-xs text-slate-200 whitespace-pre-wrap">
              {response.bodyText || <span className="text-slate-500 italic">(empty response body)</span>}
            </div>
          )
        ) : activeTab === 'raw' ? (
          <div className="flex flex-col h-full">
            <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800/80 bg-[#0d1118] text-xs">
              <span className="text-slate-400 inline-flex items-center gap-1.5">
                <FileCode2 className="w-3.5 h-3.5" /> Raw Payload
              </span>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={wrapRaw}
                    onChange={(e) => setWrapRaw(e.target.checked)}
                    className="accent-orange-500"
                  />
                  Wrap lines
                </label>
                <button
                  type="button"
                  onClick={copyRaw}
                  className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-300 hover:text-white hover:bg-slate-800"
                >
                  {rawCopied ? (
                    <Check className="w-3 h-3 text-emerald-400" />
                  ) : (
                    <Copy className="w-3 h-3" />
                  )}
                  {rawCopied ? 'Copied' : 'Copy'}
                </button>
              </div>
            </div>
            <pre
              className={`flex-1 overflow-auto p-3 font-mono text-xs text-slate-200 ${
                wrapRaw ? 'whitespace-pre-wrap break-all' : 'whitespace-pre'
              }`}
            >
              {response.bodyText || '(empty body)'}
            </pre>
          </div>
        ) : activeTab === 'headers' ? (
          <div className="h-full overflow-auto p-3">
            {headerEntries.length === 0 ? (
              <p className="text-xs text-slate-500 italic">No response headers received.</p>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 px-3 font-medium w-1/3">Header Name</th>
                    <th className="py-2 px-3 font-medium">Value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60 font-mono">
                  {headerEntries.map(([k, v]) => (
                    <tr key={k} className="hover:bg-slate-900/60">
                      <td className="py-2 px-3 text-sky-300 break-all">{k}</td>
                      <td className="py-2 px-3 text-slate-200 break-all">{v}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        ) : (
          <div className="h-full overflow-auto p-3 space-y-2">
            {response.assertions.length === 0 ? (
              <p className="text-xs text-slate-400">
                No active assertion rules on this request. Add rules in the{' '}
                <strong>Tests</strong> tab above.
              </p>
            ) : (
              response.assertions.map((res) => (
                <div
                  key={res.ruleId}
                  className={`flex items-start justify-between gap-3 p-3 rounded-lg border text-xs ${
                    res.passed
                      ? 'bg-emerald-950/20 border-emerald-500/25'
                      : 'bg-rose-950/20 border-rose-500/30'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {res.passed ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    ) : (
                      <XCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    )}
                    <div>
                      <div className="font-medium text-slate-100">{res.label}</div>
                      <div className="mt-1 font-mono text-[11px] text-slate-400 flex flex-wrap gap-x-4 gap-y-1">
                        <span>
                          Expected: <span className="text-slate-200">{res.expected}</span>
                        </span>
                        <span>
                          Actual:{' '}
                          <span className={res.passed ? 'text-emerald-300' : 'text-rose-300'}>
                            {res.actual}
                          </span>
                        </span>
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${
                      res.passed
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {res.passed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
