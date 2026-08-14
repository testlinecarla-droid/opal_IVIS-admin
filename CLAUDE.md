# IVIS Admin Panel Rules

Next.js 15 App Router, React 19, TypeScript strict, TanStack Query v5, Zustand v5, Axios, Tailwind CSS v4.

## Dates & time — always Oman time

- The app displays all dates in **Oman time (Asia/Muscat, UTC+4, no DST)**, never the machine/browser timezone. Backend stores/serves **UTC** (`process.env.TZ`/`PGTZ` pinned to UTC in main.ts + data-source.ts).
- Use the helpers in `@/utils/format` — never `new Date(...).toLocaleString()`, `getHours()`, or `toISOString().split('T')[0]` for display:
  - Display: `formatDateTime`, `formatDateShort`, `formatTime12h`, `formatDateOnly`.
  - `datetime-local` inputs: `nowOmanInput()` (default), `isoToOmanInput(iso)` (prefill), `omanInputToISO(local)` (submit). For a Y/M/D picker use `omanDateToISO(...)`.

## Verifying changes (DO NOT clobber the dev cache)

- The dev server (`next dev`) and `next build` share the same `.next` folder. Running `next build` while `next dev` is up overwrites the chunks the running server/browser reference → `_next/static/chunks/*` **404s** and the app renders unstyled. This is a cache mismatch, not a code crash.
- Package manager is **npm** (`package-lock.json`) — never run pnpm/yarn here.
- To check a change compiles, use **`npm run typecheck`** (`tsc --noEmit`) — it never touches `.next`. Do **not** run `npm run build` to "verify" while the dev server is running.
- If a production build is genuinely needed: stop `next dev` first, then after building run `rm -rf .next` before starting `next dev` again.
- Recovery when it happens: stop dev → `rm -rf .next` → `npm run dev` → hard-refresh (Ctrl+Shift+R).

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

## UI Conventions

**Row actions — view is row-click, not an icon:** In DataTable lists, "View details" is triggered by clicking the row (`onRowClick` → open the detail drawer/modal). Do NOT add a separate eye/view icon in the Actions column. The Actions column holds only mutating actions (Edit, Delete, Convert, etc.), each with `e.stopPropagation()` so they don't also fire the row's view handler.

**Never render a raw enum — use `formatEnumLabel`:** Values from the database or an external provider arrive as SCREAMING_SNAKE or snake_case (`ONLINE_CARD`, `IN_PROGRESS`, `super_admin`). Those are machine identifiers, not labels, and must never reach the screen as-is. Pass them through `formatEnumLabel` from `@/utils/format` → `Online Card`, `In Progress`, `Super Admin`.

```tsx
// wrong — leaks the wire format to the operator
<Field label="Method" value={raw.payment_method} />

// right
<Field label="Method" value={formatEnumLabel(raw.payment_method) || '—'} />
```

Applies to status badges too: `StatusBadge` keys on title-case (`Paid`, not `PAID`), so a provider value must be formatted before it is passed in or the badge silently falls through to its neutral default. `formatRoleName` is a deprecated alias of the same function — prefer `formatEnumLabel` in new code.

## Skills

- `/nextjs-page` — create App Router page + feature component shell
- `/react-component` — build feature component
- `/api-integration` — wire React Query hook + API module
- `/form-builder` — build form with validation
- `/ui-debug` — debug hydration/component errors
