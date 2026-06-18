---
description: Create a new App Router page and feature component shell for IVIS Admin Panel. Use when creating a page, adding a route, or building a new view in the dashboard.
when_to_use: Triggered by "create a page", "add a route", "build a view", "new page", "add a screen", "new dashboard page"
argument-hint: [feature-name]
---

Scaffold the `$ARGUMENTS` page following IVIS Admin Panel patterns.

## 1. Route shell (thin — no logic)

`app/(dashboard)/<path>/page.tsx`:
```tsx
import { PermissionRoute } from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import { <Name>Page } from '@/features/<name>/components/<Name>Page';

export default function Page() {
  return (
    <PermissionRoute required={PERMISSIONS.<NAME>_VIEW}>
      <<Name>Page />
    </PermissionRoute>
  );
}
```
- No `async`, no data fetching, no business logic
- Route groups `(auth)` / `(dashboard)` do not affect URLs

## 2. Add to ROUTES

`constants/routes.ts`:
```typescript
export const ROUTES = {
  // ...existing
  <NAME>: '/<path>',
} as const;
```

## 3. Feature component

`features/<name>/components/<Name>Page.tsx`:
```tsx
"use client";

import { use<Name>List } from '../hooks/use<Name>';

export function <Name>Page() {
  const { data, isLoading, error } = use<Name>List({ page: 1, pageSize: 10 });

  if (isLoading) return <div>Loading...</div>;

  return (
    <div>
      {/* page content */}
    </div>
  );
}
```

## 4. Feature types

`features/<name>/types.ts`:
```typescript
export interface <Name>ListItem {
  id: number;
  // view model fields
}
```

## Next steps

After creating the page shell, use `/api-integration` to wire up data fetching and `/react-component` for UI components.
