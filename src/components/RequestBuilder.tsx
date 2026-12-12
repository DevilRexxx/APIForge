import { useMemo, useState } from 'react';
import {
  Braces,
  Check,
  Code2,
  Eye,
  Plus,
  Save,
  Send,
  Sparkles,
  Trash2,
  Wand2,
  X,
} from 'lucide-react';
import type {
  ApiRequest,
  AssertionOperator,
  AssertionRule,
  AssertionTarget,
  AuthType,
  BodyMode,
  Environment,
  HttpMethod,
  KeyValueItem,
  OpenTab,
  RawBodyLanguage,
} from '../types/api';
import { buildEnvMap, extractVariableReferences, interpolateString, safeBase64Encode } from '../lib/env';
import { uid } from '../lib/id';
import { HTTP_METHODS, METHOD_TEXT_CLASSES } from '../lib/styles';
import { parseUrlToParams, syncParamsToUrl } from '../lib/urlSync';

interface RequestBuilderProps {
  tabs: OpenTab[];
  activeTabId: string;
  activeTab: OpenTab;
  activeEnv: Environment | undefined;
  onSelectTab: (tabId: string) => void;
  onCloseTab: (tabId: string) => void;
  onNewTab: () => void;
  onChangeRequest: (updater: (prev: ApiRequest) => ApiRequest) => void;
  onSend: () => void;
  onSaveToCollection: () => void;
  onOpenCodeModal: () => void;
}

type ReqConfigTab = 'params' | 'headers' | 'auth' | 'body' | 'tests';

