import type { HttpMethod } from '../types/api';

export const HTTP_METHODS: HttpMethod[] = [
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
];

export const METHOD_BADGE_CLASSES: Record<HttpMethod, string> = {
  GET: 'text-emerald-400 bg-emerald-500/10 border-emerald-500/25',
  POST: 'text-amber-400 bg-amber-500/10 border-amber-500/25',
  PUT: 'text-sky-400 bg-sky-500/10 border-sky-500/25',
  PATCH: 'text-violet-400 bg-violet-500/10 border-violet-500/25',
  DELETE: 'text-rose-400 bg-rose-500/10 border-rose-500/25',
  HEAD: 'text-cyan-400 bg-cyan-500/10 border-cyan-500/25',
  OPTIONS: 'text-slate-300 bg-slate-500/15 border-slate-500/30',
};

export const METHOD_TEXT_CLASSES: Record<HttpMethod, string> = {
  GET: 'text-emerald-400',
  POST: 'text-amber-400',
  PUT: 'text-sky-400',
  PATCH: 'text-violet-400',
  DELETE: 'text-rose-400',
  HEAD: 'text-cyan-400',
  OPTIONS: 'text-slate-300',
};

export function getStatusBadgeClass(status: number): string {
  if (status === 0) return 'text-rose-300 bg-rose-500/15 border-rose-500/30';
  if (status >= 200 && status < 300) return 'text-emerald-300 bg-emerald-500/15 border-emerald-500/30';
  if (status >= 300 && status < 400) return 'text-sky-300 bg-sky-500/15 border-sky-500/30';
  if (status >= 400 && status < 500) return 'text-amber-300 bg-amber-500/15 border-amber-500/30';
  return 'text-rose-300 bg-rose-500/15 border-rose-500/30';
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatRelativeTime(iso: string): string {
  const diffSec = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (diffSec < 10) return 'just now';
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return new Date(iso).toLocaleDateString();
}
