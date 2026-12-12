import type { AssertionResult, AssertionRule } from '../types/api';

/**
 * Evaluate a simple JSON path like:
 * - "token"
 * - "user.email"
 * - "$.data.items[0].name"
 * - "users.length"
 * - "[0].id"
 */
export function resolveJsonPath(root: unknown, rawPath: string): { found: boolean; value: unknown } {
  if (root === undefined || root === null) {
    return { found: false, value: undefined };
  }

  let path = rawPath.trim();
  if (path.startsWith('$.')) {
    path = path.slice(2);
  } else if (path === '$') {
    return { found: true, value: root };
  } else if (path.startsWith('$')) {
    path = path.slice(1);
  }

  if (!path) {
    return { found: true, value: root };
  }

  const segments: string[] = [];
  const tokenRegex = /[^.[\]]+|\[(\d+|"[^"]+"|'[^']+')\]/g;
  let match: RegExpExecArray | null;
  while ((match = tokenRegex.exec(path)) !== null) {
    if (match[1] !== undefined) {
      segments.push(match[1].replace(/^['"]|['"]$/g, ''));
    } else {
      segments.push(match[0]);
    }
  }

  let current: unknown = root;
  for (const seg of segments) {
    if (current === null || current === undefined) {
      return { found: false, value: undefined };
    }
    if (Array.isArray(current)) {
      if (seg === 'length') {
        current = current.length;
        continue;
      }
      const idx = Number(seg);
      if (!Number.isInteger(idx) || idx < 0 || idx >= current.length) {
        return { found: false, value: undefined };
      }
      current = current[idx];
    } else if (typeof current === 'object') {
      const record = current as Record<string, unknown>;
      if (!Object.prototype.hasOwnProperty.call(record, seg)) {
        return { found: false, value: undefined };
      }
      current = record[seg];
    } else if (typeof current === 'string' && seg === 'length') {
      current = current.length;
    } else {
      return { found: false, value: undefined };
    }
  }

  return { found: true, value: current };
}

function formatVal(val: unknown): string {
  if (val === undefined) return 'undefined';
  if (val === null) return 'null';
  if (typeof val === 'string') return val;
  if (typeof val === 'number' || typeof val === 'boolean') return String(val);
  try {
    return JSON.stringify(val);
  } catch {
    return String(val);
  }
}

export function runAssertions(
  rules: AssertionRule[],
  ctx: {
    status: number;
    durationMs: number;
    headers: Record<string, string>;
    isJson: boolean;
    jsonBody?: unknown;
  },
): AssertionResult[] {
  const enabledRules = rules.filter((r) => r.enabled);
  return enabledRules.map((rule) => {
    const label = buildRuleLabel(rule);

    if (rule.target === 'status') {
      const actualNum = ctx.status;
      const expectedNum = Number(rule.expected);
      let passed = false;
      if (rule.operator === 'equals') passed = actualNum === expectedNum;
      else if (rule.operator === 'not_equals') passed = actualNum !== expectedNum;
      else if (rule.operator === 'less_than') passed = actualNum < expectedNum;
      else passed = String(actualNum) === rule.expected;

      return {
        ruleId: rule.id,
        label,
        passed,
        actual: String(actualNum),
        expected: rule.expected,
      };
    }

    if (rule.target === 'response_time') {
      const threshold = Number(rule.expected);
      const passed =
        Number.isFinite(threshold) &&
        (rule.operator === 'less_than'
          ? ctx.durationMs < threshold
          : rule.operator === 'equals'
            ? ctx.durationMs === threshold
            : ctx.durationMs <= threshold);

      return {
        ruleId: rule.id,
        label,
        passed,
        actual: `${ctx.durationMs} ms`,
        expected: `< ${rule.expected} ms`,
      };
    }

    if (rule.target === 'header') {
      const targetKey = rule.property.trim().toLowerCase();
      const matchedEntry = Object.entries(ctx.headers).find(
        ([k]) => k.toLowerCase() === targetKey,
      );
      const found = Boolean(matchedEntry);
      const val = matchedEntry ? matchedEntry[1] : undefined;

      let passed = false;
      if (rule.operator === 'exists') passed = found;
      else if (rule.operator === 'not_empty') passed = found && Boolean(val && val.trim() !== '');
      else if (rule.operator === 'equals') passed = found && val === rule.expected;
      else if (rule.operator === 'not_equals') passed = !found || val !== rule.expected;
      else if (rule.operator === 'contains')
        passed = found && Boolean(val?.toLowerCase().includes(rule.expected.toLowerCase()));

      return {
        ruleId: rule.id,
        label,
        passed,
        actual: found ? String(val) : '(missing)',
        expected: rule.operator === 'exists' ? 'exists' : rule.expected,
      };
    }

    // json_path
    if (!ctx.isJson) {
      return {
        ruleId: rule.id,
        label,
        passed: false,
        actual: '(response is not valid JSON)',
        expected: rule.operator === 'exists' ? 'exists' : rule.expected,
        error: 'Response body is not JSON',
      };
    }

    const { found, value } = resolveJsonPath(ctx.jsonBody, rule.property);
    const actualStr = found ? formatVal(value) : '(not found)';
    let passed = false;

    if (rule.operator === 'exists') {
      passed = found && value !== undefined;
    } else if (rule.operator === 'not_empty') {
      passed =
        found &&
        value !== undefined &&
        value !== null &&
        (typeof value === 'string'
          ? value.trim().length > 0
          : Array.isArray(value)
            ? value.length > 0
            : typeof value === 'object'
              ? Object.keys(value).length > 0
              : true);
    } else if (rule.operator === 'equals') {
      passed = found && formatVal(value) === rule.expected;
    } else if (rule.operator === 'not_equals') {
      passed = !found || formatVal(value) !== rule.expected;
    } else if (rule.operator === 'contains') {
      passed = found && formatVal(value).toLowerCase().includes(rule.expected.toLowerCase());
    } else if (rule.operator === 'less_than') {
      const n = Number(value);
      const exp = Number(rule.expected);
      passed = found && Number.isFinite(n) && Number.isFinite(exp) && n < exp;
    }

    return {
      ruleId: rule.id,
      label,
      passed,
      actual: actualStr,
      expected:
        rule.operator === 'exists'
          ? 'exists'
          : rule.operator === 'not_empty'
            ? 'not empty'
            : rule.expected,
    };
  });
}

export function buildRuleLabel(rule: AssertionRule): string {
  switch (rule.target) {
    case 'status':
      return `Status ${opText(rule.operator)} ${rule.expected}`;
    case 'response_time':
      return `Response time ${opText(rule.operator)} ${rule.expected} ms`;
    case 'header':
      return `Header "${rule.property}" ${opText(rule.operator)}${
        rule.operator === 'exists' || rule.operator === 'not_empty' ? '' : ` "${rule.expected}"`
      }`;
    case 'json_path':
      return `JSON "${rule.property}" ${opText(rule.operator)}${
        rule.operator === 'exists' || rule.operator === 'not_empty' ? '' : ` "${rule.expected}"`
      }`;
  }
}

function opText(op: AssertionRule['operator']): string {
  switch (op) {
    case 'equals':
      return '==';
    case 'not_equals':
      return '!=';
    case 'exists':
      return 'exists';
    case 'contains':
      return 'contains';
    case 'less_than':
      return '<';
    case 'not_empty':
      return 'is not empty';
  }
}
