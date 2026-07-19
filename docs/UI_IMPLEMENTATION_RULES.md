# MailOdi UI Implementation Rules

> Version: 1.0
> Status: Active
> Applies to: All frontend implementation tasks

---

# Purpose

This document defines the engineering implementation rules for modifying the MailOdi frontend.

These rules are intended to reduce unnecessary refactoring, preserve stability, and ensure that UI changes remain predictable and reviewable.

---

# Rule 1 — Smallest Possible Change

Always implement the smallest correct solution.

If a task can be completed by changing 10 lines of code, do not rewrite 100.

Avoid introducing abstractions that are unnecessary for the requested task.

---

# Rule 2 — Respect Existing Architecture

Before modifying code:

- Understand the existing component.
- Understand its state.
- Understand its props.
- Understand its dependencies.

Do not rewrite code simply because you would structure it differently.

---

# Rule 3 — Do Not Refactor Without Permission

Unless explicitly instructed:

Never:

- Refactor components
- Rename components
- Rename functions
- Rename CSS classes
- Rename CSS variables
- Rename IDs
- Split files
- Merge files
- Move files
- Replace styling systems

Implementation improvements should only occur when requested.

---

# Rule 4 — Preserve Behaviour

UI changes must not change:

- API behaviour
- Routing
- Authentication
- State management
- Backend communication
- Loading logic
- Error handling
- Keyboard shortcuts
- Existing interactions

Unless explicitly required.

---

# Rule 5 — Design Reference Usage

`design-reference/mailodi.html` exists as a visual reference.

It is **not** a production implementation.

Use it to understand:

- Layout
- Spacing
- Typography
- Colors
- Interaction intent

Do not copy its HTML structure directly into React.

Do not recreate its DOM unnecessarily.

---

# Rule 6 — Component Stability

Keep existing components stable.

Prefer:

- Editing JSX
- Removing unused elements
- Updating existing CSS

Avoid replacing entire components.

---

# Rule 7 — CSS Rules

When editing styles:

Remove only CSS that becomes genuinely unused.

Do not:

- Rename variables
- Reorganize files
- Reformat entire stylesheets
- Change global spacing
- Change typography
- Change color tokens

---

# Rule 8 — React Rules

Follow existing React patterns.

Prefer:

- Existing hooks
- Existing state
- Existing utility functions
- Existing component structure

Do not introduce a different architecture for a small feature.

---

# Rule 9 — Performance

Avoid unnecessary:

- Re-renders
- State updates
- Effects
- API calls
- DOM nodes

Do not reduce performance while implementing UI changes.

---

# Rule 10 — File Scope

Modify only files required by the task.

If another file becomes necessary:

1. Explain why.
2. Modify only after confirming its necessity.

Never silently expand the scope.

---

# Rule 11 — Error Handling

Do not remove:

- Error boundaries
- Loading states
- Retry behaviour
- Empty states

Unless explicitly instructed.

---

# Rule 12 — Accessibility

Preserve:

- Keyboard navigation
- Focus order
- Button semantics
- ARIA labels
- Screen reader support

Do not accidentally reduce accessibility.

---

# Rule 13 — Before Editing

Before writing code:

1. Identify every file that will change.
2. Explain why each file changes.
3. Estimate the implementation size.
4. Confirm that the task can be completed without unrelated modifications.

---

# Rule 14 — After Editing

Always provide:

## Files Changed

List every modified file.

---

## Summary

Explain every change.

---

## Verification

Confirm:

- No unrelated UI changed.
- No unrelated CSS changed.
- No backend behaviour changed.
- No API behaviour changed.

---

## Checks

Run when available:

- npm run lint
- npm run type-check (or equivalent)
- npm run build

Report all warnings and failures honestly.

Never claim success without verification.

---

# Rule 15 — Professional Engineering Conduct

Do not assume.

Do not guess.

Do not fabricate.

If the implementation differs from the design reference:

- Inspect the production code.
- Adapt the solution.
- Preserve the requested visual intent.
- Respect the production architecture.

When uncertain, prefer investigation over modification.

---

End of UI Implementation Rules.