---
description: Build a React feature component for IVIS Admin Panel following feature-first architecture. Use when building a component, creating UI, adding a card, modal, drawer, table, or any UI element.
when_to_use: Triggered by "build a component", "create a UI for", "add a card", "add a modal", "add a drawer", "build UI", "create a table component", "add a sidebar"
argument-hint: [component-name]
---

Build the `$ARGUMENTS` component following IVIS Admin Panel conventions.

## Location

- Feature-specific screen: `features/<domain>/components/<Name>Page.tsx`
- Feature sub-component: `features/<domain>/components/<Name>.tsx`
- Shared/reusable UI: `components/ui/<Name>.tsx`
- Layout-level: `components/layout/<Name>.tsx`

Check `components/ui/` for existing components (DataTable, SideDrawer, etc.) before creating a new one.

## Component pattern

```tsx
"use client";

import { cn } from '@/utils/cn';

interface <Name>Props {
  // explicit prop types — no `any`
}

export function <Name>({ ... }: <Name>Props) {
  return (
    <div className={cn("base-classes", {
      "conditional-class": condition,
    })}>
      {/* content */}
    </div>
  );
}
```

## Modal / Drawer pattern

```tsx
"use client";

interface <Name>DrawerProps {
  isOpen: boolean;
  onClose: () => void;
  // data props
}

export function <Name>Drawer({ isOpen, onClose }: <Name>DrawerProps) {
  return (
    <SideDrawer isOpen={isOpen} onClose={onClose} title="<Name>">
      {/* drawer content */}
    </SideDrawer>
  );
}
```

## Rules

- `"use client"` required if using state, effects, event handlers, or browser APIs
- Use `cn()` from `@/utils/cn` for conditional Tailwind classes
- `import type` for type-only imports
- No direct API/axios calls inside components — data comes via hooks
- Keep files under ~300 lines — split large components into sub-components
- Use `@/` alias for all cross-folder imports
