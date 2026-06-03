# IVIS Admin Panel v2 (ivis-opal)

Production-grade **Next.js 15** admin UI for the **IVIS Vehicle Inspection Management System**, migrated from the Vite-based [IVIS-Admin-Panel](../IVIS-Admin-Panel). Consumes [IVIS-Backend](../IVIS-Backend) REST APIs with JWT auth, RBAC, and feature-first modules.

## Tech stack

| Category | Package | Version (approx.) |
|----------|---------|-------------------|
| Framework | [Next.js](https://nextjs.org/) (App Router) | 15.x |
| UI | [React](https://react.dev/) | 19.x |
| Language | [TypeScript](https://www.typescriptlang.org/) | 6.x |
| Styling | [Tailwind CSS](https://tailwindcss.com/) | 4.x |
| HTTP | [Axios](https://axios-http.com/) | 1.x |
| Server state | [TanStack React Query](https://tanstack.com/query) | 5.x |
| Client state | [Zustand](https://zustand.docs.pmnd.rs/) | 5.x |
| Toasts | [Sonner](https://sonner.emilkowal.ski/) | 2.x |
| Icons | [Lucide React](https://lucide.dev/) | 1.x |
| Dates | [date-fns](https://date-fns.org/) | 4.x |
| Calendar UI | react-big-calendar, react-day-picker | — |
| Drawer | [Vaul](https://vaul.emilkowal.ski/) | 1.x |
| Utilities | clsx, tailwind-merge | — |

## Prerequisites

- Node.js **20+**
- [IVIS-Backend](../IVIS-Backend) running (default `http://localhost:4780/api`)
- Apply backend migrations (including RBAC `1780140000000-RbacPermissionsAndRoles` when using permissions)

## Setup

```bash
cp .env.example .env
npm install
npm run dev    # http://localhost:3000
```

## Environment

| Variable | Description | Default |
|----------|-------------|---------|
| `NEXT_PUBLIC_API_BASE_URL` | IVIS-Backend API base URL | `http://localhost:4780/api` |
| `NEXT_PUBLIC_APP_NAME` | Application title | `Ivis Opal` |

## Scripts

```bash
npm run dev      # Development server
npm run build    # Production build (TypeScript + ESLint)
npm run start    # Serve production build
npm run lint     # ESLint
```

## Architecture

**Feature-first:** each domain owns `api/`, `components/`, `hooks/`, `types.ts` (and optional `mappers.ts`). App Router pages under `src/app/` are thin shells that import feature screens. Shared infrastructure lives in `lib/`, `constants/`, `components/ui`, and `store/`.

**Auth:** JWT in `localStorage` (`utils/storage.ts`), session bootstrap via `AuthProvider` + `POST /auth/refresh`, route guards in `features/auth/components` (`PrivateRoute`, `PublicRoute`, `PermissionRoute`). Edge middleware in **`src/middleware.ts` only** (Next.js does not load `src/middlewares/`); reserved for future cookie-based redirects.

**API:** Single Axios instance (`lib/axios.ts`) with interceptors; envelope helpers in `lib/apiResponse.ts`; endpoint paths in `constants/endpoints.ts`.

**Server state (TanStack Query):** `QueryClientProvider` in `app/providers.tsx`. Lists use `useQuery` + `keepPreviousData`; writes use `useMutation` + `queryClient.invalidateQueries()`. Manual refresh: `refetch()` or invalidate — see `useAnprCaptures` / `useUsers`. Query keys in `lib/queryKeys.ts`.

**Client state (Zustand):** `store/app.store.ts` — sidebar, theme, reports mock/filters, notification queue. Not for API list data (that belongs in React Query).

### Conventions

| Area | Rule |
|------|------|
| **Middleware** | Single file: `src/middleware.ts`. Do not use a `middlewares/` folder for the Next.js entry. Extract helpers to `lib/` only if the file grows. |
| **styles/** | Global CSS and Tailwind entry only (`globals.css`, `tailwind.css`, shared table/calendar tokens). Component styles stay in Tailwind classes or colocated modules under `components/` / `features/`. |
| **types/** | Global envelopes and cross-cutting DTOs (`api.types.ts`, `ui.interfaces.ts`). Prefer `features/<domain>/types.ts` for new domain types; legacy `*.interface.ts` files here can move over time. |
| **hooks/** | Shared only: `useDebounce`, `usePagination`, `usePermissions`, `useMasterLookups`, etc. Feature hooks live in `features/<domain>/hooks/`. |
| **Data fetching** | Prefer `useQuery` / `useMutation` in feature hooks; avoid `useEffect` + manual `fetch` for lists. After mutations, `invalidateQueries({ queryKey })`. |
| **Zustand** | `useAppStore` for UI and client-only slices (reports page mock data, sidebar). Do not duplicate server list state in Zustand. |

## Folder structure

```
ivis-admin-panel-v2/
├── public/                          # Static assets (favicon, etc.)
├── src/
│   ├── app/                         # Next.js App Router
│   │   ├── (auth)/                  # Login / forgot-password (no sidebar)
│   │   │   ├── login/page.tsx
│   │   │   ├── forgot-password/page.tsx
│   │   │   └── layout.tsx
│   │   ├── (dashboard)/             # Authenticated shell (sidebar + topbar)
│   │   │   ├── layout.tsx           # PrivateRoute + MainLayout
│   │   │   ├── dashboard/
│   │   │   ├── appointments/
│   │   │   ├── job-management/
│   │   │   ├── master-management/   # vehicles, tests, centres, lines, pcs, cameras, payments
│   │   │   ├── transactions/        # customers, payments, vehicle-records, rop, file-processing
│   │   │   ├── users-management/
│   │   │   ├── reports/
│   │   │   └── configuration/
│   │   ├── layout.tsx               # Root layout (providers, fonts, global CSS)
│   │   ├── providers.tsx            # QueryClient, AuthProvider, Toaster
│   │   ├── page.tsx                 # `/` → login or dashboard
│   │   ├── unauthorized-access/     # 403-style page (public)
│   │   └── not-found.tsx
│   ├── middleware.ts                # Next.js edge middleware (required path)
│   │
│   ├── features/                    # Domain modules
│   │   ├── auth/
│   │   │   ├── api/auth.api.ts
│   │   │   ├── components/          # LoginPage, AuthProvider, route guards
│   │   │   └── types.ts
│   │   ├── users/
│   │   │   ├── api/                 # users.api, roles.api, permission-profiles.api
│   │   │   ├── components/          # UsersPage, UserDetailPage
│   │   │   ├── hooks/
│   │   │   ├── mappers.ts
│   │   │   └── types.ts
│   │   ├── masters/                 # Reference data (vehicles, lines, cameras, …)
│   │   ├── jobs/
│   │   ├── appointments/
│   │   ├── payments/
│   │   ├── customers/
│   │   ├── anpr/                    # ANPR + vehicle records UI
│   │   ├── rop/
│   │   ├── dashboard/
│   │   ├── reports/
│   │   ├── configuration/
│   │   ├── file-processing/
│   │   └── intake/                  # Cross-flow intake context
│   │
│   ├── components/                  # Shared, domain-agnostic UI
│   │   ├── ui/                      # DataTable, SideDrawer, Calendar, …
│   │   ├── layout/                  # Sidebar, Topbar, MainLayout
│   │   └── feedback/                # NotFoundPage, AppToaster, …
│   │
│   ├── lib/
│   │   ├── axios.ts                 # Axios instance + JWT refresh
│   │   ├── apiResponse.ts           # unwrapData, getApiErrorMessage, …
│   │   ├── queryClient.ts           # TanStack Query defaults
│   │   └── queryKeys.ts
│   │
│   ├── store/                       # Global Zustand only
│   │   ├── app.store.ts
│   │   ├── ui.store.ts
│   │   └── notification.store.ts
│   │
│   ├── hooks/                       # useDebounce, usePermissions, useMasterLookups
│   ├── utils/                       # cn, format, storage, validators
│   ├── constants/                   # routes, endpoints, permissions, config
│   ├── types/                       # Shared DTOs & API envelopes (api.types.ts, *.interface.ts)
│   └── styles/                      # globals.css, Tailwind entry
│
├── docs/
│   ├── MOCK_SCREENS.md
│   └── CUTOVER_CHECKLIST.md
├── scripts/                         # One-off migration helpers (optional)
├── .env.example
├── next.config.ts
├── postcss.config.mjs
├── tailwind.config.ts
└── tsconfig.json                    # `@/*` → `src/*`
```

### Layer flow (example: users list)

```
app/(dashboard)/users-management/page.tsx   → thin route shell
  → features/users/components/UsersPage.tsx
    → features/users/hooks/useUsers.ts
      → features/users/api/users.api.ts
        → lib/axios.ts → IVIS-Backend
```

## Path alias

Use `@/` for imports from `src/` (e.g. `@/features/users/hooks/useUsers`, `@/lib/axios`).

## Screens without backend APIs

Reports, configuration, file-processing, and some dashboard stats use local/mock data until backend endpoints exist. See [docs/MOCK_SCREENS.md](docs/MOCK_SCREENS.md).

## Migration notes

- Legacy folders `src/api/`, `src/views/`, `src/router/`, and `src/interfaces/` were consolidated into `lib/`, `features/*/`, `constants/`, and `types/`.
- Do **not** add `src/middlewares/` — Next.js only executes `src/middleware.ts`.
- Route groups: `(auth)` for public auth pages, `(dashboard)` for the main shell (URLs unchanged).
- Optional scripts under `scripts/` (`migrate-structure.mjs`, `fix-imports.mjs`) were used for the restructure; safe to delete after cutover.

## Related repos

- [IVIS-Backend](../IVIS-Backend) — NestJS API
- [IVIS-Admin-Panel](../IVIS-Admin-Panel) — Vite SPA (parity reference)
