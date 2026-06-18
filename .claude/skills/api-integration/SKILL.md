---
description: Wire up a React Query hook and API module for an IVIS Admin Panel feature. Use when calling the API, fetching data from the backend, connecting frontend to backend, or adding a useQuery/useMutation hook.
when_to_use: Triggered by "call the API", "fetch data from", "connect frontend to backend", "add React Query", "useQuery", "useMutation", "wire up data"
argument-hint: [feature-name]
---

Wire up data fetching for `$ARGUMENTS` following IVIS patterns.

## 1. Add endpoint constants

`constants/endpoints.ts`:
```typescript
export const ENDPOINTS = {
  // ...existing
  <NAME>: {
    LIST: '/<name>s',
    DETAIL: (id: number) => `/<name>s/${id}`,
    CREATE: '/<name>s',
    UPDATE: (id: number) => `/<name>s/${id}`,
    DELETE: (id: number) => `/<name>s/${id}`,
  },
} as const;
```

## 2. API module

`features/<name>/api/<name>.api.ts`:
```typescript
import { apiClient } from '@/lib/axios';
import { ENDPOINTS } from '@/constants/endpoints';
import { unwrapData, unwrapPaginated } from '@/lib/apiResponse';
import type { <Name>ListItem, <Name>Detail, Create<Name>Payload } from '../types';
import type { PaginationParams } from '@/types/api.types';

export const <name>Api = {
  getAll: (params: PaginationParams) =>
    apiClient.get(ENDPOINTS.<NAME>.LIST, { params }).then(unwrapPaginated<<Name>ListItem>),

  getById: (id: number) =>
    apiClient.get(ENDPOINTS.<NAME>.DETAIL(id)).then(unwrapData<<Name>Detail>),

  create: (payload: Create<Name>Payload) =>
    apiClient.post(ENDPOINTS.<NAME>.CREATE, payload).then(unwrapData<<Name>Detail>),

  update: (id: number, payload: Partial<Create<Name>Payload>) =>
    apiClient.patch(ENDPOINTS.<NAME>.UPDATE(id), payload).then(unwrapData<<Name>Detail>),

  remove: (id: number) =>
    apiClient.delete(ENDPOINTS.<NAME>.DELETE(id)).then(unwrapData<void>),
};
```
No React imports in API modules.

## 3. Query keys

`lib/queryKeys.ts`:
```typescript
<name>: {
  all: ['<name>'] as const,
  list: (params: PaginationParams) => ['<name>', 'list', params] as const,
  detail: (id: number) => ['<name>', 'detail', id] as const,
},
```

## 4. Hook

`features/<name>/hooks/use<Name>.ts`:
```typescript
"use client";
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useDebounce } from '@/hooks/useDebounce';
import { queryKeys } from '@/lib/queryKeys';
import { <name>Api } from '../api/<name>.api';
import type { PaginationParams } from '@/types/api.types';

export function use<Name>List(params: PaginationParams) {
  const debouncedSearch = useDebounce(params.search ?? '', 300);
  return useQuery({
    queryKey: queryKeys.<name>.list({ ...params, search: debouncedSearch }),
    queryFn: () => <name>Api.getAll({ ...params, search: debouncedSearch }),
    placeholderData: (prev) => prev, // keepPreviousData equivalent in v5
  });
}

export function useCreate<Name>() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: <name>Api.create,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.<name>.all }),
  });
}

export function useUpdate<Name>() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, payload }: { id: number; payload: Partial<Create<Name>Payload> }) =>
      <name>Api.update(id, payload),
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.<name>.all }),
  });
}

export function useDelete<Name>() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: <name>Api.remove,
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.<name>.all }),
  });
}
```

## Rules

- No axios calls outside `features/*/api/*.api.ts`
- Reset page to 1 when search changes: `useEffect(() => setPage(1), [debouncedSearch])`
- Error handling: `getApiErrorMessage(error, 'Failed to load')` from `lib/apiResponse.ts`
