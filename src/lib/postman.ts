import type { ApiRequest, Collection, HttpMethod, KeyValueItem } from '../types/api';
import { createDefaultAuth, createDefaultBody, uid } from './id';
import { parseUrlToParams } from './urlSync';

interface PostmanKv {
  key: string;
  value: string;
  disabled?: boolean;
  description?: string;
}

interface PostmanRequest {
  method?: string;
  header?: PostmanKv[];
  url?:
    | string
    | {
        raw?: string;
        query?: PostmanKv[];
      };
  body?: {
    mode?: string;
    raw?: string;
    graphql?: {
      query?: string;
      variables?: string;
    };
    urlencoded?: PostmanKv[];
    options?: {
      raw?: {
        language?: string;
      };
    };
  };
  auth?: {
    type?: string;
    bearer?: { key: string; value: string }[];
    basic?: { key: string; value: string }[];
    apikey?: { key: string; value: string }[];
  };
  description?: string;
}

interface PostmanItem {
  name?: string;
  request?: PostmanRequest;
  item?: PostmanItem[];
}

interface PostmanCollectionV21 {
  info?: {
    _postman_id?: string;
    name?: string;
    description?: string;
    schema?: string;
  };
  item?: PostmanItem[];
}

export function exportCollectionToPostman(collection: Collection): string {
  const postmanObj: PostmanCollectionV21 = {
    info: {
      _postman_id: collection.id,
      name: collection.name,
      description: collection.description ?? 'Exported from APIForge',
      schema: 'https://schema.getpostman.com/json/collection/v2.1.0/collection.json',
    },
    item: collection.requests.map((req) => ({
      name: req.name,
      request: {
        method: req.method,
        header: req.headers.map((h) => ({
          key: h.key,
          value: h.value,
          disabled: !h.enabled,
          description: h.description,
        })),
        url: {
          raw: req.url,
          query: req.params.map((p) => ({
            key: p.key,
            value: p.value,
            disabled: !p.enabled,
            description: p.description,
          })),
        },
        body: buildPostmanBody(req),
        auth: buildPostmanAuth(req),
        description: req.description,
      },
    })),
  };

  return JSON.stringify(postmanObj, null, 2);
}

function buildPostmanBody(req: ApiRequest): PostmanRequest['body'] | undefined {
  if (req.body.mode === 'none') return undefined;
  if (req.body.mode === 'json') {
    return {
      mode: 'raw',
      raw: req.body.json,
      options: { raw: { language: 'json' } },
    };
  }
  if (req.body.mode === 'graphql') {
    return {
      mode: 'graphql',
      graphql: {
        query: req.body.graphqlQuery,
        variables: req.body.graphqlVariables,
      },
    };
  }
  if (req.body.mode === 'urlencoded') {
    return {
      mode: 'urlencoded',
      urlencoded: req.body.urlencoded.map((u) => ({
        key: u.key,
        value: u.value,
        disabled: !u.enabled,
      })),
    };
  }
  return {
    mode: 'raw',
    raw: req.body.raw,
    options: { raw: { language: 'text' } },
  };
}

function buildPostmanAuth(req: ApiRequest): PostmanRequest['auth'] | undefined {
  if (req.auth.type === 'none') return undefined;
  if (req.auth.type === 'bearer') {
    return {
      type: 'bearer',
      bearer: [{ key: 'token', value: req.auth.bearerToken }],
    };
  }
  if (req.auth.type === 'basic') {
    return {
      type: 'basic',
      basic: [
        { key: 'username', value: req.auth.basicUsername },
        { key: 'password', value: req.auth.basicPassword },
      ],
    };
  }
  return {
    type: 'apikey',
    apikey: [
      { key: 'key', value: req.auth.apiKeyName },
      { key: 'value', value: req.auth.apiKeyValue },
      { key: 'in', value: req.auth.apiKeyIn },
    ],
  };
}

const VALID_METHODS = new Set<HttpMethod>([
  'GET',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'HEAD',
  'OPTIONS',
]);

