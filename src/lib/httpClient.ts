import type { ApiRequest, Environment, ResponseData } from '../types/api';
import { runAssertions } from './assertions';
import { buildEnvMap, interpolateString, safeBase64Encode } from './env';
import { executeMockRequest, isMockUrl } from './mockSandbox';

export interface ResolvedRequest {
  method: ApiRequest['method'];
  url: string;
  headers: Record<string, string>;
  bodyText?: string;
}

export function resolveRequest(req: ApiRequest, env: Environment | undefined): ResolvedRequest {
  const envMap = buildEnvMap(env);

  // Interpolate URL
  let url = interpolateString(req.url.trim(), envMap);
  if (!/^[a-zA-Z][a-zA-Z\d+\-.]*:\/\//.test(url) && url.length > 0) {
    url = `https://${url}`;
  }

  // Headers
  const headers: Record<string, string> = {};
  for (const h of req.headers) {
    if (h.enabled && h.key.trim()) {
      headers[interpolateString(h.key.trim(), envMap)] = interpolateString(h.value, envMap);
    }
  }

  // Auth
  if (req.auth.type === 'bearer') {
    const token = interpolateString(req.auth.bearerToken, envMap).trim();
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }
  } else if (req.auth.type === 'basic') {
    const user = interpolateString(req.auth.basicUsername, envMap);
    const pass = interpolateString(req.auth.basicPassword, envMap);
    if (user || pass) {
      headers['Authorization'] = `Basic ${safeBase64Encode(`${user}:${pass}`)}`;
    }
  } else if (req.auth.type === 'apikey') {
    const keyName = interpolateString(req.auth.apiKeyName, envMap).trim();
    const keyVal = interpolateString(req.auth.apiKeyValue, envMap);
    if (keyName) {
      if (req.auth.apiKeyIn === 'header') {
        headers[keyName] = keyVal;
      } else {
        const sep = url.includes('?') ? '&' : '?';
        url = `${url}${sep}${encodeURIComponent(keyName)}=${encodeURIComponent(keyVal)}`;
      }
    }
  }

  // Body (skip for GET / HEAD)
  let bodyText: string | undefined;
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    if (req.body.mode === 'json') {
      bodyText = interpolateString(req.body.json, envMap);
      if (!hasHeaderIgnoreCase(headers, 'content-type')) {
        headers['Content-Type'] = 'application/json';
      }
    } else if (req.body.mode === 'graphql') {
      const query = interpolateString(req.body.graphqlQuery, envMap);
      const varsRaw = interpolateString(req.body.graphqlVariables || '{}', envMap);
      let variables: unknown = {};
      try {
        variables = varsRaw.trim() ? JSON.parse(varsRaw) : {};
      } catch {
        variables = {};
      }
      bodyText = JSON.stringify({ query, variables });
      if (!hasHeaderIgnoreCase(headers, 'content-type')) {
        headers['Content-Type'] = 'application/json';
      }
    } else if (req.body.mode === 'urlencoded') {
      const sp = new URLSearchParams();
      for (const item of req.body.urlencoded) {
        if (item.enabled && item.key.trim()) {
          sp.append(
            interpolateString(item.key.trim(), envMap),
            interpolateString(item.value, envMap),
          );
        }
      }
      bodyText = sp.toString();
      if (!hasHeaderIgnoreCase(headers, 'content-type')) {
        headers['Content-Type'] = 'application/x-www-form-urlencoded';
      }
    } else if (req.body.mode === 'raw') {
      bodyText = interpolateString(req.body.raw, envMap);
      if (!hasHeaderIgnoreCase(headers, 'content-type')) {
        headers['Content-Type'] = req.body.rawLanguage || 'text/plain';
      }
    }
  }

  return {
    method: req.method,
    url,
    headers,
    bodyText,
  };
}

function hasHeaderIgnoreCase(headers: Record<string, string>, name: string): boolean {
  const lower = name.toLowerCase();
  return Object.keys(headers).some((k) => k.toLowerCase() === lower);
}

export async function executeApiRequest(
  req: ApiRequest,
  env: Environment | undefined,
): Promise<ResponseData> {
  const resolved = resolveRequest(req, env);
  const timestamp = new Date().toISOString();

  if (isMockUrl(resolved.url)) {
    const { response, durationMs } = await executeMockRequest({
      method: resolved.method,
      url: resolved.url,
      headers: resolved.headers,
      bodyText: resolved.bodyText,
    });

    const bodyText =
      response.body === null || response.body === undefined
        ? ''
        : typeof response.body === 'string'
          ? response.body
          : JSON.stringify(response.body, null, 2);

    const isJson = response.body !== null && typeof response.body === 'object';
    const sizeBytes = new TextEncoder().encode(bodyText).length;

    const assertions = runAssertions(req.assertions, {
      status: response.status,
      durationMs,
      headers: response.headers,
      isJson,
      jsonBody: response.body,
    });

    return {
      status: response.status,
      statusText: response.statusText,
      headers: response.headers,
      bodyText,
      jsonBody: isJson ? response.body : undefined,
      isJson,
      durationMs,
      sizeBytes,
      source: 'mock',
      resolvedUrl: resolved.url,
      timestamp,
      assertions,
    };
  }

  // Real browser fetch()
  const started = performance.now();
  try {
    const res = await fetch(resolved.url, {
      method: resolved.method,
      headers: resolved.headers,
      body: resolved.bodyText,
    });
    const bodyText = await res.text();
    const durationMs = Math.max(1, Math.round(performance.now() - started));
    const sizeBytes = new TextEncoder().encode(bodyText).length;

    const resHeaders: Record<string, string> = {};
    res.headers.forEach((value, key) => {
      resHeaders[key] = value;
    });

    let isJson = false;
    let jsonBody: unknown;
    try {
      if (bodyText.trim()) {
        jsonBody = JSON.parse(bodyText);
        isJson = true;
      }
    } catch {
      isJson = false;
    }

    const assertions = runAssertions(req.assertions, {
      status: res.status,
      durationMs,
      headers: resHeaders,
      isJson,
      jsonBody,
    });

    return {
      status: res.status,
      statusText: res.statusText || 'OK',
      headers: resHeaders,
      bodyText,
      jsonBody,
      isJson,
      durationMs,
      sizeBytes,
      source: 'network',
      resolvedUrl: resolved.url,
      timestamp,
      assertions,
    };
  } catch (err) {
    const durationMs = Math.max(1, Math.round(performance.now() - started));
    const msg = err instanceof Error ? err.message : String(err);
    const isCorsLikely =
      msg.toLowerCase().includes('failed to fetch') ||
      msg.toLowerCase().includes('networkerror') ||
      msg.toLowerCase().includes('load failed');

    return {
      status: 0,
      statusText: 'Network / CORS Error',
      headers: {},
      bodyText: '',
      isJson: false,
      durationMs,
      sizeBytes: 0,
      source: 'network',
      resolvedUrl: resolved.url,
      timestamp,
      assertions: runAssertions(req.assertions, {
        status: 0,
        durationMs,
        headers: {},
        isJson: false,
      }),
      error: {
        title: isCorsLikely ? 'Request Blocked by Browser CORS Policy or Offline' : 'Request Failed',
        message: msg,
        isCorsLikely,
      },
    };
  }
}
