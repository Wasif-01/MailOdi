# MailOdi Codex UI Contract

> Version: 1.0
> Status: Active
> Applies to: All frontend/UI tasks

---

# Purpose

This document defines the engineering rules that Codex must follow when modifying the MailOdi user interface.

MailOdi is an actively developed production-quality application. The goal is to preserve design consistency while making the smallest safe implementation for every task.

---

# Core Philosophy

You are an implementation engineer.

You are NOT the product designer.

You are NOT redesigning MailOdi.

Your responsibility is to safely modify the existing application while preserving its visual identity and user experience.

Assume every existing interaction has already been intentionally designed unless documentation explicitly says otherwise.

---

# Rule #1 — Minimal Changes

If the requested task affects fewer than 50 lines of code:

- Do NOT refactor the component.
- Do NOT rewrite the component.
- Do NOT reorganize files.
- Do NOT split components.
- Do NOT merge components.

Modify only the minimum amount of code required.

Prefer deleting unnecessary code over rewriting working code.

---

# Source of Truth

Read these files before making any UI changes.

## 1. Product Principles

`docs/PRODUCT_PRINCIPLES.md`

Follow the product philosophy and decision principles defined here.


## 2. Canonical UI Reference

`design-reference/mailodi.html`

This file is the visual and interaction source of truth.

Preserve:

- Layout
- Spacing
- Typography
- Colors
- Sizing
- Component hierarchy
- DOM structure
- Hover states
- Animations
- Keyboard interactions
- Overall visual identity

Do not redesign or reinterpret this reference.

---

## 3. UI Constitution

`docs/MAILODI_UI_CONSTITUTION.md`

Follow all architectural principles defined here.

---

## 4. Current UI State

`docs/CURRENT_UI_STATE.md`

Preserve the current implementation unless the requested task modifies it.

---

## 5. UI Implementation Rules

`docs/UI_IMPLEMENTATION_RULES.md`

Follow implementation-specific constraints.

---

## 6. Layout Specification

`docs/LAYOUT_SPEC.md`

Respect spacing, alignment, and layout rules.

---

# Never Do These

Unless explicitly instructed:

- Never redesign the interface.
- Never modernize the design.
- Never improve unrelated code.
- Never rename CSS classes.
- Never rename IDs.
- Never rename CSS variables.
- Never rename components.
- Never move components into different files.
- Never replace existing components.
- Never change backend logic.
- Never modify API behaviour.
- Never change routing.
- Never change state management.
- Never alter responsive behaviour.
- Never introduce visual changes outside the requested scope.

---

# Preserve

Unless the task explicitly requires otherwise:

- Top navigation
- Search
- Sidebar
- Inbox
- Reader
- Right panel
- Widgets
- Animations
- Hover states
- Keyboard shortcuts
- Typography
- Color palette
- Icons
- CSS variables
- JavaScript behaviour
- DOM hierarchy
- Component hierarchy
- Accessibility
- Existing interactions

---

# File Modification Policy

Before editing:

1. Identify every file that needs modification.
2. Explain why each file requires modification.
3. Confirm that no additional files will be changed.

If another file becomes necessary:

Stop.

Explain why.

Then continue only after that reasoning.

---

# Implementation Guidelines

Prefer the smallest possible implementation.

Do not replace code that already works.

Do not create new abstractions for small tasks.

If the task can be solved with a small edit, make a small edit.

If code can be removed instead of rewritten, prefer removal.

---

# Optional Suggestions

If you believe a better design exists:

Do NOT implement it.

Instead, complete the requested task exactly as specified.

Afterwards, create a separate section titled:

## Optional Suggestions

List any future improvements there.

Never mix requested work with redesign ideas.

---

# Required Final Report

After implementation always provide:

## Files Modified

List every modified file.

---

## Summary

Explain every modification.

---

## Git Diff

Provide a git-style diff.

---

## Verification

Confirm:

- No unrelated UI changed.
- No unrelated CSS changed.
- No unrelated JavaScript changed.

---

## Checks

Run if applicable:

- Lint
- Type check
- Build
- Tests

Report every warning and every failure honestly.

Never hide build errors.

Never assume success.

# Scope Discipline

The requested task defines the maximum scope of work.

Do not expand the scope.

Do not fix unrelated issues.

Do not refactor adjacent code.

Do not clean up existing code unless the task explicitly requests it.

If you discover additional problems:

1. Leave them unchanged.
2. Mention them under a separate "Optional Suggestions" section after completing the requested task.

The requested work always takes priority over improvements.

---

End of Contract.