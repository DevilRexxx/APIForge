import type { HttpMethod } from '../types/api';
import { safeBase64Encode } from './env';

export interface MockUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'developer' | 'viewer';
  active: boolean;
  createdAt: string;
}

export interface MockProduct {
  id: number;
  sku: string;
  name: string;
  category: string;
  price: number;
  stock: number;
}

export interface MockOrder {
  id: number;
  userId: number;
  items: { productId: number; qty: number; price: number }[];
  total: number;
  status: 'pending' | 'paid' | 'shipped';
  createdAt: string;
}

export interface MockDatabase {
  users: MockUser[];
  products: MockProduct[];
  orders: MockOrder[];
  nextIds: {
    users: number;
    products: number;
    orders: number;
  };
}

const STORAGE_KEY = 'apiforge_mock_db_v1';

export function getInitialMockDatabase(): MockDatabase {
  return {
    users: [
      {
        id: 1,
        name: 'Ada Lovelace',
        email: 'ada@apiforge.dev',
        role: 'admin',
        active: true,
        createdAt: '2025-01-12T09:15:00.000Z',
      },
      {
        id: 2,
        name: 'Linus Torvalds',
        email: 'linus@apiforge.dev',
        role: 'developer',
        active: true,
        createdAt: '2025-02-04T14:22:00.000Z',
      },
      {
        id: 3,
        name: 'Grace Hopper',
        email: 'grace@apiforge.dev',
        role: 'developer',
        active: true,
        createdAt: '2025-03-19T11:05:00.000Z',
      },
    ],
    products: [
      {
        id: 101,
        sku: 'AF-PRO-01',
        name: 'APIForge Pro Workspace License',
        category: 'software',
        price: 49.0,
        stock: 999,
      },
      {
        id: 102,
        sku: 'AF-CLI-02',
        name: 'Edge Runner CLI Appliance',
        category: 'hardware',
        price: 189.5,
        stock: 42,
      },
      {
        id: 103,
        sku: 'AF-SEC-03',
        name: 'Zero-Trust Gateway Token',
        category: 'security',
        price: 29.0,
        stock: 150,
      },
    ],
    orders: [
      {
        id: 5001,
        userId: 1,
        items: [{ productId: 101, qty: 2, price: 49.0 }],
        total: 98.0,
        status: 'paid',
        createdAt: '2025-04-01T16:40:00.000Z',
      },
    ],
    nextIds: {
      users: 4,
      products: 104,
      orders: 5002,
    },
  };
}

function loadDb(): MockDatabase {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = getInitialMockDatabase();
      localStorage.setItem(STORAGE_KEY, JSON.stringify(initial));
      return initial;
    }
    return JSON.parse(raw) as MockDatabase;
  } catch {
    return getInitialMockDatabase();
  }
}

function saveDb(db: MockDatabase): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
  } catch {
    // Ignore quota errors in restricted environments
  }
}

export function resetMockDatabase(): MockDatabase {
  const fresh = getInitialMockDatabase();
  saveDb(fresh);
  return fresh;
}

export function isMockUrl(url: string): boolean {
  return /^mock:\/\//i.test(url.trim());
}

