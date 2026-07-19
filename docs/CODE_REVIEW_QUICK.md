# MailOdi Quick Code Review

> Version: 1.0
> Status: Active
> Use for: Small UI fixes, bug fixes, and isolated feature updates

---

# Purpose

Use this checklist for everyday development.

For large features, architecture changes, or production releases, use:

`docs/CODE_REVIEW_CHECKLIST.md`

instead.

---

# 1. Task

Confirm:

- The requested task is completed.
- No extra features were added.
- The solution matches the request.

---

# 2. Scope

Confirm:

- Only necessary files were modified.
- No unrelated code changed.
- No unnecessary refactoring.
- No unrelated formatting changes.

---

# 3. UI

If UI changed, confirm:

- Requested UI change is visible.
- No unrelated UI changed.
- No unnecessary blank space.
- Responsive layout still works.
- Mobile behaviour still works.

---

# 4. Logic

Confirm:

- No unrelated logic changed.
- No unused variables remain.
- No unnecessary state changes.
- Existing behaviour is preserved.

---

# 5. CSS

Confirm:

- Only required CSS changed.
- No shared styles broken.
- No duplicated styles added.

---

# 6. Validation

Run the relevant checks:

- git diff --check
- Lint
- Tests (if applicable)
- Type-check (if applicable)
- Production build

Do not claim a check passed unless it was actually run.

---

# 7. Report

Always report:

- Files modified
- Why each file changed
- UI changes
- Logic changes
- CSS changes
- Warnings
- Pre-existing issues
- Ready to commit: Yes / No

---

# 8. Stop Conditions

Do not approve if:

- Scope expanded.
- Unrelated files changed.
- Build failed because of this task.
- Acceptance criteria not met.
- Responsive behaviour broke.

---

# Final Decision

Choose one:

- ✅ Approved
- ✅ Approved With Known Pre-existing Issue
- ⚠️ Changes Required
- ❌ Rejected

---

End of Quick Code Review.