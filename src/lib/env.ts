import type { Environment } from '../types/api';

const VAR_REGEX = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g;

export function buildEnvMap(env: Environment | undefined): Record<string, string> {
  const map: Record<string, string> = {};
  if (!env) return map;
  for (const v of env.variables) {
    if (v.enabled && v.key.trim()) {
      map[v.key.trim()] = v.value;
    }
  }
  return map;
}

export function interpolateString(input: string, envMap: Record<string, string>): string {
  if (!input) return input;
  return input.replace(VAR_REGEX, (full, key: string) => {
    if (Object.prototype.hasOwnProperty.call(envMap, key)) {
      return envMap[key];
    }
    return full;
  });
}

export interface VariableReference {
  name: string;
  resolvedValue?: string;
  isDefined: boolean;
}

export function extractVariableReferences(
  input: string,
  envMap: Record<string, string>,
): VariableReference[] {
  if (!input) return [];
  const seen = new Set<string>();
  const refs: VariableReference[] = [];
  let match: RegExpExecArray | null;
  const regex = new RegExp(VAR_REGEX.source, 'g');
  while ((match = regex.exec(input)) !== null) {
    const name = match[1];
    if (!seen.has(name)) {
      seen.add(name);
      const isDefined = Object.prototype.hasOwnProperty.call(envMap, name);
      refs.push({
        name,
        resolvedValue: isDefined ? envMap[name] : undefined,
        isDefined,
      });
    }
  }
  return refs;
}

export function safeBase64Encode(value: string): string {
  try {
    const bytes = new TextEncoder().encode(value);
    let binary = '';
    for (const b of bytes) {
      binary += String.fromCharCode(b);
    }
    return btoa(binary);
  } catch {
    return btoa(value);
  }
}
