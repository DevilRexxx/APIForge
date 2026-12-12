import type { Collection, Environment } from '../types/api';
import { createDefaultAuth, createDefaultBody } from '../lib/id';

export const SEED_ENVIRONMENTS: Environment[] = [
  {
    id: 'env_mock',
    name: 'Mock Sandbox',
    variables: [
      { id: 'v_mock_base', key: 'baseUrl', value: 'mock://api.apiforge.dev', enabled: true },
      {
        id: 'v_mock_token',
        key: 'token',
        value: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxIiwiZW1haWwiOiJhZGFAYXBpZm9yZ2UuZGV2IiwibmFtZSI6IkFkYSBMb3ZlbGFjZSIsInJvbGUiOiJhZG1pbiJ9.apiforge_demo_sig',
        enabled: true,
      },
      { id: 'v_mock_uid', key: 'userId', value: '1', enabled: true },
      { id: 'v_mock_gh', key: 'githubUser', value: 'DevilRexxx', enabled: true },
    ],
  },
  {
    id: 'env_dev',
    name: 'Development',
    variables: [
      { id: 'v_dev_base', key: 'baseUrl', value: 'http://localhost:8080/api/v1', enabled: true },
      { id: 'v_dev_token', key: 'token', value: 'dev_bearer_token_here', enabled: true },
      { id: 'v_dev_uid', key: 'userId', value: '1', enabled: true },
      { id: 'v_dev_gh', key: 'githubUser', value: 'DevilRexxx', enabled: true },
    ],
  },
  {
    id: 'env_prod',
    name: 'Production',
    variables: [
      { id: 'v_prod_base', key: 'baseUrl', value: 'https://api.example.com/v1', enabled: true },
      { id: 'v_prod_token', key: 'token', value: 'prod_secret_token', enabled: true },
      { id: 'v_prod_uid', key: 'userId', value: '42', enabled: true },
      { id: 'v_prod_gh', key: 'githubUser', value: 'DevilRexxx', enabled: true },
    ],
  },
];

