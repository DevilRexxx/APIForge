# APIForge

**Browser-Based REST & GraphQL API Client, Stateful Mock Sandbox, Assertion Test Runner & Code Generator**

Live Demo: **[https://devilrexxx.github.io/APIForge/](https://devilrexxx.github.io/APIForge/)**

---

## Features

- **Dark Developer Workspace**: Postman / Insomnia / Hoppscotch-inspired split-pane IDE with multi-tab request editing, vertical/side-by-side layout toggle, and keyboard shortcuts (`Ctrl/Cmd + Enter` to Send, `Ctrl/Cmd + S` to Save).
- **Collections, Environments & Persistent History**:
  - Pre-seeded starter collections for both the offline **Mock Sandbox** and **Live Public APIs**.
  - Environment manager (`Mock Sandbox`, `Development`, `Production`, plus custom environments) with live `{{variable}}` interpolation and preview tooltip.
  - Persistent request history in `localStorage` with HTTP method badges, status codes, latency, and timestamps.
- **Full Request Builder**:
  - Methods: `GET`, `POST`, `PUT`, `PATCH`, `DELETE`, `HEAD`, `OPTIONS`
  - **Params**: Live bidirectional sync with the URL query string while preserving `{{variable}}` placeholders
  - **Headers**: Quick presets (`Content-Type: application/json`, `Accept: application/json`, etc.)
  - **Auth**: None, Bearer Token, Basic Auth (with live auto-Base64 preview), API Key (Header or Query)
  - **Body**: `none`, `JSON` (with Format, Minify & live syntax validation), `GraphQL` (Query + Variables editors), `x-www-form-urlencoded`, and `raw`
  - **Tests**: Declarative assertion rules for Status Code, JSON Path (`exists`, `equals`, `contains`, `not_empty`), Response Time (`< ms`), and Headers
- **Built-in Stateful Mock API Sandbox (`mock://api.apiforge.dev/...`)**:
  - Zero-CORS, offline-capable in-browser backend persisted in `localStorage` with 1-click Reset.
  - Supports `/auth/login` (mints realistic JWTs), `/auth/me`, CRUD on `/users`, `/products`, `/orders`, and a working `/graphql` query & mutation engine.
  - Also executes real `fetch()` calls against live CORS-enabled APIs with friendly CORS diagnostics if blocked.
- **Response Inspector**:
  - Status code pill, Latency (`ms`), Payload Size (`B`/`KB`), Source badge, and Test Assertions pass/fail summary.
  - Collapsible syntax-colored JSON tree viewer, Raw view, Headers table, and Test Results breakdown.
- **Code Snippet Generator & Postman v2.1 Import/Export**:
  - Generate snippets for `cURL`, `JavaScript fetch`, `Axios`, `Python requests`, and `Go net/http`.
  - Import and export Postman Collection v2.1 JSON files.

## Local Development

```bash
pnpm install
pnpm dev
```

Type-check and build for production:

```bash
pnpm run typecheck
pnpm build
```

## Tech Stack

- React 19 + TypeScript 5.8
- Tailwind CSS v4
- Vite 6
- Lucide React Icons

## License

MIT
