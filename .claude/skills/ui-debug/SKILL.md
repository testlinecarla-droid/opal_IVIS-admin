---
description: Debug broken React/Next.js components in IVIS Admin Panel — hydration errors, rendering bugs, missing data, stale queries, layout issues. Use when a component is broken, has a hydration error, shows wrong data, or is not rendering correctly.
when_to_use: Triggered by "why is this broken", "fix this component", "hydration error", "component not rendering", "debug UI", "not showing data", "infinite loop", "stale data"
---

Debug the `$ARGUMENTS` issue in IVIS Admin Panel.

## Hydration errors

**Symptoms:** `Error: Hydration failed`, content differs between server and client.

**Causes and fixes:**
- Missing `"use client"` on component using `useState`, `useEffect`, event handlers, or browser APIs (`window`, `localStorage`)
  → Add `"use client"` at the top of the file
- Dynamic content rendered on server (timestamps, random IDs, `Date.now()`)
  → Use `suppressHydrationWarning` on the element, or render in `useEffect`
- Mismatched HTML nesting (`<div>` inside `<p>`, `<tr>` outside `<tbody>`)
  → Fix the DOM structure
- Third-party library rendering differently on server
  → Dynamic import: `const Component = dynamic(() => import('./Component'), { ssr: false })`

## Data not showing

**Checklist:**
1. Is the API call succeeding? Check Network tab — look for 401/403/404/500
2. Is `ENDPOINTS.<NAME>` pointing to the correct path?
3. Is the response being unwrapped? Verify `unwrapData` / `unwrapPaginated` is called
4. Check React Query Devtools — what is the query `status` and `data`?
5. Is `"use client"` on the hook file?
6. Is `ENV_CONFIG.API_BASE_URL` set correctly in `.env.local`?

## Component not updating after mutation

**Checklist:**
1. Is `queryClient.invalidateQueries({ queryKey: queryKeys.<name>.all })` called in `onSuccess`?
2. Is the query key in `invalidateQueries` a prefix of the list query key?
3. Is the mutation returning an error silently? Check `mutation.error`

## Stale data / infinite refetch

- Duplicate query keys: two `useQuery` calls with the same key but different deps
- `useEffect` triggering state updates that change the query key on every render
- Fix: memoize params object or use `useDebounce` before including in query key

## Zustand vs React Query confusion

- If data comes from the server: must be in React Query, NOT `useAppStore`
- If UI state (open/closed, selected tab): must be in `useState` or `useAppStore`, NOT React Query

## Debug approach

1. Read the browser console error message fully — it often names the file and line
2. Check Network tab for failed API requests
3. React Query Devtools: check query key, status, and data shape
4. Add temporary `console.log` at the hook boundary to trace data flow
5. Check `"use client"` on the component that has the issue
6. Verify the component is actually mounted (check React DevTools component tree)
