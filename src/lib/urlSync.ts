import type { KeyValueItem } from '../types/api';
import { uid } from './id';

/**
 * Parse query string from a raw URL string into KeyValueItem rows,
 * preserving disabled params that were already in the table.
 */
export function parseUrlToParams(url: string, existingParams: KeyValueItem[]): KeyValueItem[] {
  const qIndex = url.indexOf('?');
  const disabledExisting = existingParams.filter((p) => !p.enabled);

  if (qIndex === -1) {
    return disabledExisting;
  }

  const queryPart = url.slice(qIndex + 1).split('#')[0];
  if (!queryPart.trim()) {
    return disabledExisting;
  }

  const pairs = queryPart.split('&').filter((segment) => segment.length > 0);
  const parsed: KeyValueItem[] = pairs.map((segment, idx) => {
    const eqIdx = segment.indexOf('=');
    const rawKey = eqIdx === -1 ? segment : segment.slice(0, eqIdx);
    const rawVal = eqIdx === -1 ? '' : segment.slice(eqIdx + 1);
    const key = safeDecode(rawKey);
    const value = safeDecode(rawVal);

    const match = existingParams.find((p) => p.enabled && p.key === key && idx >= 0);
    return {
      id: match?.id ?? uid('prm'),
      key,
      value,
      description: match?.description,
      enabled: true,
    };
  });

  return [...parsed, ...disabledExisting];
}

/**
 * Rebuild URL string from base URL + enabled KeyValueItem params,
 * preserving {{variable}} tokens unencoded.
 */
export function syncParamsToUrl(url: string, params: KeyValueItem[]): string {
  const hashIndex = url.indexOf('#');
  const hashPart = hashIndex === -1 ? '' : url.slice(hashIndex);
  const withoutHash = hashIndex === -1 ? url : url.slice(0, hashIndex);

  const qIndex = withoutHash.indexOf('?');
  const base = qIndex === -1 ? withoutHash : withoutHash.slice(0, qIndex);

  const enabled = params.filter((p) => p.enabled && (p.key.trim() !== '' || p.value.trim() !== ''));
  if (enabled.length === 0) {
    return `${base}${hashPart}`;
  }

  const query = enabled
    .map((p) => {
      const k = encodePreservingVars(p.key);
      const v = encodePreservingVars(p.value);
      return v === '' && !p.value ? k : `${k}=${v}`;
    })
    .join('&');

  return `${base}?${query}${hashPart}`;
}

function safeDecode(str: string): string {
  try {
    return decodeURIComponent(str.replace(/\+/g, ' '));
  } catch {
    return str;
  }
}

function encodePreservingVars(str: string): string {
  // Split around {{...}} tokens so variable placeholders stay readable in URL bar
  const parts = str.split(/(\{\{[^}]+\}\})/g);
  return parts
    .map((part) => {
      if (part.startsWith('{{') && part.endsWith('}}')) {
        return part;
      }
      return encodeURIComponent(part);
    })
    .join('');
}
