export type HttpMethod = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE' | 'HEAD' | 'OPTIONS';

export interface KeyValueItem {
  id: string;
  key: string;
  value: string;
  description?: string;
  enabled: boolean;
}

export type AuthType = 'none' | 'bearer' | 'basic' | 'apikey';

export interface AuthConfig {
  type: AuthType;
  bearerToken: string;
  basicUsername: string;
  basicPassword: string;
  apiKeyName: string;
  apiKeyValue: string;
  apiKeyIn: 'header' | 'query';
}

export type BodyMode = 'none' | 'json' | 'graphql' | 'urlencoded' | 'raw';

export type RawBodyLanguage = 'text/plain' | 'application/xml' | 'text/html' | 'application/javascript';

export interface BodyConfig {
  mode: BodyMode;
  json: string;
  graphqlQuery: string;
  graphqlVariables: string;
  urlencoded: KeyValueItem[];
  raw: string;
  rawLanguage: RawBodyLanguage;
}

export type AssertionTarget = 'status' | 'json_path' | 'response_time' | 'header';
export type AssertionOperator = 'equals' | 'not_equals' | 'exists' | 'contains' | 'less_than' | 'not_empty';

export interface AssertionRule {
  id: string;
  enabled: boolean;
  target: AssertionTarget;
  property: string; // e.g. json path "user.email" or header name "content-type"
  operator: AssertionOperator;
  expected: string;
}

export interface AssertionResult {
  ruleId: string;
  label: string;
  passed: boolean;
  actual: string;
  expected: string;
  error?: string;
}

export interface ApiRequest {
  id: string;
  name: string;
  method: HttpMethod;
  url: string;
  params: KeyValueItem[];
  headers: KeyValueItem[];
  auth: AuthConfig;
  body: BodyConfig;
  assertions: AssertionRule[];
  description?: string;
}

export interface Collection {
  id: string;
  name: string;
  description?: string;
  requests: ApiRequest[];
}

export interface EnvVariable {
  id: string;
  key: string;
  value: string;
  enabled: boolean;
}

export interface Environment {
  id: string;
  name: string;
  variables: EnvVariable[];
}

export interface ResponseData {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  bodyText: string;
  jsonBody?: unknown;
  isJson: boolean;
  durationMs: number;
  sizeBytes: number;
  source: 'mock' | 'network';
  resolvedUrl: string;
  timestamp: string;
  assertions: AssertionResult[];
  error?: {
    title: string;
    message: string;
    isCorsLikely?: boolean;
  };
}

export interface HistoryEntry {
  id: string;
  request: ApiRequest;
  status: number;
  statusText: string;
  durationMs: number;
  sizeBytes: number;
  source: 'mock' | 'network';
  timestamp: string;
}

export interface OpenTab {
  id: string; // matches request.id or unique draft tab id
  collectionId: string | null;
  request: ApiRequest;
  dirty: boolean;
  response: ResponseData | null;
  loading: boolean;
}
