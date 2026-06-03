# IVIS Admin Panel v2

Next.js 15 admin UI for the IVIS Vehicle Inspection Management System. Migrated from the Vite-based [IVIS-Admin-Panel](../IVIS-Admin-Panel).

## Prerequisites

- Node.js 20+
- [IVIS-Backend](../IVIS-Backend) running with migrations applied (including RBAC migration `1780140000000-RbacPermissionsAndRoles`)

## Setup

```bash
cp .env.example .env
npm install
```

## Environment

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_BASE_URL` | IVIS-Backend API base URL | `http://localhost:4780/api` |
| `NEXT_PUBLIC_APP_NAME` | Application title | `Ivis Opal` |

## Scripts

```bash
npm run dev      # Development server (http://localhost:3000)
npm run build    # Production build (TypeScript + ESLint)
npm run start    # Serve production build
npm run lint     # ESLint
```

## Architecture

- **`src/app/`** — App Router route shells (auth guards, metadata)
- **`src/views/`** — Screen components
- **`src/features/`** — Hooks, mappers, types per domain
- **`src/api/`** — Axios client and services

Auth uses JWT in `localStorage` with client-side route guards (`PrivateRoute`, `PermissionRoute`). See `.cursor/rules/ivis-admin-panel.mdc` for conventions.

## Screens without backend APIs

Reports, configuration, and file-processing use local/mock data until backend endpoints exist. See [docs/MOCK_SCREENS.md](docs/MOCK_SCREENS.md).

## Parity with Vite app

Route paths match `src/router/routes.ts` in both admin panels. After changes in IVIS-Admin-Panel, sync the corresponding file under `src/views/`.
