import type { ApiRequest, AuthConfig, BodyConfig } from '../types/api';

export function uid(prefix = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

export function createDefaultAuth(): AuthConfig {
  return {
    type: 'none',
    bearerToken: '',
    basicUsername: '',
    basicPassword: '',
    apiKeyName: 'X-API-Key',
    apiKeyValue: '',
    apiKeyIn: 'header',
  };
}

export function createDefaultBody(): BodyConfig {
  return {
    mode: 'none',
    json: '{\n  \n}',
    graphqlQuery: 'query {\n  users {\n    id\n    name\n    email\n  }\n}',
    graphqlVariables: '{}',
    urlencoded: [],
    raw: '',
    rawLanguage: 'text/plain',
  };
}

export function createBlankRequest(name = 'Untitled Request'): ApiRequest {
  return {
    id: uid('req'),
    name,
    method: 'GET',
    url: '{{baseUrl}}/users',
    params: [],
    headers: [{ id: uid('hdr'), key: 'Accept', value: 'application/json', enabled: true }],
    auth: createDefaultAuth(),
    body: createDefaultBody(),
    assertions: [
      {
        id: uid('asr'),
        enabled: true,
        target: 'status',
        property: '',
        operator: 'equals',
        expected: '200',
      },
    ],
  };
}

export function cloneRequest(req: ApiRequest): ApiRequest {
  return JSON.parse(JSON.stringify(req)) as ApiRequest;
}