export function RequestBuilder({
  tabs,
  activeTabId,
  activeTab,
  activeEnv,
  onSelectTab,
  onCloseTab,
  onNewTab,
  onChangeRequest,
  onSend,
  onSaveToCollection,
  onOpenCodeModal,
}: RequestBuilderProps) {
  const [configTab, setConfigTab] = useState<ReqConfigTab>('params');
  const [urlFocused, setUrlFocused] = useState(false);

  const req = activeTab.request;
  const envMap = useMemo(() => buildEnvMap(activeEnv), [activeEnv]);
  const urlVarRefs = useMemo(() => extractVariableReferences(req.url, envMap), [req.url, envMap]);
  const resolvedUrlPreview = useMemo(() => interpolateString(req.url, envMap), [req.url, envMap]);

  // JSON validation for Body JSON mode
  const jsonValidation = useMemo(() => {
    if (req.body.mode !== 'json') return { valid: true, error: '' };
    const trimmed = req.body.json.trim();
    if (!trimmed) return { valid: true, error: '' };
    // Allow {{var}} tokens in JSON strings/values by temporarily substituting placeholders for syntax check
    const sanitized = trimmed.replace(/\{\{[^}]+\}\}/g, '"__var__"');
    try {
      JSON.parse(sanitized);
      return { valid: true, error: '' };
    } catch (e) {
      return {
        valid: false,
        error: e instanceof Error ? e.message : 'Invalid JSON',
      };
    }
  }, [req.body.mode, req.body.json]);

  const handleUrlChange = (nextUrl: string) => {
    onChangeRequest((prev) => ({
      ...prev,
      url: nextUrl,
      params: parseUrlToParams(nextUrl, prev.params),
    }));
  };

  const handleParamsChange = (nextParams: KeyValueItem[]) => {
    onChangeRequest((prev) => ({
      ...prev,
      params: nextParams,
      url: syncParamsToUrl(prev.url, nextParams),
    }));
  };

  const formatJsonBody = () => {
    try {
      const parsed = JSON.parse(req.body.json);
      onChangeRequest((prev) => ({
        ...prev,
        body: { ...prev.body, json: JSON.stringify(parsed, null, 2) },
      }));
    } catch {
      // ignore if invalid JSON
    }
  };

  const minifyJsonBody = () => {
    try {
      const parsed = JSON.parse(req.body.json);
      onChangeRequest((prev) => ({
        ...prev,
        body: { ...prev.body, json: JSON.stringify(parsed) },
      }));
    } catch {
      // ignore
    }
  };

  const addHeaderPreset = (key: string, value: string) => {
    onChangeRequest((prev) => {
      const existingIdx = prev.headers.findIndex(
        (h) => h.key.toLowerCase() === key.toLowerCase(),
      );
      if (existingIdx !== -1) {
        const next = [...prev.headers];
        next[existingIdx] = { ...next[existingIdx], key, value, enabled: true };
        return { ...prev, headers: next };
      }
      return {
        ...prev,
        headers: [...prev.headers, { id: uid('hdr'), key, value, enabled: true }],
      };
    });
  };

  const activeParamsCount = req.params.filter((p) => p.enabled && p.key.trim()).length;
  const activeHeadersCount = req.headers.filter((h) => h.enabled && h.key.trim()).length;
  const activeAssertionsCount = req.assertions.filter((a) => a.enabled).length;

  return (
    <div className="flex flex-col h-full bg-[#0f131a]">
      {/* Open Request Tabs */}
      <div className="flex items-center gap-1 px-2 pt-1.5 border-b border-slate-800/80 bg-[#0b0e14] overflow-x-auto">
        {tabs.map((tab) => {
          const isActive = tab.id === activeTabId;
          return (
            <div
              key={tab.id}
              onClick={() => onSelectTab(tab.id)}
              className={`group flex items-center gap-2 px-3 py-1.5 rounded-t-lg text-xs cursor-pointer border-t border-x shrink-0 max-w-[210px] transition-colors ${
                isActive
                  ? 'bg-[#0f131a] border-slate-800 text-slate-100 font-medium'
                  : 'bg-transparent border-transparent text-slate-400 hover:text-slate-200 hover:bg-slate-900/60'
              }`}
            >
              <span className={`font-mono text-[10px] font-bold ${METHOD_TEXT_CLASSES[tab.request.method]}`}>
                {tab.request.method}
              </span>
              <span className="truncate">{tab.request.name}</span>
              {tab.dirty && (
                <span className="w-1.5 h-1.5 rounded-full bg-orange-400 shrink-0" title="Unsaved changes" />
              )}
              {tabs.length > 1 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab.id);
                  }}
                  className="opacity-60 hover:opacity-100 hover:text-rose-400 p-0.5 rounded"
                  title="Close tab"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
        <button
          type="button"
          onClick={onNewTab}
          className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors shrink-0 mb-0.5"
          title="New Request Tab"
        >
          <Plus className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Request Name + URL Bar */}
      <div className="p-3 border-b border-slate-800/80 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <input
            type="text"
            value={req.name}
            onChange={(e) => onChangeRequest((prev) => ({ ...prev, name: e.target.value }))}
            aria-label="Request name"
            className="bg-transparent text-sm font-semibold text-slate-100 focus:outline-none focus:bg-slate-900/70 px-2 py-0.5 -ml-2 rounded border border-transparent focus:border-slate-700 w-full max-w-md"
            placeholder="Request Name"
          />
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={onSaveToCollection}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 transition-colors"
              title="Save request to collection (Ctrl+S)"
            >
              <Save className="w-3.5 h-3.5 text-slate-400" />
              {activeTab.collectionId ? 'Save' : 'Save As'}
            </button>
            <button
              type="button"
              onClick={onOpenCodeModal}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 transition-colors"
              title="Generate code snippet"
            >
              <Code2 className="w-3.5 h-3.5 text-orange-400" />
              Code
            </button>
          </div>
        </div>

        {/* Method + URL Input + Send */}
        <div className="relative">
          <div className="flex items-stretch gap-2">
            <div className="flex flex-1 items-center rounded-lg border border-slate-700/80 bg-[#090b10] focus-within:border-orange-500/70 transition-colors overflow-hidden">
              <select
                value={req.method}
                onChange={(e) =>
                  onChangeRequest((prev) => ({ ...prev, method: e.target.value as HttpMethod }))
                }
                aria-label="HTTP Method"
                className={`bg-[#0d1118] px-3 py-2 text-xs font-mono font-bold border-r border-slate-800 focus:outline-none cursor-pointer ${
                  METHOD_TEXT_CLASSES[req.method]
                }`}
              >
                {HTTP_METHODS.map((m) => (
                  <option key={m} value={m} className="bg-[#0d1118] text-slate-100">
                    {m}
                  </option>
                ))}
              </select>

              <input
                type="text"
                value={req.url}
                onChange={(e) => handleUrlChange(e.target.value)}
                onFocus={() => setUrlFocused(true)}
                onBlur={() => setUrlFocused(false)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || !e.shiftKey)) {
                    e.preventDefault();
                    onSend();
                  }
                }}
                placeholder="Enter URL (e.g. {{baseUrl}}/users or https://api.github.com/users/DevilRexxx)"
                className="flex-1 bg-transparent px-3 py-2 text-xs font-mono text-slate-100 placeholder:text-slate-600 focus:outline-none min-w-0"
              />

              {urlVarRefs.length > 0 && (
                <div
                  className="hidden sm:flex items-center gap-1 pr-2.5 text-[11px] font-mono shrink-0"
                  title={`Resolved URL: ${resolvedUrlPreview}`}
                >
                  <Eye className="w-3 h-3 text-orange-400" />
                  <span className="text-slate-400">{urlVarRefs.length} env var</span>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={onSend}
              disabled={activeTab.loading}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-orange-500 hover:bg-orange-400 disabled:opacity-60 text-slate-950 font-semibold text-xs transition-colors shrink-0 shadow-sm shadow-orange-500/20 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              {activeTab.loading ? 'Sending...' : 'Send'}
            </button>
          </div>

          {/* Live {{env}} Variable Interpolation Tooltip/Preview */}
          {(urlFocused || urlVarRefs.some((v) => !v.isDefined)) && urlVarRefs.length > 0 && (
            <div className="mt-1.5 px-2.5 py-1.5 rounded-md bg-[#0b0e14] border border-slate-800 text-[11px] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-mono truncate">
                <span className="text-slate-500">Resolved:</span>
                <span className="text-emerald-300 truncate">{resolvedUrlPreview}</span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {urlVarRefs.map((ref) => (
                  <span
                    key={ref.name}
                    className={`px-1.5 py-0.5 rounded font-mono text-[10px] border ${
                      ref.isDefined
                        ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-300'
                        : 'bg-rose-500/10 border-rose-500/25 text-rose-300'
                    }`}
                  >
                    {`{{${ref.name}}}`}: {ref.isDefined ? ref.resolvedValue : 'undefined'}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Request Config Sub-tabs */}
      <div className="flex items-center gap-1 px-3 py-1.5 border-b border-slate-800/80 bg-[#0d1118] overflow-x-auto">
        {(
          [
            { id: 'params', label: 'Params', badge: activeParamsCount },
            { id: 'headers', label: 'Headers', badge: activeHeadersCount },
            {
              id: 'auth',
              label: 'Auth',
              badge: req.auth.type !== 'none' ? req.auth.type.toUpperCase() : undefined,
            },
            {
              id: 'body',
              label: 'Body',
              badge: req.body.mode !== 'none' ? req.body.mode : undefined,
            },
            { id: 'tests', label: 'Tests', badge: activeAssertionsCount },
          ] as const
        ).map((tab) => {
          const isActive = configTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setConfigTab(tab.id)}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors inline-flex items-center gap-1.5 shrink-0 ${
                isActive
                  ? 'bg-slate-800 text-white border border-slate-700/80'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
              }`}
            >
              {tab.label}
              {tab.badge !== undefined && tab.badge !== 0 && (
                <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-orange-500/15 text-orange-300 font-mono">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Config Tab Content */}
      <div className="flex-1 min-h-0 overflow-auto p-3">
        {configTab === 'params' && (
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs text-slate-400">
              <span>Query parameters (live-synced with URL)</span>
            </div>
            <KeyValueEditor
              items={req.params}
              onChange={handleParamsChange}
              keyPlaceholder="param_name"
              valuePlaceholder="value or {{var}}"
              addLabel="Add Query Param"
            />
          </div>
        )}

        {configTab === 'headers' && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 mr-1">Quick presets:</span>
              {[
                ['Content-Type', 'application/json'],
                ['Accept', 'application/json'],
                ['Cache-Control', 'no-cache'],
                ['X-Requested-With', 'XMLHttpRequest'],
              ].map(([k, v]) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => addHeaderPreset(k, v)}
                  className="px-2 py-0.5 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] font-mono text-slate-300 hover:text-white transition-colors"
                >
                  + {k}: {v}
                </button>
              ))}
            </div>
            <KeyValueEditor
              items={req.headers}
              onChange={(next) => onChangeRequest((prev) => ({ ...prev, headers: next }))}
              keyPlaceholder="Header-Name"
              valuePlaceholder="Header value"
              addLabel="Add Header"
            />
          </div>
        )}

        {configTab === 'auth' && (
          <div className="space-y-4 max-w-xl">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { id: 'none', label: 'No Auth' },
                  { id: 'bearer', label: 'Bearer Token' },
                  { id: 'basic', label: 'Basic Auth' },
                  { id: 'apikey', label: 'API Key' },
                ] as { id: AuthType; label: string }[]
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() =>
                    onChangeRequest((prev) => ({
                      ...prev,
                      auth: { ...prev.auth, type: opt.id },
                    }))
                  }
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                    req.auth.type === opt.id
                      ? 'bg-orange-500/15 border-orange-500/40 text-orange-200'
                      : 'bg-[#090b10] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {req.auth.type === 'none' && (
              <p className="text-xs text-slate-400">
                This request does not send any automatic Authorization headers.
              </p>
            )}

            {req.auth.type === 'bearer' && (
              <div className="space-y-2">
                <label className="block text-xs font-medium text-slate-300">
                  Token (supports <code className="text-orange-300">{'{{token}}'}</code>)
                </label>
                <input
                  type="text"
                  value={req.auth.bearerToken}
                  onChange={(e) =>
                    onChangeRequest((prev) => ({
                      ...prev,
                      auth: { ...prev.auth, bearerToken: e.target.value },
                    }))
                  }
                  placeholder="Paste JWT or {{token}}"
                  className="w-full px-3 py-2 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none text-xs font-mono text-slate-100"
                />
              </div>
            )}

            {req.auth.type === 'basic' && (
              <div className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Username
                    </label>
                    <input
                      type="text"
                      value={req.auth.basicUsername}
                      onChange={(e) =>
                        onChangeRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, basicUsername: e.target.value },
                        }))
                      }
                      placeholder="username"
                      className="w-full px-3 py-2 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none text-xs font-mono text-slate-100"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      value={req.auth.basicPassword}
                      onChange={(e) =>
                        onChangeRequest((prev) => ({
                          ...prev,
                          auth: { ...prev.auth, basicPassword: e.target.value },
                        }))
                      }
                      placeholder="password"
                      className="w-full px-3 py-2 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none text-xs font-mono text-slate-100"
                    />
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-[#090b10] border border-slate-800 text-[11px] font-mono text-slate-400">
                  Auto-encoded Header:{' '}
                  <span className="text-emerald-300 break-all">
                    Authorization: Basic{' '}
                    {safeBase64Encode(
                      `${interpolateString(req.auth.basicUsername, envMap)}:${interpolateString(
                        req.auth.basicPassword,
                        envMap,
                      )}`,
                    )}
                  </span>
                </div>
              </div>
            )}

            {req.auth.type === 'apikey' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Key Name</label>
                  <input
                    type="text"
                    value={req.auth.apiKeyName}
                    onChange={(e) =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        auth: { ...prev.auth, apiKeyName: e.target.value },
                      }))
                    }
                    placeholder="X-API-Key"
                    className="w-full px-3 py-2 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none text-xs font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Value</label>
                  <input
                    type="text"
                    value={req.auth.apiKeyValue}
                    onChange={(e) =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        auth: { ...prev.auth, apiKeyValue: e.target.value },
                      }))
                    }
                    placeholder="secret_key_123"
                    className="w-full px-3 py-2 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none text-xs font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1">Add To</label>
                  <select
                    value={req.auth.apiKeyIn}
                    onChange={(e) =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        auth: {
                          ...prev.auth,
                          apiKeyIn: e.target.value === 'query' ? 'query' : 'header',
                        },
                      }))
                    }
                    className="w-full px-3 py-2 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none text-xs text-slate-100"
                  >
                    <option value="header">Header</option>
                    <option value="query">Query Params</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        )}

        {configTab === 'body' && (
          <div className="flex flex-col h-full space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: 'none', label: 'none' },
                    { id: 'json', label: 'JSON' },
                    { id: 'graphql', label: 'GraphQL' },
                    { id: 'urlencoded', label: 'x-www-form-urlencoded' },
                    { id: 'raw', label: 'raw' },
                  ] as { id: BodyMode; label: string }[]
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        body: { ...prev.body, mode: mode.id },
                      }))
                    }
                    className={`px-2.5 py-1 rounded-md text-xs font-medium border transition-colors ${
                      req.body.mode === mode.id
                        ? 'bg-orange-500/15 border-orange-500/40 text-orange-200'
                        : 'bg-[#090b10] border-slate-800 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {req.body.mode === 'json' && (
                <div className="flex items-center gap-2 text-xs">
                  <span
                    className={`px-2 py-0.5 rounded font-mono text-[11px] ${
                      jsonValidation.valid
                        ? 'bg-emerald-500/10 text-emerald-300'
                        : 'bg-rose-500/15 text-rose-300'
                    }`}
                    title={jsonValidation.error || 'Valid JSON'}
                  >
                    {jsonValidation.valid ? 'Valid JSON' : 'Invalid JSON'}
                  </span>
                  <button
                    type="button"
                    onClick={formatJsonBody}
                    disabled={!jsonValidation.valid}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
                  >
                    <Wand2 className="w-3 h-3 text-orange-400" />
                    Format
                  </button>
                  <button
                    type="button"
                    onClick={minifyJsonBody}
                    disabled={!jsonValidation.valid}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-slate-200"
                  >
                    <Braces className="w-3 h-3 text-sky-400" />
                    Minify
                  </button>
                </div>
              )}

              {req.body.mode === 'raw' && (
                <select
                  value={req.body.rawLanguage}
                  onChange={(e) =>
                    onChangeRequest((prev) => ({
                      ...prev,
                      body: { ...prev.body, rawLanguage: e.target.value as RawBodyLanguage },
                    }))
                  }
                  className="px-2.5 py-1 rounded bg-[#090b10] border border-slate-800 text-xs font-mono text-slate-300"
                >
                  <option value="text/plain">text/plain</option>
                  <option value="application/xml">application/xml</option>
                  <option value="text/html">text/html</option>
                  <option value="application/javascript">application/javascript</option>
                </select>
              )}
            </div>

            {req.body.mode === 'none' && (
              <div className="text-xs text-slate-500 py-6 text-center border border-dashed border-slate-800 rounded-lg">
                This request does not have a body. Select JSON, GraphQL, form-urlencoded, or raw above.
              </div>
            )}

            {req.body.mode === 'json' && (
              <div className="flex-1 flex flex-col min-h-[140px]">
                <textarea
                  value={req.body.json}
                  onChange={(e) =>
                    onChangeRequest((prev) => ({
                      ...prev,
                      body: { ...prev.body, json: e.target.value },
                    }))
                  }
                  spellCheck={false}
                  placeholder='{ "name": "Ada Lovelace" }'
                  className="flex-1 w-full p-3 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none font-mono text-xs text-slate-100 resize-none leading-5"
                />
                {!jsonValidation.valid && (
                  <p className="mt-1 text-[11px] font-mono text-rose-400">{jsonValidation.error}</p>
                )}
              </div>
            )}

            {req.body.mode === 'graphql' && (
              <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-3 min-h-[150px]">
                <div className="flex flex-col">
                  <label className="text-[11px] font-medium text-slate-400 mb-1">
                    GraphQL Query / Mutation
                  </label>
                  <textarea
                    value={req.body.graphqlQuery}
                    onChange={(e) =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        body: { ...prev.body, graphqlQuery: e.target.value },
                      }))
                    }
                    spellCheck={false}
                    className="flex-1 p-2.5 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none font-mono text-xs text-slate-100 resize-none leading-5"
                  />
                </div>
                <div className="flex flex-col">
                  <label className="text-[11px] font-medium text-slate-400 mb-1">
                    Query Variables (JSON)
                  </label>
                  <textarea
                    value={req.body.graphqlVariables}
                    onChange={(e) =>
                      onChangeRequest((prev) => ({
                        ...prev,
                        body: { ...prev.body, graphqlVariables: e.target.value },
                      }))
                    }
                    spellCheck={false}
                    className="flex-1 p-2.5 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none font-mono text-xs text-slate-100 resize-none leading-5"
                  />
                </div>
              </div>
            )}

            {req.body.mode === 'urlencoded' && (
              <KeyValueEditor
                items={req.body.urlencoded}
                onChange={(next) =>
                  onChangeRequest((prev) => ({
                    ...prev,
                    body: { ...prev.body, urlencoded: next },
                  }))
                }
                keyPlaceholder="field_name"
                valuePlaceholder="field_value"
                addLabel="Add Form Field"
              />
            )}

            {req.body.mode === 'raw' && (
              <textarea
                value={req.body.raw}
                onChange={(e) =>
                  onChangeRequest((prev) => ({
                    ...prev,
                    body: { ...prev.body, raw: e.target.value },
                  }))
                }
                spellCheck={false}
                placeholder="Enter raw payload..."
                className="flex-1 min-h-[140px] w-full p-3 rounded-lg bg-[#090b10] border border-slate-800 focus:border-orange-500/60 focus:outline-none font-mono text-xs text-slate-100 resize-none leading-5"
              />
            )}
          </div>
        )}

        {configTab === 'tests' && (
          <AssertionsEditor
            rules={req.assertions}
            onChange={(next) => onChangeRequest((prev) => ({ ...prev, assertions: next }))}
          />
        )}
      </div>
    </div>
  );
}

