---
description: Build a form with validation for IVIS Admin Panel. Use when creating a form, adding inputs, or building a form with validation for create/edit operations.
when_to_use: Triggered by "create a form", "add inputs", "build a form", "form with validation", "add a form", "create/edit form", "input fields"
argument-hint: [feature-name]
---

Build the `$ARGUMENTS` form following IVIS Admin Panel patterns.

## Check existing patterns first

Look at `features/users/components/` for the reference form implementation used in this project before building.

## Form component structure

`features/<name>/components/<Name>Form.tsx`:
```tsx
"use client";

import { useState } from 'react';
import { cn } from '@/utils/cn';
import type { Create<Name>Payload } from '../types';

interface <Name>FormProps {
  onSubmit: (data: Create<Name>Payload) => void;
  isLoading?: boolean;
  defaultValues?: Partial<Create<Name>Payload>;
  onCancel?: () => void;
}

export function <Name>Form({
  onSubmit,
  isLoading = false,
  defaultValues,
  onCancel,
}: <Name>FormProps) {
  const [formData, setFormData] = useState<Partial<Create<Name>Payload>>(
    defaultValues ?? {}
  );
  const [errors, setErrors] = useState<Partial<Record<keyof Create<Name>Payload, string>>>({});

  function validate(): boolean {
    const next: typeof errors = {};
    if (!formData.name?.trim()) next.name = 'Name is required';
    // add field validations
    setErrors(next);
    return Object.keys(next).length === 0;
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!validate()) return;
    onSubmit(formData as Create<Name>Payload);
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label className="block text-sm font-medium mb-1">Name</label>
        <input
          type="text"
          value={formData.name ?? ''}
          onChange={(e) => setFormData({ ...formData, name: e.target.value })}
          className={cn(
            "w-full px-3 py-2 border rounded-md",
            errors.name ? "border-red-500" : "border-gray-300"
          )}
        />
        {errors.name && <p className="text-red-500 text-xs mt-1">{errors.name}</p>}
      </div>

      <div className="flex gap-2 justify-end">
        {onCancel && (
          <button type="button" onClick={onCancel} className="...">
            Cancel
          </button>
        )}
        <button type="submit" disabled={isLoading} className="...">
          {isLoading ? 'Saving...' : 'Save'}
        </button>
      </div>
    </form>
  );
}
```

## Usage in a drawer/modal

```tsx
const createMutation = useCreate<Name>();

<<Name>Form
  onSubmit={(data) => createMutation.mutate(data, { onSuccess: onClose })}
  isLoading={createMutation.isPending}
  onCancel={onClose}
/>
```

## Rules

- Form component is pure UI — mutation (`useMutation`) stays in the parent or is passed via props
- `disabled={isLoading}` on submit button during mutation
- Validate on submit, not on every keystroke (unless UX demands it)
- Map form state to `Create<Name>Payload` type before calling `onSubmit`
- Show inline field-level errors, not just a toast
- Re-use input/select/checkbox components from `components/ui/` if they exist