function base64Url(input: string): string {
  return safeBase64Encode(input).replace(/=+$/g, '').replace(/\+/g, '-').replace(/\//g, '_');
}

function mintJwt(user: MockUser): string {
  const header = base64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const now = Math.floor(Date.now() / 1000);
  const payload = base64Url(
    JSON.stringify({
      sub: String(user.id),
      email: user.email,
      name: user.name,
      role: user.role,
      iss: 'mock://api.apiforge.dev',
      iat: now,
      exp: now + 3600,
    }),
  );
  const sig = base64Url(`apiforge_mock_sig_${user.id}_${now}`);
  return `${header}.${payload}.${sig}`;
}

function decodeJwtPayload(token: string): Record<string, unknown> | null {
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  try {
    const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = b64 + '==='.slice((b64.length + 3) % 4);
    const json = atob(padded);
    return JSON.parse(json) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export interface MockResponse {
  status: number;
  statusText: string;
  headers: Record<string, string>;
  body: unknown;
}

const STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  404: 'Not Found',
  405: 'Method Not Allowed',
  422: 'Unprocessable Entity',
};

function makeRes(status: number, body: unknown, extraHeaders?: Record<string, string>): MockResponse {
  return {
    status,
    statusText: STATUS_TEXT[status] ?? 'OK',
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'x-powered-by': 'APIForge-Mock-Sandbox/1.0',
      'x-request-id': `req_${Math.random().toString(36).slice(2, 10)}`,
      'access-control-allow-origin': '*',
      ...extraHeaders,
    },
    body,
  };
}

function parseJsonSafe(text: string): Record<string, unknown> | null {
  if (!text.trim()) return {};
  try {
    const parsed = JSON.parse(text);
    return typeof parsed === 'object' && parsed !== null ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

export async function executeMockRequest(opts: {
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  bodyText?: string;
}): Promise<{ response: MockResponse; durationMs: number }> {
  const started = performance.now();
  // Realistic simulated network latency (20-70ms)
  const simulatedDelay = 22 + Math.floor(Math.random() * 48);
  await new Promise((r) => setTimeout(r, simulatedDelay));

  const res = handleMockRoute(opts);
  const durationMs = Math.max(1, Math.round(performance.now() - started));
  return { response: res, durationMs };
}

function handleMockRoute(opts: {
  method: HttpMethod;
  url: string;
  headers: Record<string, string>;
  bodyText?: string;
}): MockResponse {
  const { method, headers, bodyText = '' } = opts;

  if (method === 'OPTIONS') {
    return makeRes(204, null, {
      'access-control-allow-methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
      'access-control-allow-headers': 'Content-Type, Authorization, X-API-Key',
    });
  }

  let pathname = '/';
  let searchParams = new URLSearchParams();
  try {
    const normalized = opts.url.replace(/^mock:\/\//i, 'https://');
    const parsedUrl = new URL(normalized);
    pathname = parsedUrl.pathname.replace(/\/+$/, '') || '/';
    searchParams = parsedUrl.searchParams;
  } catch {
    return makeRes(400, { error: 'Invalid mock URL', url: opts.url });
  }

  // Normalize optional /v1 or /api prefix
  const route = pathname.replace(/^\/(api\/v1|v1|api)(?=\/|$)/, '') || '/';
  const db = loadDb();

  // Root / health check
  if (route === '/' || route === '/health') {
    return makeRes(200, {
      status: 'healthy',
      service: 'APIForge Stateful Mock Sandbox',
      endpoints: [
        'POST /auth/login',
        'GET /auth/me',
        'GET /users',
        'GET /users/:id',
        'POST /users',
        'PUT|PATCH /users/:id',
        'DELETE /users/:id',
        'GET /products',
        'GET /products/:id',
        'POST /products',
        'GET /orders',
        'POST /orders',
        'POST /graphql',
      ],
      counts: {
        users: db.users.length,
        products: db.products.length,
        orders: db.orders.length,
      },
    });
  }

  // POST /auth/login
  if (route === '/auth/login') {
    if (method !== 'POST') {
      return makeRes(405, { error: `Method ${method} not allowed on /auth/login. Use POST.` });
    }
    const payload = parseJsonSafe(bodyText);
    if (!payload) {
      return makeRes(400, { error: 'Invalid JSON body' });
    }
    const email = String(payload.email ?? '').trim();
    const password = String(payload.password ?? '');
    if (!email || !password) {
      return makeRes(400, {
        error: 'Validation failed',
        details: 'Both email and password are required.',
      });
    }
    if (password === 'wrong' || password === 'invalid') {
      return makeRes(401, { error: 'Invalid credentials', code: 'AUTH_INVALID_CREDENTIALS' });
    }
    let user = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
    if (!user) {
      user = {
        id: db.users[0]?.id ?? 1,
        name: email.split('@')[0] || 'Sandbox User',
        email,
        role: 'developer',
        active: true,
        createdAt: new Date().toISOString(),
      };
    }
    const token = mintJwt(user);
    return makeRes(200, {
      token,
      tokenType: 'Bearer',
      expiresIn: 3600,
      user,
    });
  }

  // GET /auth/me
  if (route === '/auth/me') {
    const authHeader =
      Object.entries(headers).find(([k]) => k.toLowerCase() === 'authorization')?.[1] ?? '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();
    if (!token) {
      return makeRes(401, { error: 'Missing Bearer Authorization header' });
    }
    const claims = decodeJwtPayload(token);
    if (!claims) {
      return makeRes(401, { error: 'Invalid or malformed JWT token' });
    }
    const userId = Number(claims.sub);
    const user = db.users.find((u) => u.id === userId);
    return makeRes(200, {
      authenticated: true,
      claims,
      user: user ?? {
        id: claims.sub,
        email: claims.email,
        name: claims.name,
        role: claims.role,
      },
    });
  }

  // /users and /users/:id
  if (route === '/users' || route.startsWith('/users/')) {
    const idStr = route === '/users' ? null : route.slice('/users/'.length);
    if (idStr !== null && idStr.includes('/')) {
      return makeRes(404, { error: 'Endpoint not found', path: route });
    }

    if (idStr === null) {
      if (method === 'GET' || method === 'HEAD') {
        const roleFilter = searchParams.get('role')?.toLowerCase();
        const search = searchParams.get('search')?.toLowerCase();
        let list = [...db.users];
        if (roleFilter) {
          list = list.filter((u) => u.role.toLowerCase() === roleFilter);
        }
        if (search) {
          list = list.filter(
            (u) =>
              u.name.toLowerCase().includes(search) || u.email.toLowerCase().includes(search),
          );
        }
        return makeRes(200, {
          data: list,
          total: list.length,
          page: 1,
        });
      }

      if (method === 'POST') {
        const payload = parseJsonSafe(bodyText);
        if (!payload) return makeRes(400, { error: 'Invalid JSON request body' });
        const name = String(payload.name ?? '').trim();
        const email = String(payload.email ?? '').trim();
        if (!name || !email) {
          return makeRes(422, {
            error: 'Validation error',
            required: ['name', 'email'],
          });
        }
        const roleRaw = String(payload.role ?? 'developer');
        const role: MockUser['role'] =
          roleRaw === 'admin' || roleRaw === 'viewer' ? roleRaw : 'developer';
        const newUser: MockUser = {
          id: db.nextIds.users++,
          name,
          email,
          role,
          active: payload.active === undefined ? true : Boolean(payload.active),
          createdAt: new Date().toISOString(),
        };
        db.users.push(newUser);
        saveDb(db);
        return makeRes(201, { data: newUser, message: 'User created' });
      }

      return makeRes(405, { error: `Method ${method} not allowed on /users` });
    }

    // /users/:id
    const id = Number(idStr);
    const idx = db.users.findIndex((u) => u.id === id);
    if (idx === -1) {
      return makeRes(404, { error: `User with id ${idStr} not found` });
    }

    if (method === 'GET' || method === 'HEAD') {
      return makeRes(200, { data: db.users[idx] });
    }

    if (method === 'PUT' || method === 'PATCH') {
      const payload = parseJsonSafe(bodyText);
      if (!payload) return makeRes(400, { error: 'Invalid JSON body' });
      const existing = db.users[idx];
      const updated: MockUser = {
        ...existing,
        name: payload.name !== undefined ? String(payload.name) : existing.name,
        email: payload.email !== undefined ? String(payload.email) : existing.email,
        role:
          payload.role === 'admin' || payload.role === 'developer' || payload.role === 'viewer'
            ? payload.role
            : existing.role,
        active: payload.active !== undefined ? Boolean(payload.active) : existing.active,
      };
      db.users[idx] = updated;
      saveDb(db);
      return makeRes(200, { data: updated, message: 'User updated' });
    }

    if (method === 'DELETE') {
      const [removed] = db.users.splice(idx, 1);
      saveDb(db);
      return makeRes(200, { deleted: true, data: removed });
    }

    return makeRes(405, { error: `Method ${method} not allowed on /users/:id` });
  }

  // /products and /products/:id
  if (route === '/products' || route.startsWith('/products/')) {
    const idStr = route === '/products' ? null : route.slice('/products/'.length);
    if (idStr === null) {
      if (method === 'GET' || method === 'HEAD') {
        const category = searchParams.get('category')?.toLowerCase();
        let list = [...db.products];
        if (category) {
          list = list.filter((p) => p.category.toLowerCase() === category);
        }
        return makeRes(200, { data: list, total: list.length });
      }
      if (method === 'POST') {
        const payload = parseJsonSafe(bodyText);
        if (!payload) return makeRes(400, { error: 'Invalid JSON body' });
        const name = String(payload.name ?? '').trim();
        if (!name) return makeRes(422, { error: 'Product name is required' });
        const product: MockProduct = {
          id: db.nextIds.products++,
          sku: String(payload.sku ?? `AF-SKU-${db.nextIds.products}`),
          name,
          category: String(payload.category ?? 'general'),
          price: Number(payload.price ?? 19.99),
          stock: Number(payload.stock ?? 10),
        };
        db.products.push(product);
        saveDb(db);
        return makeRes(201, { data: product });
      }
      return makeRes(405, { error: `Method ${method} not allowed on /products` });
    }

    const id = Number(idStr);
    const idx = db.products.findIndex((p) => p.id === id);
    if (idx === -1) return makeRes(404, { error: `Product ${idStr} not found` });

    if (method === 'GET' || method === 'HEAD') {
      return makeRes(200, { data: db.products[idx] });
    }
    if (method === 'PUT' || method === 'PATCH') {
      const payload = parseJsonSafe(bodyText);
      if (!payload) return makeRes(400, { error: 'Invalid JSON body' });
      const cur = db.products[idx];
      db.products[idx] = {
        ...cur,
        name: payload.name !== undefined ? String(payload.name) : cur.name,
        category: payload.category !== undefined ? String(payload.category) : cur.category,
        price: payload.price !== undefined ? Number(payload.price) : cur.price,
        stock: payload.stock !== undefined ? Number(payload.stock) : cur.stock,
      };
      saveDb(db);
      return makeRes(200, { data: db.products[idx] });
    }
    if (method === 'DELETE') {
      const [removed] = db.products.splice(idx, 1);
      saveDb(db);
      return makeRes(200, { deleted: true, data: removed });
    }
  }

  // /orders and /orders/:id
  if (route === '/orders' || route.startsWith('/orders/')) {
    const idStr = route === '/orders' ? null : route.slice('/orders/'.length);
    if (idStr === null) {
      if (method === 'GET' || method === 'HEAD') {
        return makeRes(200, { data: db.orders, total: db.orders.length });
      }
      if (method === 'POST') {
        const payload = parseJsonSafe(bodyText);
        if (!payload) return makeRes(400, { error: 'Invalid JSON body' });
        const userId = Number(payload.userId ?? 1);
        const rawItems = Array.isArray(payload.items) ? payload.items : [];
        if (rawItems.length === 0) {
          return makeRes(422, { error: 'Order must contain at least one item in items[]' });
        }
        const items = rawItems.map((it: Record<string, unknown>) => {
          const productId = Number(it.productId ?? 101);
          const qty = Math.max(1, Number(it.qty ?? 1));
          const prod = db.products.find((p) => p.id === productId);
          const price = it.price !== undefined ? Number(it.price) : (prod?.price ?? 25.0);
          return { productId, qty, price };
        });
        const total = Number(
          items.reduce((sum, item) => sum + item.qty * item.price, 0).toFixed(2),
        );
        const order: MockOrder = {
          id: db.nextIds.orders++,
          userId,
          items,
          total,
          status: 'pending',
          createdAt: new Date().toISOString(),
        };
        db.orders.push(order);
        saveDb(db);
        return makeRes(201, { data: order, message: 'Order created' });
      }
    } else {
      const id = Number(idStr);
      const idx = db.orders.findIndex((o) => o.id === id);
      if (idx === -1) return makeRes(404, { error: `Order ${idStr} not found` });
      if (method === 'GET' || method === 'HEAD') return makeRes(200, { data: db.orders[idx] });
      if (method === 'PATCH' || method === 'PUT') {
        const payload = parseJsonSafe(bodyText);
        if (!payload) return makeRes(400, { error: 'Invalid JSON body' });
        const cur = db.orders[idx];
        const status =
          payload.status === 'pending' || payload.status === 'paid' || payload.status === 'shipped'
            ? payload.status
            : cur.status;
        db.orders[idx] = { ...cur, status };
        saveDb(db);
        return makeRes(200, { data: db.orders[idx] });
      }
      if (method === 'DELETE') {
        const [removed] = db.orders.splice(idx, 1);
        saveDb(db);
        return makeRes(200, { deleted: true, data: removed });
      }
    }
  }

  // POST /graphql
  if (route === '/graphql') {
    if (method !== 'POST') {
      return makeRes(405, { error: 'GraphQL endpoint expects POST with { query, variables }' });
    }
    const payload = parseJsonSafe(bodyText);
    if (!payload || typeof payload.query !== 'string') {
      return makeRes(400, {
        errors: [{ message: 'Request body must be JSON containing a "query" string.' }],
      });
    }
    const variables =
      typeof payload.variables === 'object' && payload.variables !== null
        ? (payload.variables as Record<string, unknown>)
        : {};
    return executeMockGraphql(payload.query, variables, db);
  }

  return makeRes(404, {
    error: `Mock route "${route}" not found`,
    availableRoutes: [
      'GET /health',
      'POST /auth/login',
      'GET /auth/me',
      'GET|POST /users',
      'GET|PUT|PATCH|DELETE /users/:id',
      'GET|POST /products',
      'GET|PUT|PATCH|DELETE /products/:id',
      'GET|POST /orders',
      'GET|PATCH|DELETE /orders/:id',
      'POST /graphql',
    ],
  });
}

function executeMockGraphql(
  query: string,
  variables: Record<string, unknown>,
  db: MockDatabase,
): MockResponse {
  const cleaned = query.replace(/#[^\n]*/g, '').trim();
  const isMutation = /^\s*mutation\b/i.test(cleaned);
  const data: Record<string, unknown> = {};

  const pickFields = <T extends Record<string, unknown>>(
    item: T,
    fieldsBlock: string | undefined,
  ): Partial<T> => {
    if (!fieldsBlock) return item;
    const fieldNames = fieldsBlock
      .split(/[\s,]+/)
      .map((f) => f.trim())
      .filter((f) => f && !f.includes('{') && !f.includes('}'));
    if (fieldNames.length === 0) return item;
    const out: Record<string, unknown> = {};
    for (const f of fieldNames) {
      if (f in item) out[f] = item[f];
    }
    return out as Partial<T>;
  };

  const resolveArg = (argsStr: string | undefined, key: string): unknown => {
    if (!argsStr) return undefined;
    const match = new RegExp(`${key}\\s*:\\s*("[^"]*"|\\$[a-zA-Z0-9_]+|\\d+|true|false)`).exec(
      argsStr,
    );
    if (!match) return undefined;
    const raw = match[1];
    if (raw.startsWith('$')) {
      return variables[raw.slice(1)];
    }
    if (raw.startsWith('"') && raw.endsWith('"')) {
      return raw.slice(1, -1);
    }
    if (raw === 'true') return true;
    if (raw === 'false') return false;
    return Number(raw);
  };

  if (isMutation) {
    const createUserMatch = /createUser\s*\(([^)]*)\)\s*\{([^}]*)\}/.exec(cleaned);
    if (createUserMatch) {
      const [, argsStr, fieldsStr] = createUserMatch;
      const name = String(resolveArg(argsStr, 'name') ?? 'GraphQL User');
      const email = String(resolveArg(argsStr, 'email') ?? `user${db.nextIds.users}@apiforge.dev`);
      const roleVal = String(resolveArg(argsStr, 'role') ?? 'developer');
      const role: MockUser['role'] =
        roleVal === 'admin' || roleVal === 'viewer' ? roleVal : 'developer';
      const created: MockUser = {
        id: db.nextIds.users++,
        name,
        email,
        role,
        active: true,
        createdAt: new Date().toISOString(),
      };
      db.users.push(created);
      saveDb(db);
      data.createUser = pickFields(created as unknown as Record<string, unknown>, fieldsStr);
      return makeRes(200, { data });
    }
    return makeRes(400, {
      errors: [{ message: 'Supported mock mutation: createUser(name, email, role) { ... }' }],
    });
  }

  // Queries: support users, user(id), products, orders
  const usersMatch = /\busers\s*(?:\(([^)]*)\))?\s*\{([^}]*)\}/.exec(cleaned);
  if (usersMatch) {
    const [, argsStr, fieldsStr] = usersMatch;
    const roleFilter = resolveArg(argsStr, 'role');
    let list = db.users;
    if (roleFilter) {
      list = list.filter((u) => u.role === String(roleFilter));
    }
    data.users = list.map((u) => pickFields(u as unknown as Record<string, unknown>, fieldsStr));
  }

  const singleUserMatch = /\buser\s*\(([^)]*)\)\s*\{([^}]*)\}/.exec(cleaned);
  if (singleUserMatch) {
    const [, argsStr, fieldsStr] = singleUserMatch;
    const id = Number(resolveArg(argsStr, 'id') ?? 1);
    const found = db.users.find((u) => u.id === id) ?? null;
    data.user = found
      ? pickFields(found as unknown as Record<string, unknown>, fieldsStr)
      : null;
  }

  const productsMatch = /\bproducts\s*(?:\(([^)]*)\))?\s*\{([^}]*)\}/.exec(cleaned);
  if (productsMatch) {
    const [, , fieldsStr] = productsMatch;
    data.products = db.products.map((p) =>
      pickFields(p as unknown as Record<string, unknown>, fieldsStr),
    );
  }

  const ordersMatch = /\borders\s*(?:\(([^)]*)\))?\s*\{([^}]*)\}/.exec(cleaned);
  if (ordersMatch) {
    const [, , fieldsStr] = ordersMatch;
    data.orders = db.orders.map((o) =>
      pickFields(o as unknown as Record<string, unknown>, fieldsStr),
    );
  }

  if (Object.keys(data).length === 0) {
    return makeRes(400, {
      errors: [
        {
          message:
            'No recognized root field in GraphQL query. Try querying users, user(id: 1), products, or orders.',
        },
      ],
    });
  }

  return makeRes(200, { data });
}