export const SEED_COLLECTIONS: Collection[] = [
  {
    id: 'col_sandbox',
    name: 'APIForge Mock Sandbox',
    description: 'Stateful in-browser REST + GraphQL sandbox (zero CORS, works offline).',
    requests: [
      {
        id: 'req_sb_login',
        name: 'Auth Login (JWT)',
        method: 'POST',
        url: '{{baseUrl}}/auth/login',
        params: [],
        headers: [
          { id: 'h_login_1', key: 'Content-Type', value: 'application/json', enabled: true },
        ],
        auth: createDefaultAuth(),
        body: {
          ...createDefaultBody(),
          mode: 'json',
          json: JSON.stringify(
            {
              email: 'ada@apiforge.dev',
              password: 'super-secret-password',
            },
            null,
            2,
          ),
        },
        assertions: [
          { id: 'a_l1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_l2', enabled: true, target: 'json_path', property: 'token', operator: 'not_empty', expected: '' },
          { id: 'a_l3', enabled: true, target: 'json_path', property: 'user.role', operator: 'equals', expected: 'admin' },
          { id: 'a_l4', enabled: true, target: 'response_time', property: '', operator: 'less_than', expected: '500' },
        ],
      },
      {
        id: 'req_sb_me',
        name: 'Get Current User (Bearer)',
        method: 'GET',
        url: '{{baseUrl}}/auth/me',
        params: [],
        headers: [{ id: 'h_me_1', key: 'Accept', value: 'application/json', enabled: true }],
        auth: {
          ...createDefaultAuth(),
          type: 'bearer',
          bearerToken: '{{token}}',
        },
        body: createDefaultBody(),
        assertions: [
          { id: 'a_m1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_m2', enabled: true, target: 'json_path', property: 'authenticated', operator: 'equals', expected: 'true' },
        ],
      },
      {
        id: 'req_sb_users_list',
        name: 'List Users',
        method: 'GET',
        url: '{{baseUrl}}/users',
        params: [],
        headers: [{ id: 'h_ul_1', key: 'Accept', value: 'application/json', enabled: true }],
        auth: createDefaultAuth(),
        body: createDefaultBody(),
        assertions: [
          { id: 'a_ul1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_ul2', enabled: true, target: 'json_path', property: 'data', operator: 'not_empty', expected: '' },
          { id: 'a_ul3', enabled: true, target: 'json_path', property: 'data[0].email', operator: 'contains', expected: '@apiforge.dev' },
        ],
      },
      {
        id: 'req_sb_user_get',
        name: 'Get User by ID',
        method: 'GET',
        url: '{{baseUrl}}/users/{{userId}}',
        params: [],
        headers: [{ id: 'h_ug_1', key: 'Accept', value: 'application/json', enabled: true }],
        auth: createDefaultAuth(),
        body: createDefaultBody(),
        assertions: [
          { id: 'a_ug1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_ug2', enabled: true, target: 'json_path', property: 'data.id', operator: 'equals', expected: '1' },
        ],
      },
      {
        id: 'req_sb_user_create',
        name: 'Create User',
        method: 'POST',
        url: '{{baseUrl}}/users',
        params: [],
        headers: [
          { id: 'h_uc_1', key: 'Content-Type', value: 'application/json', enabled: true },
        ],
        auth: createDefaultAuth(),
        body: {
          ...createDefaultBody(),
          mode: 'json',
          json: JSON.stringify(
            {
              name: 'Margaret Hamilton',
              email: 'margaret@apiforge.dev',
              role: 'admin',
            },
            null,
            2,
          ),
        },
        assertions: [
          { id: 'a_uc1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '201' },
          { id: 'a_uc2', enabled: true, target: 'json_path', property: 'data.name', operator: 'equals', expected: 'Margaret Hamilton' },
        ],
      },
      {
        id: 'req_sb_user_update',
        name: 'Update User (PUT)',
        method: 'PUT',
        url: '{{baseUrl}}/users/{{userId}}',
        params: [],
        headers: [
          { id: 'h_uu_1', key: 'Content-Type', value: 'application/json', enabled: true },
        ],
        auth: createDefaultAuth(),
        body: {
          ...createDefaultBody(),
          mode: 'json',
          json: JSON.stringify(
            {
              name: 'Ada Lovelace (Staff)',
              role: 'admin',
            },
            null,
            2,
          ),
        },
        assertions: [
          { id: 'a_uu1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_uu2', enabled: true, target: 'json_path', property: 'message', operator: 'equals', expected: 'User updated' },
        ],
      },
      {
        id: 'req_sb_user_delete',
        name: 'Delete User',
        method: 'DELETE',
        url: '{{baseUrl}}/users/3',
        params: [],
        headers: [],
        auth: createDefaultAuth(),
        body: createDefaultBody(),
        assertions: [
          { id: 'a_ud1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_ud2', enabled: true, target: 'json_path', property: 'deleted', operator: 'equals', expected: 'true' },
        ],
      },
      {
        id: 'req_sb_products',
        name: 'List Products',
        method: 'GET',
        url: '{{baseUrl}}/products?category=software',
        params: [
          { id: 'p_prod_1', key: 'category', value: 'software', enabled: true, description: 'Filter by category' },
        ],
        headers: [],
        auth: createDefaultAuth(),
        body: createDefaultBody(),
        assertions: [
          { id: 'a_pr1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_pr2', enabled: true, target: 'json_path', property: 'data[0].sku', operator: 'exists', expected: '' },
        ],
      },
      {
        id: 'req_sb_order_create',
        name: 'Create Order',
        method: 'POST',
        url: '{{baseUrl}}/orders',
        params: [],
        headers: [{ id: 'h_ord_1', key: 'Content-Type', value: 'application/json', enabled: true }],
        auth: createDefaultAuth(),
        body: {
          ...createDefaultBody(),
          mode: 'json',
          json: JSON.stringify(
            {
              userId: 1,
              items: [
                { productId: 101, qty: 2 },
                { productId: 103, qty: 1 },
              ],
            },
            null,
            2,
          ),
        },
        assertions: [
          { id: 'a_or1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '201' },
          { id: 'a_or2', enabled: true, target: 'json_path', property: 'data.total', operator: 'equals', expected: '127' },
        ],
      },
      {
        id: 'req_sb_graphql',
        name: 'GraphQL Users & Products',
        method: 'POST',
        url: '{{baseUrl}}/graphql',
        params: [],
        headers: [{ id: 'h_gql_1', key: 'Content-Type', value: 'application/json', enabled: true }],
        auth: createDefaultAuth(),
        body: {
          ...createDefaultBody(),
          mode: 'graphql',
          graphqlQuery: `query DashboardData($userId: Int) {
  user(id: $userId) {
    id
    name
    email
    role
  }
  products {
    id
    sku
    name
    price
  }
}`,
          graphqlVariables: JSON.stringify({ userId: 1 }, null, 2),
        },
        assertions: [
          { id: 'a_gql1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_gql2', enabled: true, target: 'json_path', property: 'data.user.name', operator: 'exists', expected: '' },
          { id: 'a_gql3', enabled: true, target: 'json_path', property: 'data.products', operator: 'not_empty', expected: '' },
        ],
      },
    ],
  },
  {
    id: 'col_public',
    name: 'Live Public APIs (CORS)',
    description: 'Real live HTTP requests to CORS-enabled public endpoints.',
    requests: [
      {
        id: 'req_pub_jp',
        name: 'JSONPlaceholder Post #1',
        method: 'GET',
        url: 'https://jsonplaceholder.typicode.com/posts/1',
        params: [],
        headers: [{ id: 'h_jp_1', key: 'Accept', value: 'application/json', enabled: true }],
        auth: createDefaultAuth(),
        body: createDefaultBody(),
        assertions: [
          { id: 'a_jp1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_jp2', enabled: true, target: 'json_path', property: 'id', operator: 'equals', expected: '1' },
        ],
      },
      {
        id: 'req_pub_gh',
        name: 'GitHub User Profile',
        method: 'GET',
        url: 'https://api.github.com/users/{{githubUser}}',
        params: [],
        headers: [{ id: 'h_gh_1', key: 'Accept', value: 'application/vnd.github+json', enabled: true }],
        auth: createDefaultAuth(),
        body: createDefaultBody(),
        assertions: [
          { id: 'a_gh1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '200' },
          { id: 'a_gh2', enabled: true, target: 'json_path', property: 'login', operator: 'equals', expected: 'DevilRexxx' },
        ],
      },
      {
        id: 'req_pub_echo',
        name: 'Postman Echo POST',
        method: 'POST',
        url: 'https://jsonplaceholder.typicode.com/posts',
        params: [],
        headers: [{ id: 'h_pe_1', key: 'Content-Type', value: 'application/json', enabled: true }],
        auth: createDefaultAuth(),
        body: {
          ...createDefaultBody(),
          mode: 'json',
          json: JSON.stringify(
            {
              title: 'APIForge Live Request',
              body: 'Testing real browser fetch() payload',
              userId: 1,
            },
            null,
            2,
          ),
        },
        assertions: [
          { id: 'a_pe1', enabled: true, target: 'status', property: '', operator: 'equals', expected: '201' },
          { id: 'a_pe2', enabled: true, target: 'json_path', property: 'title', operator: 'equals', expected: 'APIForge Live Request' },
        ],
      },
    ],
  },
];