interface KeyValueEditorProps {
  items: KeyValueItem[];
  onChange: (next: KeyValueItem[]) => void;
  keyPlaceholder: string;
  valuePlaceholder: string;
  addLabel: string;
}

function KeyValueEditor({
  items,
  onChange,
  keyPlaceholder,
  valuePlaceholder,
  addLabel,
}: KeyValueEditorProps) {
  const updateItem = (id: string, patch: Partial<KeyValueItem>) => {
    onChange(items.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const removeItem = (id: string) => {
    onChange(items.filter((item) => item.id !== id));
  };

  const addItem = () => {
    onChange([...items, { id: uid('kv'), key: '', value: '', enabled: true }]);
  };

  return (
    <div className="space-y-1.5">
      {items.length > 0 && (
        <div className="border border-slate-800 rounded-lg overflow-hidden bg-[#090b10]">
          <div className="grid grid-cols-[28px_1fr_1fr_32px] gap-2 px-2.5 py-1.5 bg-[#0d1118] border-b border-slate-800 text-[11px] font-medium text-slate-400">
            <span />
            <span>Key</span>
            <span>Value</span>
            <span />
          </div>
          <div className="divide-y divide-slate-800/70">
            {items.map((item) => (
              <div
                key={item.id}
                className="grid grid-cols-[28px_1fr_1fr_32px] gap-2 items-center px-2.5 py-1.5"
              >
                <button
                  type="button"
                  onClick={() => updateItem(item.id, { enabled: !item.enabled })}
                  className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                    item.enabled
                      ? 'bg-orange-500 border-orange-500 text-slate-950'
                      : 'border-slate-700 text-transparent'
                  }`}
                  title={item.enabled ? 'Enabled' : 'Disabled'}
                >
                  <Check className="w-3 h-3 stroke-[3]" />
                </button>
                <input
                  type="text"
                  value={item.key}
                  onChange={(e) => updateItem(item.id, { key: e.target.value })}
                  placeholder={keyPlaceholder}
                  className={`bg-transparent text-xs font-mono focus:outline-none px-1.5 py-0.5 rounded focus:bg-slate-900 ${
                    item.enabled ? 'text-slate-100' : 'text-slate-500 line-through'
                  }`}
                />
                <input
                  type="text"
                  value={item.value}
                  onChange={(e) => updateItem(item.id, { value: e.target.value })}
                  placeholder={valuePlaceholder}
                  className={`bg-transparent text-xs font-mono focus:outline-none px-1.5 py-0.5 rounded focus:bg-slate-900 ${
                    item.enabled ? 'text-emerald-300' : 'text-slate-500 line-through'
                  }`}
                />
                <button
                  type="button"
                  onClick={() => removeItem(item.id)}
                  className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800/70 justify-self-center"
                  title="Remove row"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={addItem}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 transition-colors"
      >
        <Plus className="w-3.5 h-3.5 text-orange-400" />
        {addLabel}
      </button>
    </div>
  );
}

function AssertionsEditor({
  rules,
  onChange,
}: {
  rules: AssertionRule[];
  onChange: (next: AssertionRule[]) => void;
}) {
  const addRule = (partial?: Partial<AssertionRule>) => {
    onChange([
      ...rules,
      {
        id: uid('asr'),
        enabled: true,
        target: partial?.target ?? 'status',
        property: partial?.property ?? '',
        operator: partial?.operator ?? 'equals',
        expected: partial?.expected ?? '200',
      },
    ]);
  };

  const updateRule = (id: string, patch: Partial<AssertionRule>) => {
    onChange(rules.map((r) => (r.id === id ? { ...r, ...patch } : r)));
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <span className="text-slate-400">
          Declarative response assertions run automatically after every request.
        </span>
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() =>
              addRule({ target: 'status', operator: 'equals', expected: '200' })
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200"
          >
            <Sparkles className="w-3 h-3 text-emerald-400" />+ Status 200
          </button>
          <button
            type="button"
            onClick={() =>
              addRule({ target: 'response_time', operator: 'less_than', expected: '500' })
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200"
          >
            <Sparkles className="w-3 h-3 text-sky-400" />+ Time &lt; 500ms
          </button>
          <button
            type="button"
            onClick={() =>
              addRule({ target: 'json_path', property: 'data', operator: 'exists', expected: '' })
            }
            className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800/80 hover:bg-slate-800 border border-slate-700 text-[11px] text-slate-200"
          >
            <Sparkles className="w-3 h-3 text-orange-400" />+ JSON Path
          </button>
        </div>
      </div>

      {rules.length > 0 && (
        <div className="space-y-1.5">
          {rules.map((rule) => (
            <div
              key={rule.id}
              className="flex flex-wrap sm:flex-nowrap items-center gap-2 p-2 rounded-lg bg-[#090b10] border border-slate-800 text-xs"
            >
              <button
                type="button"
                onClick={() => updateRule(rule.id, { enabled: !rule.enabled })}
                className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                  rule.enabled
                    ? 'bg-orange-500 border-orange-500 text-slate-950'
                    : 'border-slate-700 text-transparent'
                }`}
              >
                <Check className="w-3 h-3 stroke-[3]" />
              </button>

              <select
                value={rule.target}
                onChange={(e) => {
                  const target = e.target.value as AssertionTarget;
                  updateRule(rule.id, {
                    target,
                    operator: target === 'response_time' ? 'less_than' : 'equals',
                    expected: target === 'status' ? '200' : target === 'response_time' ? '500' : '',
                  });
                }}
                className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800 text-slate-200"
              >
                <option value="status">Status Code</option>
                <option value="json_path">JSON Path</option>
                <option value="response_time">Response Time (ms)</option>
                <option value="header">Header</option>
              </select>

              {(rule.target === 'json_path' || rule.target === 'header') && (
                <input
                  type="text"
                  value={rule.property}
                  onChange={(e) => updateRule(rule.id, { property: e.target.value })}
                  placeholder={rule.target === 'json_path' ? 'e.g. data[0].email' : 'content-type'}
                  className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800 font-mono text-sky-300 focus:outline-none focus:border-orange-500/60 min-w-[140px] flex-1"
                />
              )}

              <select
                value={rule.operator}
                onChange={(e) =>
                  updateRule(rule.id, { operator: e.target.value as AssertionOperator })
                }
                className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800 text-slate-200"
              >
                <option value="equals">equals</option>
                <option value="not_equals">not equals</option>
                <option value="exists">exists</option>
                <option value="not_empty">not empty</option>
                <option value="contains">contains</option>
                <option value="less_than">less than</option>
              </select>

              {rule.operator !== 'exists' && rule.operator !== 'not_empty' && (
                <input
                  type="text"
                  value={rule.expected}
                  onChange={(e) => updateRule(rule.id, { expected: e.target.value })}
                  placeholder="expected value"
                  className="px-2 py-1 rounded bg-[#0d1118] border border-slate-800 font-mono text-emerald-300 focus:outline-none focus:border-orange-500/60 min-w-[110px] flex-1"
                />
              )}

              <button
                type="button"
                onClick={() => onChange(rules.filter((r) => r.id !== rule.id))}
                className="p-1 rounded text-slate-500 hover:text-rose-400 hover:bg-slate-800 shrink-0 ml-auto"
                title="Delete rule"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <button
        type="button"
        onClick={() => addRule()}
        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs text-slate-300 hover:text-white bg-slate-800/60 hover:bg-slate-800 border border-slate-700/70 transition-colors"
      >
        <Plus className="w-3.5 h-3.5 text-orange-400" />
        Add Assertion Rule
      </button>
    </div>
  );
}
