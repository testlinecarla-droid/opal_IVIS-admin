# IVIS Admin Panel Rules

Next.js 15 App Router, React 19, TypeScript strict, TanStack Query v5, Zustand v5, Axios, Tailwind CSS v4.

## Architecture — Non-Obvious Rules

**Feature-first structure (CRITICAL):**
```
features/<domain>/
  api/<domain>.api.ts    # HTTP only — no React imports, no hooks
  components/            # screens + feature UI
  hooks/                 # useQuery / useMutation only
  mappers.ts             # API DTO ↔ view model conversion
  types.ts               # domain view models
```

**Constants — always use, never inline strings:**
- `ROUTES` from `constants/routes.ts` — all URL paths
- `ENDPOINTS` from `constants/endpoints.ts` — all API paths
- `ENV_CONFIG` from `constants/config.ts` — all env vars. Never `process.env` directly outside this file.

**Path alias:** `@/` → `src/` — use for all cross-folder imports

**API response unwrapping (REQUIRED):**
```typescript
// from lib/apiResponse.ts
unwrapData<T>(response)           // single resource
unwrapPaginated<T>(response)      // paginated list
getApiErrorMessage(error, fallback)
```
Backend envelope: `{ success, statusCode, message, data: T, meta?: PaginationMeta }`

**Zustand (`useAppStore`):** Client UI state ONLY — sidebar collapsed, theme, mock filters.
Never store server/API list data in Zustand — use React Query for that.

**App Router pages are thin shells ONLY:**
```tsx
// app/(dashboard)/users-management/page.tsx
export default function Page() {
  return (
    <PermissionRoute required={PERMISSIONS.USERS_VIEW}>
      <UsersPage />
    </PermissionRoute>
  );
}
```
No business logic, no direct API calls, no data fetching in `app/**/page.tsx`.

**`"use client"` rule:** Required on any component or hook that uses state, effects, event handlers, or browser APIs. Server components by default.

## TanStack Query Patterns

```typescript
// Search with debounce
const debouncedSearch = useDebounce(search, 300);
useQuery({ queryKey: queryKeys.users.list({ page, search: debouncedSearch }) })

// Reset page when search changes
useEffect(() => setPage(1), [debouncedSearch]);

// Mutation with cache invalidation
useMutation({
  mutationFn: usersApi.create,
  onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.users.all }),
});
```

- `keepPreviousData: true` on all list queries
- `queryKeys` → extend `lib/queryKeys.ts`
- Never manual `useEffect` + fetch for data that React Query can own

## Auth

- JWT refresh: `lib/axios.ts` interceptors — do not add refresh logic elsewhere
- Session: `localStorage` via `utils/storage.ts`
- AuthProvider bootstraps via `POST /auth/refresh` in `providers.tsx`
- Middleware: only `src/middleware.ts` — no `src/middlewares/`

## Layer Flow

```
app/(dashboard)/<path>/page.tsx     → thin shell
  features/<domain>/components/     → screen/UI
    features/<domain>/hooks/        → React Query
      features/<domain>/api/        → Axios + unwrap
        lib/axios.ts                → Backend
```

## New Feature Checklist

1. `constants/endpoints.ts` — add `ENDPOINTS.<FEATURE>`
2. `features/<domain>/types.ts` — view models
3. `features/<domain>/api/<domain>.api.ts` — HTTP layer
4. `lib/queryKeys.ts` — add keys
5. `features/<domain>/hooks/use<Feature>.ts` — queries + mutations
6. `features/<domain>/components/<Feature>Page.tsx` — screen
7. `app/(dashboard)/<path>/page.tsx` — thin shell
8. `constants/routes.ts` — add `ROUTES.<KEY>` if new path

## Skills

- `/nextjs-page` — create App Router page + feature component shell
- `/react-component` — build feature component
- `/api-integration` — wire React Query hook + API module
- `/form-builder` — build form with validation
- `/ui-debug` — debug hydration/component errors
