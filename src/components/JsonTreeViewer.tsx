import { useState } from 'react';
import { Check, ChevronDown, ChevronRight, Copy, Maximize2, Minimize2 } from 'lucide-react';

interface JsonTreeViewerProps {
  data: unknown;
  rawText: string;
}

export function JsonTreeViewer({ data, rawText }: JsonTreeViewerProps) {
  const [expandAllKey, setExpandAllKey] = useState<{ version: number; expanded: boolean }>({
    version: 0,
    expanded: true,
  });
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(rawText);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-1.5 border-b border-slate-800/80 bg-[#0d1118] text-xs">
        <span className="text-slate-400 font-mono">application/json</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setExpandAllKey((s) => ({ version: s.version + 1, expanded: true }))}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            title="Expand all nodes"
          >
            <Maximize2 className="w-3 h-3" />
            Expand
          </button>
          <button
            type="button"
            onClick={() => setExpandAllKey((s) => ({ version: s.version + 1, expanded: false }))}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
            title="Collapse all nodes"
          >
            <Minimize2 className="w-3 h-3" />
            Collapse
          </button>
          <button
            type="button"
            onClick={handleCopy}
            className="inline-flex items-center gap-1 px-2 py-1 rounded text-slate-300 hover:text-white hover:bg-slate-800 transition-colors"
          >
            {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
            {copied ? 'Copied' : 'Copy'}
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto p-3 font-mono text-[13px] leading-6 select-text">
        <JsonNode
          key={expandAllKey.version}
          value={data}
          depth={0}
          defaultExpanded={expandAllKey.expanded}
          isLast
        />
      </div>
    </div>
  );
}

interface JsonNodeProps {
  name?: string;
  value: unknown;
  depth: number;
  defaultExpanded: boolean;
  isLast: boolean;
}

function JsonNode({ name, value, depth, defaultExpanded, isLast }: JsonNodeProps) {
  const [expanded, setExpanded] = useState(depth === 0 ? true : defaultExpanded);
  const comma = isLast ? '' : ',';

  if (value === null || typeof value !== 'object') {
    return (
      <div className="flex items-start pl-4 hover:bg-slate-800/35 rounded px-1">
        {name !== undefined && (
          <span className="text-sky-300 mr-1.5 shrink-0">&quot;{name}&quot;:</span>
        )}
        <PrimitiveValue value={value} />
        <span className="text-slate-500">{comma}</span>
      </div>
    );
  }

  const isArray = Array.isArray(value);
  const entries = isArray
    ? (value as unknown[]).map((v, i) => [String(i), v] as const)
    : Object.entries(value as Record<string, unknown>);
  const openBracket = isArray ? '[' : '{';
  const closeBracket = isArray ? ']' : '}';

  if (entries.length === 0) {
    return (
      <div className="flex items-start pl-4 hover:bg-slate-800/35 rounded px-1">
        {name !== undefined && (
          <span className="text-sky-300 mr-1.5">&quot;{name}&quot;:</span>
        )}
        <span className="text-slate-300">
          {openBracket}
          {closeBracket}
        </span>
        <span className="text-slate-500">{comma}</span>
      </div>
    );
  }

  return (
    <div>
      <div
        onClick={() => setExpanded((e) => !e)}
        className="flex items-center cursor-pointer hover:bg-slate-800/40 rounded px-1 group"
      >
        <span className="w-4 h-4 inline-flex items-center justify-center text-slate-500 group-hover:text-slate-300 shrink-0">
          {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronRight className="w-3.5 h-3.5" />}
        </span>
        {name !== undefined && (
          <span className="text-sky-300 mr-1.5">&quot;{name}&quot;:</span>
        )}
        <span className="text-slate-300">{openBracket}</span>
        {!expanded && (
          <span className="text-slate-500 text-xs mx-1.5 px-1.5 py-0.2 bg-slate-800/80 rounded">
            {isArray ? `${entries.length} items` : `${entries.length} keys`}
          </span>
        )}
        {!expanded && (
          <span className="text-slate-300">
            {closeBracket}
            <span className="text-slate-500">{comma}</span>
          </span>
        )}
      </div>

      {expanded && (
        <div className="pl-5 border-l border-slate-800/80 ml-2">
          {entries.map(([k, v], idx) => (
            <JsonNode
              key={k}
              name={isArray ? undefined : k}
              value={v}
              depth={depth + 1}
              defaultExpanded={defaultExpanded}
              isLast={idx === entries.length - 1}
            />
          ))}
        </div>
      )}

      {expanded && (
        <div className="pl-4 text-slate-300">
          {closeBracket}
          <span className="text-slate-500">{comma}</span>
        </div>
      )}
    </div>
  );
}

function PrimitiveValue({ value }: { value: unknown }) {
  if (value === null) {
    return <span className="text-rose-400 italic">null</span>;
  }
  if (typeof value === 'boolean') {
    return <span className="text-amber-400">{String(value)}</span>;
  }
  if (typeof value === 'number') {
    return <span className="text-violet-300">{String(value)}</span>;
  }
  const str = String(value);
  return <span className="text-emerald-300 break-all">&quot;{str}&quot;</span>;
}