export function importCollectionFromJson(rawJson: string): Collection {
  const parsed = JSON.parse(rawJson) as Record<string, unknown>;

  // Support native APIForge Collection format
  if (Array.isArray(parsed.requests) && typeof parsed.name === 'string') {
    const native = parsed as unknown as Collection;
    return {
      id: uid('col'),
      name: native.name,
      description: native.description,
      requests: native.requests.map((r) => ({
        ...r,
        id: uid('req'),
      })),
    };
  }

  // Postman v2.1 format
  const pm = parsed as unknown as PostmanCollectionV21;
  if (!pm.info && !Array.isArray(pm.item)) {
    throw new Error('Unrecognized JSON format. Expected Postman Collection v2.1 or APIForge JSON.');
  }

  const requests: ApiRequest[] = [];
  const walkItems = (items: PostmanItem[], prefix = '') => {
    for (const item of items) {
      if (Array.isArray(item.item)) {
        const nextPrefix = item.name ? `${prefix}${item.name} / ` : prefix;
        walkItems(item.item, nextPrefix);
      } else if (item.request) {
        requests.push(convertPostmanRequest(item, prefix));
      }
    }
  };

  walkItems(pm.item ?? []);

  return {
    id: uid('col'),
    name: pm.info?.name || 'Imported Collection',
    description: pm.info?.description,
    requests,
  };
}

function convertPostmanRequest(item: PostmanItem, prefix: string): ApiRequest {
  const pr = item.request ?? {};
  const rawMethod = (pr.method ?? 'GET').toUpperCase() as HttpMethod;
  const method: HttpMethod = VALID_METHODS.has(rawMethod) ? rawMethod : 'GET';

  const url = typeof pr.url === 'string' ? pr.url : (pr.url?.raw ?? '');
  const queryList: KeyValueItem[] =
    typeof pr.url === 'object' && Array.isArray(pr.url?.query)
      ? pr.url.query.map((q) => ({
          id: uid('prm'),
          key: q.key ?? '',
          value: q.value ?? '',
          description: q.description,
          enabled: !q.disabled,
        }))
      : parseUrlToParams(url, []);

  const headers: KeyValueItem[] = Array.isArray(pr.header)
    ? pr.header.map((h) => ({
        id: uid('hdr'),
        key: h.key ?? '',
        value: h.value ?? '',
        description: h.description,
        enabled: !h.disabled,
      }))
    : [];

  const auth = createDefaultAuth();
  if (pr.auth?.type === 'bearer') {
    auth.type = 'bearer';
    auth.bearerToken = pr.auth.bearer?.find((x) => x.key === 'token')?.value ?? '';
  } else if (pr.auth?.type === 'basic') {
    auth.type = 'basic';
    auth.basicUsername = pr.auth.basic?.find((x) => x.key === 'username')?.value ?? '';
    auth.basicPassword = pr.auth.basic?.find((x) => x.key === 'password')?.value ?? '';
  } else if (pr.auth?.type === 'apikey') {
    auth.type = 'apikey';
    auth.apiKeyName = pr.auth.apikey?.find((x) => x.key === 'key')?.value ?? 'X-API-Key';
    auth.apiKeyValue = pr.auth.apikey?.find((x) => x.key === 'value')?.value ?? '';
    const where = pr.auth.apikey?.find((x) => x.key === 'in')?.value;
    auth.apiKeyIn = where === 'query' ? 'query' : 'header';
  }

  const body = createDefaultBody();
  if (pr.body?.mode === 'graphql') {
    body.mode = 'graphql';
    body.graphqlQuery = pr.body.graphql?.query ?? '';
    body.graphqlVariables = pr.body.graphql?.variables ?? '{}';
  } else if (pr.body?.mode === 'urlencoded') {
    body.mode = 'urlencoded';
    body.urlencoded = (pr.body.urlencoded ?? []).map((u) => ({
      id: uid('frm'),
      key: u.key ?? '',
      value: u.value ?? '',
      enabled: !u.disabled,
    }));
  } else if (pr.body?.mode === 'raw' && pr.body.raw !== undefined) {
    const lang = pr.body.options?.raw?.language;
    const looksJson = lang === 'json' || pr.body.raw.trim().startsWith('{') || pr.body.raw.trim().startsWith('[');
    if (looksJson) {
      body.mode = 'json';
      body.json = pr.body.raw;
    } else {
      body.mode = 'raw';
      body.raw = pr.body.raw;
    }
  }

  return {
    id: uid('req'),
    name: `${prefix}${item.name || 'Imported Request'}`,
    method,
    url,
    params: queryList,
    headers,
    auth,
    body,
    assertions: [
      {
        id: uid('asr'),
        enabled: true,
        target: 'status',
        property: '',
        operator: 'less_than',
        expected: '400',
      },
    ],
    description: pr.description,
  };
}
