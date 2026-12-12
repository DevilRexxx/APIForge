import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Columns2,
  Database,
  FileJson,
  Flame,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Rows2,
  Terminal,
} from 'lucide-react';
import type {
  ApiRequest,
  Collection,
  Environment,
  HistoryEntry,
  OpenTab,
} from './types/api';
import { SEED_COLLECTIONS, SEED_ENVIRONMENTS } from './data/seed';
import { cloneRequest, createBlankRequest, uid } from './lib/id';
import { executeApiRequest } from './lib/httpClient';
import { resetMockDatabase } from './lib/mockSandbox';
import { Sidebar } from './components/Sidebar';
import { RequestBuilder } from './components/RequestBuilder';
import { ResponseInspector } from './components/ResponseInspector';
import { CodeModal } from './components/CodeModal';
import { CollectionModal } from './components/CollectionModal';

const LS_COLLECTIONS = 'apiforge_collections_v1';
const LS_ENVS = 'apiforge_environments_v1';
const LS_ACTIVE_ENV = 'apiforge_active_env_v1';
const LS_HISTORY = 'apiforge_history_v1';

function loadStored<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function App() {
  const [collections, setCollections] = useState<Collection[]>(() =>
    loadStored(LS_COLLECTIONS, SEED_COLLECTIONS),
  );
  const [environments, setEnvironments] = useState<Environment[]>(() =>
    loadStored(LS_ENVS, SEED_ENVIRONMENTS),
  );
  const [activeEnvId, setActiveEnvId] = useState<string>(() =>
    loadStored(LS_ACTIVE_ENV, SEED_ENVIRONMENTS[0].id),
  );
  const [history, setHistory] = useState<HistoryEntry[]>(() =>
    loadStored(LS_HISTORY, []),
  );

  const initialReq = collections[0]?.requests[0] ?? createBlankRequest();
  const initialColId = collections[0]?.id ?? null;

  const [tabs, setTabs] = useState<OpenTab[]>([
    {
      id: initialReq.id,
      collectionId: initialColId,
      request: cloneRequest(initialReq),
      dirty: false,
      response: null,
      loading: false,
    },
  ]);
  const [activeTabId, setActiveTabId] = useState<string>(initialReq.id);

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [splitHorizontal, setSplitHorizontal] = useState(false);
  const [codeModalOpen, setCodeModalOpen] = useState(false);
  const [collectionModalOpen, setCollectionModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2400);
  }, []);

  // Persist workspace state
  useEffect(() => {
    try {
      localStorage.setItem(LS_COLLECTIONS, JSON.stringify(collections));
    } catch {
      // ignore
    }
  }, [collections]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_ENVS, JSON.stringify(environments));
    } catch {
      // ignore
    }
  }, [environments]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_ACTIVE_ENV, JSON.stringify(activeEnvId));
    } catch {
      // ignore
    }
  }, [activeEnvId]);

  useEffect(() => {
    try {
      localStorage.setItem(LS_HISTORY, JSON.stringify(history));
    } catch {
      // ignore
    }
  }, [history]);

  const activeTab = useMemo(
    () => tabs.find((t) => t.id === activeTabId) ?? tabs[0],
    [tabs, activeTabId],
  );

  const activeEnv = useMemo(
    () => environments.find((e) => e.id === activeEnvId) ?? environments[0],
    [environments, activeEnvId],
  );

  const updateActiveTabRequest = useCallback(
    (updater: (prev: ApiRequest) => ApiRequest) => {
      setTabs((prevTabs) =>
        prevTabs.map((t) =>
          t.id === activeTab.id
            ? { ...t, request: updater(t.request), dirty: true }
            : t,
        ),
      );
    },
    [activeTab.id],
  );

  const handleSend = useCallback(async () => {
    const tabSnapshot = tabs.find((t) => t.id === activeTab.id);
    if (!tabSnapshot || tabSnapshot.loading) return;

    const targetTabId = tabSnapshot.id;
    const reqSnapshot = cloneRequest(tabSnapshot.request);

    setTabs((prev) =>
      prev.map((t) => (t.id === targetTabId ? { ...t, loading: true } : t)),
    );

    const response = await executeApiRequest(reqSnapshot, activeEnv);

    setTabs((prev) =>
      prev.map((t) =>
        t.id === targetTabId ? { ...t, loading: false, response } : t,
      ),
    );

    const historyItem: HistoryEntry = {
      id: uid('hist'),
      request: reqSnapshot,
      status: response.status,
      statusText: response.statusText,
      durationMs: response.durationMs,
      sizeBytes: response.sizeBytes,
      source: response.source,
      timestamp: response.timestamp,
    };

    setHistory((prev) => [historyItem, ...prev].slice(0, 50));
  }, [tabs, activeTab.id, activeEnv]);

  const handleSaveToCollection = useCallback(() => {
    const current = tabs.find((t) => t.id === activeTab.id);
    if (!current) return;

    if (current.collectionId) {
      setCollections((prev) =>
        prev.map((col) => {
          if (col.id !== current.collectionId) return col;
          const exists = col.requests.some((r) => r.id === current.request.id);
          return {
            ...col,
            requests: exists
              ? col.requests.map((r) =>
                  r.id === current.request.id ? cloneRequest(current.request) : r,
                )
              : [...col.requests, cloneRequest(current.request)],
          };
        }),
      );
      setTabs((prev) =>
        prev.map((t) => (t.id === current.id ? { ...t, dirty: false } : t)),
      );
      showToast(`Saved "${current.request.name}"`);
    } else {
      const targetColId = collections[0]?.id;
      if (!targetColId) return;
      const savedReq = cloneRequest(current.request);
      setCollections((prev) =>
        prev.map((col) =>
          col.id === targetColId
            ? { ...col, requests: [...col.requests, savedReq] }
            : col,
        ),
      );
      setTabs((prev) =>
        prev.map((t) =>
          t.id === current.id
            ? { ...t, collectionId: targetColId, dirty: false }
            : t,
        ),
      );
      showToast(`Saved "${savedReq.name}" to ${collections[0].name}`);
    }
  }, [tabs, activeTab.id, collections, showToast]);

  // Global keyboard shortcuts: Ctrl/Cmd+Enter to Send, Ctrl/Cmd+S to Save
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleSend();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        handleSaveToCollection();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleSend, handleSaveToCollection]);

  const handleSelectRequest = (collectionId: string, req: ApiRequest) => {
    const existing = tabs.find((t) => t.id === req.id);
    if (existing) {
      setActiveTabId(existing.id);
      return;
    }
    const newTab: OpenTab = {
      id: req.id,
      collectionId,
      request: cloneRequest(req),
      dirty: false,
      response: null,
      loading: false,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  };

  const handleCloseTab = (tabId: string) => {
    if (tabs.length <= 1) return;
    const idx = tabs.findIndex((t) => t.id === tabId);
    const nextTabs = tabs.filter((t) => t.id !== tabId);
    setTabs(nextTabs);
    if (activeTabId === tabId) {
      const nextActive = nextTabs[Math.max(0, idx - 1)] ?? nextTabs[0];
      setActiveTabId(nextActive.id);
    }
  };

  const handleNewTab = () => {
    const blank = createBlankRequest(`Request ${tabs.length + 1}`);
    const newTab: OpenTab = {
      id: blank.id,
      collectionId: null,
      request: blank,
      dirty: false,
      response: null,
      loading: false,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(newTab.id);
  };

  const handleAddCollection = (name: string) => {
    const newCol: Collection = {
      id: uid('col'),
      name,
      requests: [],
    };
    setCollections((prev) => [...prev, newCol]);
    showToast(`Created collection "${name}"`);
  };

  const handleDeleteCollection = (colId: string) => {
    setCollections((prev) => prev.filter((c) => c.id !== colId));
  };

  const handleAddRequestToCollection = (colId: string) => {
    const newReq = createBlankRequest('New Endpoint');
    setCollections((prev) =>
      prev.map((c) => (c.id === colId ? { ...c, requests: [...c.requests, newReq] } : c)),
    );
    handleSelectRequest(colId, newReq);
  };

  const handleDeleteRequest = (colId: string, requestId: string) => {
    setCollections((prev) =>
      prev.map((c) =>
        c.id === colId
          ? { ...c, requests: c.requests.filter((r) => r.id !== requestId) }
          : c,
      ),
    );
  };

  const handleSelectHistory = (entry: HistoryEntry) => {
    const reqClone = cloneRequest(entry.request);
    const tabId = uid('hist_tab');
    const newTab: OpenTab = {
      id: tabId,
      collectionId: null,
      request: reqClone,
      dirty: false,
      response: null,
      loading: false,
    };
    setTabs((prev) => [...prev, newTab]);
    setActiveTabId(tabId);
  };

  const handleResetSandbox = () => {
    resetMockDatabase();
    showToast('Mock Sandbox database reset to initial seed state');
  };

  const handleRunMockDemo = () => {
    const loginReq = collections[0]?.requests[0];
    if (!loginReq) return;
    setActiveEnvId('env_mock');
    handleSelectRequest(collections[0].id, loginReq);
    setTimeout(() => {
      void handleSend();
    }, 50);
  };

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#090b10] text-slate-100">
      {/* Top Header Bar */}
      <header className="h-12 shrink-0 flex items-center justify-between px-3 border-b border-slate-800/90 bg-[#0b0e14]">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setSidebarOpen((s) => !s)}
            className="p-1.5 rounded-md text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
            title={sidebarOpen ? 'Hide Sidebar' : 'Show Sidebar'}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="w-4 h-4" />
            ) : (
              <PanelLeftOpen className="w-4 h-4" />
            )}
          </button>

          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-sm shadow-orange-500/30">
              <Flame className="w-4 h-4 text-slate-950 stroke-[2.5]" />
            </div>
            <span className="font-bold tracking-tight text-sm text-white">APIForge</span>
            <span className="hidden md:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-500/10 border border-orange-500/25 text-[10px] font-medium text-orange-300">
              <Database className="w-2.5 h-2.5" />
              Mock Sandbox Ready
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* Active Environment Selector */}
          <div className="flex items-center gap-1.5 bg-[#090b10] border border-slate-800 rounded-lg px-2 py-1">
            <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0" />
            <select
              value={activeEnvId}
              onChange={(e) => setActiveEnvId(e.target.value)}
              aria-label="Active Environment"
              className="bg-transparent text-xs font-medium text-slate-200 focus:outline-none cursor-pointer pr-1"
            >
              {environments.map((env) => (
                <option key={env.id} value={env.id} className="bg-[#0d1118] text-slate-100">
                  {env.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={() => setCollectionModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-200 transition-colors"
            title="Import / Export Postman Collection JSON"
          >
            <FileJson className="w-3.5 h-3.5 text-orange-400" />
            Import / Export
          </button>

          <button
            type="button"
            onClick={handleResetSandbox}
            className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-xs font-medium text-slate-300 hover:text-white transition-colors"
            title="Reset Mock Sandbox stateful data"
          >
            <RotateCcw className="w-3.5 h-3.5 text-sky-400" />
            Reset Mock DB
          </button>

          <button
            type="button"
            onClick={() => setSplitHorizontal((v) => !v)}
            className="hidden lg:inline-flex p-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white transition-colors"
            title={splitHorizontal ? 'Switch to Vertical Split' : 'Switch to Side-by-Side Split'}
          >
            {splitHorizontal ? (
              <Rows2 className="w-4 h-4" />
            ) : (
              <Columns2 className="w-4 h-4" />
            )}
          </button>
        </div>
      </header>

      {/* Main Workspace */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {sidebarOpen && (
          <div className="w-64 lg:w-72 shrink-0 h-full overflow-hidden">
            <Sidebar
              collections={collections}
              environments={environments}
              activeEnvId={activeEnvId}
              history={history}
              activeRequestId={activeTab.request.id}
              onSelectRequest={handleSelectRequest}
              onAddCollection={handleAddCollection}
              onDeleteCollection={handleDeleteCollection}
              onAddRequestToCollection={handleAddRequestToCollection}
              onDeleteRequest={handleDeleteRequest}
              onSelectHistory={handleSelectHistory}
              onClearHistory={() => {
                setHistory([]);
                showToast('Request history cleared');
              }}
              onSelectEnv={(id) => {
                setActiveEnvId(id);
                const target = environments.find((e) => e.id === id);
                if (target) showToast(`Switched environment to ${target.name}`);
              }}
              onUpdateEnv={(updated) =>
                setEnvironments((prev) =>
                  prev.map((e) => (e.id === updated.id ? updated : e)),
                )
              }
              onAddEnv={(name) => {
                const created: Environment = {
                  id: uid('env'),
                  name,
                  variables: [{ id: uid('var'), key: 'baseUrl', value: '', enabled: true }],
                };
                setEnvironments((prev) => [...prev, created]);
                setActiveEnvId(created.id);
              }}
              onDeleteEnv={(id) => {
                setEnvironments((prev) => {
                  const next = prev.filter((e) => e.id !== id);
                  if (activeEnvId === id && next[0]) setActiveEnvId(next[0].id);
                  return next;
                });
              }}
            />
          </div>
        )}

        {/* Request + Response Split Pane */}
        <main
          className={`flex-1 min-w-0 min-h-0 flex ${
            splitHorizontal ? 'flex-col lg:flex-row' : 'flex-col'
          }`}
        >
          <section
            className={`${
              splitHorizontal
                ? 'h-1/2 lg:h-full lg:w-1/2 border-b lg:border-b-0 lg:border-r'
                : 'h-[48%] border-b'
            } border-slate-800/90 min-h-0 overflow-hidden`}
          >
            <RequestBuilder
              tabs={tabs}
              activeTabId={activeTab.id}
              activeTab={activeTab}
              activeEnv={activeEnv}
              onSelectTab={setActiveTabId}
              onCloseTab={handleCloseTab}
              onNewTab={handleNewTab}
              onChangeRequest={updateActiveTabRequest}
              onSend={() => void handleSend()}
              onSaveToCollection={handleSaveToCollection}
              onOpenCodeModal={() => setCodeModalOpen(true)}
            />
          </section>

          <section
            className={`${
              splitHorizontal ? 'h-1/2 lg:h-full lg:w-1/2' : 'h-[52%]'
            } min-h-0 overflow-hidden`}
          >
            <ResponseInspector
              response={activeTab.response}
              loading={activeTab.loading}
              onTryMockDemo={handleRunMockDemo}
            />
          </section>
        </main>
      </div>

      {/* Status Footer */}
      <footer className="h-6 shrink-0 px-3 border-t border-slate-800/80 bg-[#0b0e14] flex items-center justify-between text-[11px] text-slate-500">
        <div className="flex items-center gap-3">
          <span className="inline-flex items-center gap-1">
            <Terminal className="w-3 h-3 text-orange-400" />
            Env: <strong className="text-slate-300">{activeEnv?.name}</strong>
          </span>
          <span className="hidden sm:inline">
            Send: <kbd className="font-mono text-slate-300">Ctrl/Cmd+Enter</kbd>
          </span>
          <span className="hidden sm:inline">
            Save: <kbd className="font-mono text-slate-300">Ctrl/Cmd+S</kbd>
          </span>
        </div>
        <div className="font-mono text-[10px] text-slate-500">
          mock://api.apiforge.dev • Offline Stateful Sandbox
        </div>
      </footer>

      {/* Toast */}
      {toast && (
        <div className="fixed bottom-8 right-4 z-50 px-3.5 py-2 rounded-lg bg-slate-900 border border-orange-500/40 text-xs font-medium text-slate-100 shadow-xl">
          {toast}
        </div>
      )}

      {/* Modals */}
      <CodeModal
        open={codeModalOpen}
        onClose={() => setCodeModalOpen(false)}
        request={activeTab.request}
        environment={activeEnv}
      />
      <CollectionModal
        open={collectionModalOpen}
        onClose={() => setCollectionModalOpen(false)}
        collections={collections}
        onImportCollection={(col) => {
          setCollections((prev) => [...prev, col]);
          if (col.requests[0]) {
            handleSelectRequest(col.id, col.requests[0]);
          }
          showToast(`Imported collection "${col.name}" (${col.requests.length} requests)`);
        }}
      />
    </div>
  );
}

export default App;
