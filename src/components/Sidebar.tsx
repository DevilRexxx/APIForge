import { useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronRight,
  Clock,
  Folder,
  FolderPlus,
  History,
  Layers,
  Plus,
  Search,
  Sliders,
  Trash2,
} from 'lucide-react';
import type { ApiRequest, Collection, Environment, HistoryEntry } from '../types/api';
import { uid } from '../lib/id';
import { formatRelativeTime, getStatusBadgeClass, METHOD_BADGE_CLASSES } from '../lib/styles';

interface SidebarProps {
  collections: Collection[];
  environments: Environment[];
  activeEnvId: string;
  history: HistoryEntry[];
  activeRequestId: string;
  onSelectRequest: (collectionId: string, req: ApiRequest) => void;
  onAddCollection: (name: string) => void;
  onDeleteCollection: (collectionId: string) => void;
  onAddRequestToCollection: (collectionId: string) => void;
  onDeleteRequest: (collectionId: string, requestId: string) => void;
  onSelectHistory: (entry: HistoryEntry) => void;
  onClearHistory: () => void;
  onSelectEnv: (envId: string) => void;
  onUpdateEnv: (env: Environment) => void;
  onAddEnv: (name: string) => void;
  onDeleteEnv: (envId: string) => void;
}

type SideTab = 'collections' | 'history' | 'environments';

