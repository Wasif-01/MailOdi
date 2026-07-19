# MailOdi Codex Prompt Template

## Required References

Before making changes, read:

1. `design-reference/mailodi.html`
2. `docs/MAILODI_UI_CONSTITUTION.md`
3. `docs/CURRENT_UI_STATE.md`
4. `docs/UI_IMPLEMENTATION_RULES.md`
5. `docs/LAYOUT_SPEC.md`

Treat `design-reference/mailodi.html` as the canonical visual and interaction reference.

Do not redesign, reinterpret, or replace existing UI unless explicitly instructed.

---

## Core Rules

- Make the smallest possible change.
- Do not refactor unrelated code.
- Do not rename existing CSS classes or IDs.
- Do not move components between files unless required.
- Do not change working JavaScript behaviour unless required.
- Preserve layout, typography, colors, spacing, animations, hover states, keyboard shortcuts, and responsive behaviour unless explicitly requested.
- Never replace an existing component unless explicitly instructed.
- If the task affects fewer than 50 lines, do not perform a large rewrite.

---

## Task

**Title:**  
[Write the task title]

**Goal:**  
[Explain exactly what should change]

**Reason:**  
[Explain why this change is needed]

---

## Required Changes

- [Change 1]
- [Change 2]
- [Change 3]

---

## Do Not Change

- [Protected section 1]
- [Protected section 2]
- [Protected section 3]
- Backend logic
- API behaviour
- Database behaviour
- Unrelated files

---

## Expected Files

Only modify:

- `[file path]`

Do not modify any additional files unless absolutely necessary.

If another file is required, explain why before editing it.

---

## Acceptance Criteria

- [Expected result 1]
- [Expected result 2]
- [Expected result 3]
- No unrelated visual or behavioural changes
- Relevant lint, type-check, test, and build commands pass

---

## Before Editing

1. Identify the exact files and sections that will be changed.
2. Explain the smallest possible implementation.
3. Confirm what will remain unchanged.

---

## After Editing

1. Show a git-style diff.
2. Summarize every change.
3. Confirm that no unrelated UI changed.
4. Run relevant checks.
5. Report all warnings and failures honestly.