# Font Design Alignments & Typography System

> **Reference Guide** — Trainery Frontend Typography Standards  
> Last updated: 2026-06-25

---

## Table of Contents

1. [Font Family](#font-family)
2. [Typography Scale](#typography-scale)
3. [Font Weights](#font-weights)
4. [Line Heights](#line-heights)
5. [Usage Examples](#usage-examples)
6. [Tables Typography](#tables-typography)
7. [Component Patterns](#component-patterns)
8. [Quick Reference](#quick-reference)

---

## Font Family

### Primary Font: Inter

```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

:root {
  font-family: 'Inter', system-ui, Avenir, Helvetica, Arial, sans-serif;
}
```

### Fallback Stack
```
Inter → system-ui → Avenir → Helvetica → Arial → sans-serif
```

### Font Rendering Optimization
```css
:root {
  line-height: 1.5;
  font-weight: 400;
  font-synthesis: none;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

---

## Typography Scale

### Semantic Font Sizes

| Token | Size | Line Height | Weight | Tailwind Class | Usage |
|-------|------|-------------|--------|----------------|-------|
| `display` | 40px | 1.1 | 700 | `text-display` | Hero headlines, landing pages |
| `h1` | 32px | 1.15 | 700 | `text-h1` | Page titles |
| `h2` | 28px | 1.2 | 700 | `text-h2` | Major section headers |
| `h3` | 24px | 1.25 | 600 | `text-h3` | Section headers |
| `stat` | 22px | 1.1 | 700 | `text-stat` | KPI numbers, statistics |
| `h4` | 18px | 1.3 | 600 | `text-h4` | Subsection headers |
| `h5` | 15px | 1.4 | 600 | `text-h5` | Card headers, minor sections |
| `body` | 14px | 1.5 | 400 | `text-body` | Default body text |
| `h6` | 13px | 1.4 | 600 | `text-h6` | Small headers, card titles |
| `body-sm` | 13px | 1.5 | 400 | `text-body-sm` | Secondary body text |
| `body-xs` | 12px | 1.4 | 400 | `text-body-xs` | Captions, helper text |
| `label` | 11px | 1.4 | 500 | `text-label` | Form labels, metadata |
| `meta` | 10px | 1.4 | 500 | `text-meta` | Timestamps, pills, badges |

### CSS Variables (from dashboard-tokens.css)

```css
:root {
  --font-display:  40px;   --font-display-leading: 1.1;
  --font-h1:       32px;   --font-h1-leading:      1.15;
  --font-h2:       28px;   --font-h2-leading:      1.2;
  --font-h3:       24px;   --font-h3-leading:      1.25;
  --font-h4:       18px;   --font-h4-leading:      1.3;
  --font-h5:       15px;   --font-h5-leading:      1.4;
  --font-h6:       13px;   --font-h6-leading:      1.4;
  --font-body:     14px;   --font-body-leading:    1.5;
  --font-body-sm:  13px;   --font-body-sm-leading: 1.5;
  --font-label:    11px;   --font-label-leading:   1.4;
  --font-meta:     10px;   --font-meta-leading:    1.4;
}
```

---

## Font Weights

| Weight Name | Value | CSS Variable | Usage |
|-------------|-------|--------------|-------|
| Regular | 400 | `--font-weight-regular` | Body text, descriptions, paragraphs |
| Medium | 500 | `--font-weight-medium` | Labels, metadata, subtle emphasis |
| Semibold | 600 | `--font-weight-semibold` | Subheadings, card titles, buttons |
| Bold | 700 | `--font-weight-bold` | Headlines, KPI values, strong emphasis |

### Tailwind Classes
```html
<span class="font-normal">Regular (400)</span>
<span class="font-medium">Medium (500)</span>
<span class="font-semibold">Semibold (600)</span>
<span class="font-bold">Bold (700)</span>
```

---

## Line Heights

| Token | Value | Tailwind Class | Usage |
|-------|-------|----------------|-------|
| tight | 1.25 | `leading-tight` | Compact headings, titles |
| snug | 1.375 | `leading-snug` | Semi-compact text |
| normal | 1.5 | `leading-normal` | Body text (default) |
| relaxed | 1.625 | `leading-relaxed` | Long-form content, readability |

---

## Usage Examples

### Page Headers

```tsx
// Page title (h1)
<h1 className="text-h1 font-bold text-ink-strong">
  Performance Dashboard
</h1>

// Alternative with standard Tailwind
<h1 className="text-3xl font-bold text-gray-900">
  Performance Dashboard
</h1>
```

### Section Headers

```tsx
// Major section (h2)
<h2 className="text-h2 font-bold text-ink-strong">
  Team Overview
</h2>

// Subsection (h3)
<h3 className="text-h3 font-semibold text-ink">
  Active Cycles
</h3>

// Card header (h4)
<h4 className="text-h4 font-semibold text-ink-strong">
  Review Progress
</h4>
```

### KPI / Statistics

```tsx
// Large stat number
<p className="text-stat font-bold text-ink-strong tnum">
  2,450
</p>

// With standard Tailwind
<p className="text-3xl font-bold text-gray-800 tracking-tight">
  2,450
</p>

// Stat label below
<p className="text-label font-medium text-ink-muted uppercase tracking-wider">
  Total Employees
</p>
```

### Body Text

```tsx
// Default body
<p className="text-body text-ink">
  This is the standard body text used throughout the application.
</p>

// Small body text
<p className="text-body-sm text-ink-muted">
  Secondary information or descriptions.
</p>

// Extra small / captions
<p className="text-body-xs text-ink-subtle">
  Helper text or captions.
</p>
```

### Labels & Metadata

```tsx
// Form label
<label className="text-label font-medium text-ink-muted">
  Email Address
</label>

// Timestamp / meta info
<span className="text-meta font-medium text-ink-subtle">
  Updated 2 hours ago
</span>

// Badge / pill text
<span className="text-meta font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
  Active
</span>
```

### Buttons

```tsx
// Primary button
<button className="text-body font-semibold px-4 py-2 bg-primary text-white rounded-lg">
  Submit
</button>

// Small button
<button className="text-body-sm font-medium px-3 py-1.5 bg-secondary text-secondary-foreground rounded-md">
  Cancel
</button>
```

---

## Tables Typography

### Table Header
```tsx
<thead>
  <tr className="text-label font-semibold text-ink-muted uppercase tracking-wider">
    <th className="px-4 py-3">Name</th>
    <th className="px-4 py-3">Status</th>
    <th className="px-4 py-3">Date</th>
  </tr>
</thead>

// Alternative pattern used in project
<tr className="text-[11px] font-bold text-gray-500 uppercase">
  <th>Column Name</th>
</tr>
```

### Table Body
```tsx
<tbody>
  <tr className="text-body text-ink hover:bg-muted/50">
    <td className="px-4 py-4 font-medium">John Doe</td>
    <td className="px-4 py-4">Active</td>
    <td className="px-4 py-4 text-ink-muted">Jan 15, 2026</td>
  </tr>
</tbody>

// Alternative pattern
<tr className="text-xs hover:bg-gray-50">
  <td className="px-4 py-4 text-gray-700 font-medium">Item Name</td>
</tr>
```

### Table Status Badges
```tsx
<span className="text-meta font-bold px-2 py-1 rounded-md bg-cyan-400 text-white">
  Assigned
</span>

<span className="text-meta font-semibold px-1.5 py-0.5 rounded bg-success-bg text-success">
  Completed
</span>
```

---

## Component Patterns

### Card Component

```tsx
<div className="bg-card rounded-card border border-border-card p-6">
  {/* Card Title */}
  <h3 className="text-h5 font-semibold text-ink-strong mb-2">
    Card Title
  </h3>
  
  {/* Card Description */}
  <p className="text-body-sm text-ink-muted mb-4">
    Card description or subtitle goes here.
  </p>
  
  {/* Card Content */}
  <div className="text-body text-ink">
    Main content area
  </div>
  
  {/* Card Footer / Meta */}
  <div className="text-meta text-ink-subtle mt-4">
    Last updated: 2 hours ago
  </div>
</div>
```

### Dashboard KPI Card

```tsx
<div className="bg-kpi-k1-bg border border-kpi-k1-border rounded-card p-4">
  {/* KPI Label */}
  <p className="text-label font-medium text-kpi-k1-fg uppercase tracking-wider mb-1">
    Total Revenue
  </p>
  
  {/* KPI Value */}
  <p className="text-stat font-bold text-ink-strong tnum">
    $124,500
  </p>
  
  {/* KPI Change Indicator */}
  <span className="text-meta font-medium text-success">
    +12.5%
  </span>
</div>
```

### Navigation / Sidebar

```tsx
{/* Section Label */}
<p className="text-label font-semibold text-ink-subtle uppercase tracking-wider px-3 mb-2">
  Main Menu
</p>

{/* Nav Item */}
<a className="text-body-sm font-medium text-ink hover:text-primary px-3 py-2 rounded-md">
  Dashboard
</a>

{/* Active Nav Item */}
<a className="text-body-sm font-semibold text-primary bg-primary/10 px-3 py-2 rounded-md">
  Dashboard
</a>
```

### Form Elements

```tsx
{/* Form Group */}
<div className="space-y-1.5">
  {/* Label */}
  <label className="text-label font-medium text-ink-muted">
    Email Address
  </label>
  
  {/* Input */}
  <input 
    type="email" 
    className="text-body text-ink placeholder:text-ink-subtle w-full px-3 py-2 border rounded-md"
    placeholder="Enter your email"
  />
  
  {/* Helper Text */}
  <p className="text-body-xs text-ink-subtle">
    We'll never share your email.
  </p>
  
  {/* Error Text */}
  <p className="text-body-xs text-destructive">
    Please enter a valid email address.
  </p>
</div>
```

### Modal / Dialog

```tsx
<div className="bg-card rounded-modal shadow-modal p-6">
  {/* Modal Title */}
  <h2 className="text-h3 font-bold text-ink-strong mb-2">
    Confirm Action
  </h2>
  
  {/* Modal Description */}
  <p className="text-body text-ink-muted mb-6">
    Are you sure you want to proceed with this action?
  </p>
  
  {/* Modal Actions */}
  <div className="flex gap-3 justify-end">
    <button className="text-body font-medium text-ink-muted px-4 py-2">
      Cancel
    </button>
    <button className="text-body font-semibold text-white bg-primary px-4 py-2 rounded-md">
      Confirm
    </button>
  </div>
</div>
```

---

## Quick Reference

### Font Import
```css
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');
```

### Base CSS Setup
```css
:root {
  font-family: 'Inter', system-ui, Avenir, Helvetica, Arial, sans-serif;
  line-height: 1.5;
  font-weight: 400;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
```

### Tailwind Config (fontFamily)
```javascript
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Avenir', 'Helvetica', 'Arial', 'sans-serif'],
      },
      fontSize: {
        'display': ['40px', { lineHeight: '1.1',  fontWeight: '700' }],
        'h1':      ['32px', { lineHeight: '1.15', fontWeight: '700' }],
        'h2':      ['28px', { lineHeight: '1.2',  fontWeight: '700' }],
        'h3':      ['24px', { lineHeight: '1.25', fontWeight: '600' }],
        'stat':    ['22px', { lineHeight: '1.1',  fontWeight: '700' }],
        'h4':      ['18px', { lineHeight: '1.3',  fontWeight: '600' }],
        'h5':      ['15px', { lineHeight: '1.4',  fontWeight: '600' }],
        'body':    ['14px', { lineHeight: '1.5',  fontWeight: '400' }],
        'h6':      ['13px', { lineHeight: '1.4',  fontWeight: '600' }],
        'body-sm': ['13px', { lineHeight: '1.5',  fontWeight: '400' }],
        'body-xs': ['12px', { lineHeight: '1.4',  fontWeight: '400' }],
        'label':   ['11px', { lineHeight: '1.4',  fontWeight: '500' }],
        'meta':    ['10px', { lineHeight: '1.4',  fontWeight: '500' }],
      },
    },
  },
};
```

### Common Combinations

| Use Case | Classes |
|----------|---------|
| Page Title | `text-h1 font-bold text-ink-strong` |
| Section Header | `text-h3 font-semibold text-ink` |
| Card Title | `text-h5 font-semibold text-ink-strong` |
| Body Text | `text-body text-ink` |
| Muted Text | `text-body-sm text-ink-muted` |
| Table Header | `text-label font-semibold text-ink-muted uppercase` |
| Table Cell | `text-body text-ink` |
| Button | `text-body font-semibold` |
| Badge | `text-meta font-semibold` |
| Form Label | `text-label font-medium text-ink-muted` |
| Helper Text | `text-body-xs text-ink-subtle` |
| KPI Value | `text-stat font-bold text-ink-strong tnum` |
| Timestamp | `text-meta text-ink-subtle` |

### Tabular Numbers
For numeric values (KPIs, statistics, tables), use the `.tnum` utility class:
```css
.tnum { font-variant-numeric: tabular-nums; }
```
```tsx
<span className="text-stat font-bold tnum">1,234,567</span>
```

---

## Migration Notes

When migrating from arbitrary font sizes to the design system tokens:

| Old Pattern | New Pattern |
|-------------|-------------|
| `text-[10px]` | `text-meta` |
| `text-[11px]` | `text-label` |
| `text-[12px]` | `text-body-xs` |
| `text-[13px]` | `text-body-sm` or `text-h6` |
| `text-[14px]` | `text-body` |
| `text-[15px]` | `text-h5` |
| `text-[18px]` | `text-h4` |
| `text-[22px]` | `text-stat` |
| `text-[24px]` | `text-h3` |
| `text-[28px]` | `text-h2` |
| `text-[32px]` | `text-h1` |
| `text-[40px]` | `text-display` |

---

## Text Color Tokens

Use semantic color tokens for text instead of arbitrary colors:

| Token | Class | Usage |
|-------|-------|-------|
| Strong | `text-ink-strong` | Primary headings, emphasis |
| Default | `text-ink` | Body text |
| Muted | `text-ink-muted` | Secondary text |
| Subtle | `text-ink-subtle` | Tertiary text, captions |

```tsx
<h1 className="text-ink-strong">Primary Heading</h1>
<p className="text-ink">Main body text</p>
<p className="text-ink-muted">Secondary information</p>
<span className="text-ink-subtle">Timestamp or caption</span>
```