export function Sidebar({
  collections,
  environments,
  activeEnvId,
  history,
  activeRequestId,
  onSelectRequest,
  onAddCollection,
  onDeleteCollection,
  onAddRequestToCollection,
  onDeleteRequest,
  onSelectHistory,
  onClearHistory,
  onSelectEnv,
  onUpdateEnv,
  onAddEnv,
  onDeleteEnv,
}: SidebarProps) {
  const [sideTab, setSideTab] = useState<SideTab>('collections');
  const [search, setSearch] = useState('');
  const [collapsedCols, setCollapsedCols] = useState<Record<string, boolean>>({});
  const [newColName, setNewColName] = useState('');
  const [creatingCol, setCreatingCol] = useState(false);
  const [newEnvName, setNewEnvName] = useState('');
  const [creatingEnv, setCreatingEnv] = useState(false);
  const [editingEnvId, setEditingEnvId] = useState<string>(activeEnvId);

  const toggleCol = (id: string) => {
    setCollapsedCols((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleCreateCol = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newColName.trim()) return;
    onAddCollection(newColName.trim());
    setNewColName('');
    setCreatingCol(false);
  };

  const handleCreateEnv = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEnvName.trim()) return;
    onAddEnv(newEnvName.trim());
    setNewEnvName('');
    setCreatingEnv(false);
  };

  const editingEnv =
    environments.find((e) => e.id === editingEnvId) ??
    environments.find((e) => e.id === activeEnvId) ??
    environments[0];

  const filteredCollections = collections
    .map((col) => {
      if (!search.trim()) return col;
      const q = search.toLowerCase();
      const matchingReqs = col.requests.filter(
        (r) =>
          r.name.toLowerCase().includes(q) ||
          r.url.toLowerCase().includes(q) ||
          r.method.toLowerCase().includes(q),
      );
      if (col.name.toLowerCase().includes(q)) return col;
      return { ...col, requests: matchingReqs };
    })
    .filter((col) => !search.trim() || col.requests.length > 0 || col.name.toLowerCase().includes(search.toLowerCase()));

  return (
    <aside className="flex flex-col h-full bg-[#0d1118] border-r border-slate-800/80 select-none">
      {/* Sidebar Nav Tabs */}
      <div className="grid grid-cols-3 border-b border-slate-800/80 bg-[#0b0e14]">
        <button
          type="button"
          onClick={() => setSideTab('collections')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors ${
            sideTab === 'collections'
              ? 'border-orange-500 text-white bg-[#0d1118]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          Collections
        </button>
        <button
          type="button"
          onClick={() => setSideTab('history')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors ${
            sideTab === 'history'
              ? 'border-orange-500 text-white bg-[#0d1118]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <History className="w-3.5 h-3.5" />
          History
          {history.length > 0 && (
            <span className="text-[10px] px-1.5 rounded-full bg-slate-800 text-slate-300">
              {history.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setSideTab('environments')}
          className={`flex items-center justify-center gap-1.5 py-2.5 text-xs font-medium border-b-2 transition-colors ${
            sideTab === 'environments'
              ? 'border-orange-500 text-white bg-[#0d1118]'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <Sliders className="w-3.5 h-3.5" />
          Env
        </button>
      </div>

      {/* COLLECTIONS TAB */}
      {sideTab === 'collections' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 border-b border-slate-800/80 space-y-2">
            <div className="flex items-center gap-1.5">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Filter requests..."
                  className="w-full pl-8 pr-2.5 py-1.5 rounded-md bg-[#090b10] border border-slate-800 text-xs text-slate-200 placeholder:text-slate-600 focus:outline-none focus:border-orange-500/60"
                />
              </div>
              <button
                type="button"
                onClick={() => setCreatingCol((v) => !v)}
                className="p-1.5 rounded-md bg-slate-800/80 hover:bg-slate-800 border border-slate-700/80 text-slate-300 hover:text-white transition-colors"
                title="New Collection"
              >
                <FolderPlus className="w-4 h-4 text-orange-400" />
              </button>
            </div>

            {creatingCol && (
              <form onSubmit={handleCreateCol} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="Collection name..."
                  autoFocus
                  className="flex-1 px-2.5 py-1 rounded bg-[#090b10] border border-orange-500/50 text-xs text-slate-100 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2 py-1 rounded bg-orange-500 text-slate-950 text-xs font-semibold"
                >
                  Add
                </button>
              </form>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {filteredCollections.length === 0 ? (
              <p className="text-xs text-slate-500 text-center py-8">No matching requests.</p>
            ) : (
              filteredCollections.map((col) => {
                const isCollapsed = Boolean(collapsedCols[col.id]) && !search.trim();
                return (
                  <div key={col.id} className="space-y-0.5">
                    <div className="group flex items-center justify-between px-2 py-1.5 rounded-md hover:bg-slate-800/60 cursor-pointer">
                      <div
                        onClick={() => toggleCol(col.id)}
                        className="flex items-center gap-1.5 min-w-0 flex-1"
                      >
                        {isCollapsed ? (
                          <ChevronRight className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        ) : (
                          <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                        )}
                        <Folder className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                        <span className="text-xs font-semibold text-slate-200 truncate">
                          {col.name}
                        </span>
                        <span className="text-[10px] text-slate-500 font-mono">
                          ({col.requests.length})
                        </span>
                      </div>

                      <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={() => onAddRequestToCollection(col.id)}
                          className="p-1 rounded text-slate-400 hover:text-emerald-400 hover:bg-slate-800"
                          title="Add Request to Collection"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        {collections.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteCollection(col.id)}
                            className="p-1 rounded text-slate-400 hover:text-rose-400 hover:bg-slate-800"
                            title="Delete Collection"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>

                    {!isCollapsed && (
                      <div className="pl-3 space-y-0.5 border-l border-slate-800/80 ml-3.5">
                        {col.requests.map((req) => {
                          const isSelected = req.id === activeRequestId;
                          return (
                            <div
                              key={req.id}
                              onClick={() => onSelectRequest(col.id, req)}
                              className={`group flex items-center justify-between gap-2 px-2 py-1.5 rounded-md cursor-pointer transition-colors ${
                                isSelected
                                  ? 'bg-orange-500/10 border border-orange-500/30 text-white'
                                  : 'hover:bg-slate-800/50 border border-transparent text-slate-300'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <span
                                  className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold w-12 text-center shrink-0 ${
                                    METHOD_BADGE_CLASSES[req.method]
                                  }`}
                                >
                                  {req.method}
                                </span>
                                <span className="text-xs truncate">{req.name}</span>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteRequest(col.id, req.id);
                                }}
                                className="opacity-0 group-hover:opacity-100 p-1 rounded text-slate-500 hover:text-rose-400"
                                title="Delete Request"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* HISTORY TAB */}
      {sideTab === 'history' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-800/80 text-xs">
            <span className="text-slate-400 font-medium">Recent Requests</span>
            {history.length > 0 && (
              <button
                type="button"
                onClick={onClearHistory}
                className="text-[11px] text-rose-400 hover:text-rose-300"
              >
                Clear All
              </button>
            )}
          </div>

          <div className="flex-1 overflow-y-auto p-2 space-y-1.5">
            {history.length === 0 ? (
              <div className="text-center py-10 px-4 text-xs text-slate-500 space-y-1">
                <Clock className="w-6 h-6 mx-auto text-slate-600 mb-2" />
                <p>No requests sent yet.</p>
                <p>Sent requests will appear here automatically.</p>
              </div>
            ) : (
              history.map((entry) => (
                <div
                  key={entry.id}
                  onClick={() => onSelectHistory(entry)}
                  className="p-2 rounded-lg bg-[#090b10] hover:bg-slate-900 border border-slate-800/80 hover:border-slate-700 cursor-pointer space-y-1 transition-colors"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[9px] font-mono font-bold ${
                        METHOD_BADGE_CLASSES[entry.request.method]
                      }`}
                    >
                      {entry.request.method}
                    </span>
                    <span
                      className={`px-1.5 py-0.5 rounded border text-[10px] font-mono ${getStatusBadgeClass(
                        entry.status,
                      )}`}
                    >
                      {entry.status === 0 ? 'ERR' : entry.status}
                    </span>
                  </div>
                  <div className="text-xs font-mono text-slate-200 truncate">
                    {entry.request.url}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>{entry.durationMs} ms</span>
                    <span>{formatRelativeTime(entry.timestamp)}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* ENVIRONMENTS TAB */}
      {sideTab === 'environments' && (
        <div className="flex-1 flex flex-col min-h-0">
          <div className="p-2.5 border-b border-slate-800/80 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">Environments</span>
              <button
                type="button"
                onClick={() => setCreatingEnv((v) => !v)}
                className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-slate-200"
              >
                <Plus className="w-3 h-3 text-orange-400" />
                New
              </button>
            </div>

            {creatingEnv && (
              <form onSubmit={handleCreateEnv} className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newEnvName}
                  onChange={(e) => setNewEnvName(e.target.value)}
                  placeholder="Environment name..."
                  autoFocus
                  className="flex-1 px-2 py-1 rounded bg-[#090b10] border border-orange-500/50 text-xs text-slate-100 focus:outline-none"
                />
                <button
                  type="submit"
                  className="px-2 py-1 rounded bg-orange-500 text-slate-950 text-xs font-semibold"
                >
                  Add
                </button>
              </form>
            )}

            <div className="space-y-1">
              {environments.map((env) => {
                const isActive = env.id === activeEnvId;
                const isEditing = env.id === editingEnv?.id;
                return (
                  <div
                    key={env.id}
                    onClick={() => setEditingEnvId(env.id)}
                    className={`flex items-center justify-between px-2.5 py-1.5 rounded-md text-xs cursor-pointer border transition-colors ${
                      isEditing
                        ? 'bg-slate-800/80 border-slate-700 text-white'
                        : 'bg-[#090b10] border-slate-800/70 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          isActive ? 'bg-emerald-400' : 'bg-slate-600'
                        }`}
                      />
                      <span className="truncate font-medium">{env.name}</span>
                    </div>
                    <div className="flex items-center gap-1">
                      {!isActive && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onSelectEnv(env.id);
                          }}
                          className="px-1.5 py-0.5 rounded bg-orange-500/15 hover:bg-orange-500/25 text-orange-300 text-[10px] font-medium"
                        >
                          Use
                        </button>
                      )}
                      {isActive && (
                        <span className="text-[10px] text-emerald-400 font-semibold px-1">
                          Active
                        </span>
                      )}
                      {environments.length > 1 && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onDeleteEnv(env.id);
                          }}
                          className="p-0.5 text-slate-500 hover:text-rose-400"
                          title="Delete environment"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {editingEnv && (
            <div className="flex-1 overflow-y-auto p-2.5 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span>
                  Variables for <strong className="text-slate-200">{editingEnv.name}</strong>
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateEnv({
                      ...editingEnv,
                      variables: [
                        ...editingEnv.variables,
                        { id: uid('var'), key: '', value: '', enabled: true },
                      ],
                    })
                  }
                  className="text-orange-400 hover:text-orange-300 inline-flex items-center gap-0.5"
                >
                  <Plus className="w-3 h-3" /> Var
                </button>
              </div>

              <div className="space-y-1.5">
                {editingEnv.variables.map((v) => (
                  <div
                    key={v.id}
                    className="p-2 rounded-md bg-[#090b10] border border-slate-800 space-y-1.5"
                  >
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEnv({
                            ...editingEnv,
                            variables: editingEnv.variables.map((item) =>
                              item.id === v.id ? { ...item, enabled: !item.enabled } : item,
                            ),
                          })
                        }
                        className={`w-3.5 h-3.5 rounded border flex items-center justify-center shrink-0 ${
                          v.enabled
                            ? 'bg-orange-500 border-orange-500 text-slate-950'
                            : 'border-slate-700 text-transparent'
                        }`}
                      >
                        <Check className="w-2.5 h-2.5 stroke-[3]" />
                      </button>
                      <input
                        type="text"
                        value={v.key}
                        onChange={(e) =>
                          onUpdateEnv({
                            ...editingEnv,
                            variables: editingEnv.variables.map((item) =>
                              item.id === v.id ? { ...item, key: e.target.value } : item,
                            ),
                          })
                        }
                        placeholder="variableKey"
                        className="flex-1 min-w-0 bg-transparent text-xs font-mono text-sky-300 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateEnv({
                            ...editingEnv,
                            variables: editingEnv.variables.filter((item) => item.id !== v.id),
                          })
                        }
                        className="text-slate-600 hover:text-rose-400"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={v.value}
                      onChange={(e) =>
                        onUpdateEnv({
                          ...editingEnv,
                          variables: editingEnv.variables.map((item) =>
                            item.id === v.id ? { ...item, value: e.target.value } : item,
                          ),
                        })
                      }
                      placeholder="value"
                      className="w-full px-2 py-1 rounded bg-[#0d1118] border border-slate-800/80 text-[11px] font-mono text-emerald-300 focus:outline-none focus:border-orange-500/50"
                    />
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </aside>
  );
}
