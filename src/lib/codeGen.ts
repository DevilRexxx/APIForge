import type { ApiRequest, Environment } from '../types/api';
import { resolveRequest } from './httpClient';

export type CodeLanguage = 'curl' | 'fetch' | 'axios' | 'python' | 'go';

export const CODE_LANGUAGES: { id: CodeLanguage; label: string }[] = [
  { id: 'curl', label: 'cURL' },
  { id: 'fetch', label: 'JavaScript fetch' },
  { id: 'axios', label: 'Axios' },
  { id: 'python', label: 'Python requests' },
  { id: 'go', label: 'Go net/http' },
];

export function generateCodeSnippet(
  req: ApiRequest,
  env: Environment | undefined,
  lang: CodeLanguage,
): string {
  const resolved = resolveRequest(req, env);
  const { method, url, headers, bodyText } = resolved;

  switch (lang) {
    case 'curl':
      return toCurl(method, url, headers, bodyText);
    case 'fetch':
      return toFetch(method, url, headers, bodyText);
    case 'axios':
      return toAxios(method, url, headers, bodyText);
    case 'python':
      return toPython(method, url, headers, bodyText);
    case 'go':
      return toGo(method, url, headers, bodyText);
  }
}

function escapeSingleQuote(s: string): string {
  return s.replace(/'/g, `'\\''`);
}

function toCurl(
  method: string,
  url: string,
  headers: Record<string, string>,
  bodyText?: string,
): string {
  const lines = [`curl -X ${method} '${escapeSingleQuote(url)}'`];
  for (const [k, v] of Object.entries(headers)) {
    lines.push(`  -H '${escapeSingleQuote(k)}: ${escapeSingleQuote(v)}'`);
  }
  if (bodyText !== undefined && bodyText !== '') {
    lines.push(`  -d '${escapeSingleQuote(bodyText)}'`);
  }
  return lines.join(' \\\n');
}

function toFetch(
  method: string,
  url: string,
  headers: Record<string, string>,
  bodyText?: string,
): string {
  const hasHeaders = Object.keys(headers).length > 0;
  const opts: string[] = [`  method: '${method}',`];
  if (hasHeaders) {
    opts.push(`  headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n  ')},`);
  }
  if (bodyText !== undefined && bodyText !== '') {
    opts.push(`  body: ${JSON.stringify(bodyText)},`);
  }

  return `const response = await fetch(${JSON.stringify(url)}, {\n${opts.join('\n')}\n});\n\nconst data = await response.json();\nconsole.log(response.status, data);`;
}

function toAxios(
  method: string,
  url: string,
  headers: Record<string, string>,
  bodyText?: string,
): string {
  const lines: string[] = [`import axios from 'axios';`, '', `const response = await axios({`];
  lines.push(`  method: '${method.toLowerCase()}',`);
  lines.push(`  url: ${JSON.stringify(url)},`);
  if (Object.keys(headers).length > 0) {
    lines.push(`  headers: ${JSON.stringify(headers, null, 4).replace(/\n/g, '\n  ')},`);
  }
  if (bodyText !== undefined && bodyText !== '') {
    try {
      const parsed = JSON.parse(bodyText);
      lines.push(`  data: ${JSON.stringify(parsed, null, 4).replace(/\n/g, '\n  ')},`);
    } catch {
      lines.push(`  data: ${JSON.stringify(bodyText)},`);
    }
  }
  lines.push(`});`, '', `console.log(response.status, response.data);`);
  return lines.join('\n');
}

function toPython(
  method: string,
  url: string,
  headers: Record<string, string>,
  bodyText?: string,
): string {
  const lines = [`import requests`, '', `url = ${JSON.stringify(url)}`];
  if (Object.keys(headers).length > 0) {
    lines.push(`headers = ${JSON.stringify(headers, null, 4)}`);
  } else {
    lines.push(`headers = {}`);
  }

  let bodyArg = '';
  if (bodyText !== undefined && bodyText !== '') {
    try {
      const parsed = JSON.parse(bodyText);
      lines.push(`payload = ${toPythonLiteral(parsed, 0)}`);
      bodyArg = ', json=payload';
    } catch {
      lines.push(`payload = ${JSON.stringify(bodyText)}`);
      bodyArg = ', data=payload';
    }
  }

  lines.push(
    '',
    `response = requests.request("${method}", url, headers=headers${bodyArg}, timeout=15)`,
    `print(response.status_code)`,
    `print(response.text)`,
  );
  return lines.join('\n');
}

function toPythonLiteral(val: unknown, indent: number): string {
  if (val === null) return 'None';
  if (val === true) return 'True';
  if (val === false) return 'False';
  if (typeof val === 'number' || typeof val === 'string') return JSON.stringify(val);
  const pad = '    '.repeat(indent + 1);
  const closePad = '    '.repeat(indent);
  if (Array.isArray(val)) {
    if (val.length === 0) return '[]';
    return `[\n${val.map((v) => `${pad}${toPythonLiteral(v, indent + 1)}`).join(',\n')}\n${closePad}]`;
  }
  const entries = Object.entries(val as Record<string, unknown>);
  if (entries.length === 0) return '{}';
  return `{\n${entries
    .map(([k, v]) => `${pad}${JSON.stringify(k)}: ${toPythonLiteral(v, indent + 1)}`)
    .join(',\n')}\n${closePad}}`;
}

function toGo(
  method: string,
  url: string,
  headers: Record<string, string>,
  bodyText?: string,
): string {
  const hasBody = bodyText !== undefined && bodyText !== '';
  const imports = ['"fmt"', '"io"', '"net/http"'];
  if (hasBody) imports.push('"strings"');

  const lines = [
    'package main',
    '',
    'import (',
    ...imports.map((imp) => `\t${imp}`),
    ')',
    '',
    'func main() {',
  ];

  if (hasBody) {
    lines.push(`\tpayload := strings.NewReader(${JSON.stringify(bodyText)})`);
    lines.push(`\treq, err := http.NewRequest("${method}", ${JSON.stringify(url)}, payload)`);
  } else {
    lines.push(`\treq, err := http.NewRequest("${method}", ${JSON.stringify(url)}, nil)`);
  }

  lines.push('\tif err != nil {', '\t\tpanic(err)', '\t}');

  for (const [k, v] of Object.entries(headers)) {
    lines.push(`\treq.Header.Set(${JSON.stringify(k)}, ${JSON.stringify(v)})`);
  }

  lines.push(
    '',
    '\tclient := &http.Client{}',
    '\tresp, err := client.Do(req)',
    '\tif err != nil {',
    '\t\tpanic(err)',
    '\t}',
    '\tdefer resp.Body.Close()',
    '',
    '\tbody, _ := io.ReadAll(resp.Body)',
    '\tfmt.Println(resp.StatusCode, string(body))',
    '}',
  );

  return lines.join('\n');
}
