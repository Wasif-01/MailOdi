# MailOdi Code Review Checklist

> Version: 1.0  
> Status: Active  
> Applies to: Codex-generated and manually implemented changes

---

# Purpose

This checklist is used to review changes before they are committed or pushed.

Its purpose is to confirm that each implementation:

- Matches the requested task
- Stays within scope
- Preserves working behaviour
- Avoids unnecessary refactoring
- Passes the required checks
- Reports failures honestly

This checklist should be used together with:

- `docs/PRODUCT_PRINCIPLES.md`
- `docs/CODEX_UI_CONTRACT.md`
- `docs/MAILODI_UI_CONSTITUTION.md`
- `docs/CURRENT_UI_STATE.md`
- `docs/UI_IMPLEMENTATION_RULES.md`
- `docs/LAYOUT_SPEC.md`

---

# 1. Task Understanding

Confirm that:

- The requested task is clearly understood.
- The implementation solves the actual user request.
- No extra feature was added without approval.
- No requirement was silently ignored.
- Ambiguous parts were inspected before editing.
- The current production implementation was treated as the technical source of truth.

Review question:

> Does the final change do exactly what was requested, without expanding the task?

---

# 2. Scope Discipline

Confirm that:

- Only necessary files were modified.
- No unrelated components were changed.
- No unrelated styling was reformatted.
- No unrelated variables were renamed.
- No unrelated imports were reordered.
- No broad cleanup was performed.
- No architecture was changed unnecessarily.
- No documentation was changed unless the task required it.
- No design-reference file was modified unless explicitly requested.

Review question:

> Is every modified line necessary for this task?

---

# 3. Smallest Safe Change

Confirm that:

- The implementation uses the smallest safe modification.
- Existing components were reused.
- Existing styles were reused.
- Existing state and data flow were preserved.
- Existing APIs were preserved.
- Existing responsive behaviour was preserved.
- No new abstraction was introduced without need.
- No component was rewritten when a small edit was sufficient.

Review question:

> Could the same task have been completed safely with fewer changes?

If yes, simplify before committing.

---

# 4. File Review

For every modified file, verify:

- Why the file needed to change.
- Which exact section changed.
- Whether the change is directly related to the task.
- Whether unrelated content was touched.
- Whether the file contains accidental formatting changes.
- Whether trailing whitespace or empty-line changes are intentional.
- Whether generated files were modified unnecessarily.

Record:

```text
File:
Reason:
Sections changed:
Unrelated changes found: Yes / No
5. UI and Layout Review

For UI changes, confirm that:

The requested visual change is present.
No unrelated visual element changed.
Top navigation remains stable.
Sidebar width and behaviour remain stable.
Main content alignment remains stable.
Right-side panels remain stable.
Existing spacing remains consistent.
No unnecessary blank space remains.
No accidental overlap appears.
No horizontal overflow appears.
Scrolling still works.
Sticky and fixed elements still work.
Mobile layout still works.
Tablet layout still works where applicable.
Desktop layout still works.
Mobile-only actions remain available.
Keyboard-accessible controls remain accessible.
Hover and focus states still work.
Loading and empty states still work.

Review question:

Did the requested UI change occur without creating another UI problem?

6. Responsive Behaviour

Confirm that the change was checked at relevant breakpoints.

At minimum, inspect:

Mobile
Tablet or narrow desktop
Standard desktop
Wide desktop, where relevant

Confirm that:

Content does not disappear accidentally.
Controls do not overlap.
Text does not overflow.
Buttons remain reachable.
Panels do not collapse unexpectedly.
Mobile-specific actions remain available.
Desktop-only actions do not incorrectly appear on mobile.
Existing breakpoint logic was not changed unnecessarily.
7. Functional Behaviour

Confirm that:

Existing user flows still work.
Buttons still perform the correct action.
Links still navigate correctly.
Forms still submit correctly.
Loading states still appear.
Error states still appear.
Empty states still appear.
Authentication behaviour is unchanged unless required.
Gmail connection behaviour is unchanged unless required.
Gmail synchronization behaviour is unchanged unless required.
API behaviour is unchanged unless required.
Database behaviour is unchanged unless required.
Background jobs are unchanged unless required.

Review question:

Did the implementation accidentally affect behaviour outside the requested feature?

8. State and Logic Review

Confirm that:

Removed UI does not leave unused variables.
Removed UI does not leave unused imports.
Removed logic was used only by the removed feature.
Shared logic was not removed accidentally.
State updates still behave correctly.
Derived values remain correct.
Conditional rendering remains correct.
Memoization and effects remain correct.
No new infinite render loop was introduced.
No stale state issue was introduced.
No race condition was introduced.
No hidden side effect was added.
9. TypeScript Review

Confirm that:

New types are accurate.
Existing types were reused where appropriate.
No unnecessary any was introduced.
No type assertion was added only to silence an error.
Optional values are handled safely.
Null and undefined states are handled safely.
API response types still match usage.
Component props remain accurate.
Removed variables and imports are fully cleaned up.

Any existing type-check failure must be clearly separated from failures caused by the current task.

10. CSS Review

Confirm that:

Only necessary CSS was changed.
Existing design tokens were used.
No arbitrary values were introduced without need.
No shared class was removed accidentally.
No global selector was changed unnecessarily.
No responsive rule was broken.
No overflow rule was changed unnecessarily.
No z-index was changed unnecessarily.
No animation was removed accidentally.
No focus style was removed.
No duplicated rule was introduced.
No dead CSS remains because of the change.

For deleted UI, verify that removed CSS was truly exclusive to that UI before deleting it.

11. Accessibility Review

Confirm that:

Semantic HTML remains correct.
Heading order remains reasonable.
Buttons are still buttons.
Links are still links.
Labels remain connected to inputs.
Keyboard navigation still works.
Focus indicators remain visible.
Interactive elements have accessible names.
Icons used as controls have accessible labels.
Color is not the only way information is communicated.
Screen-reader-only text was not removed accidentally.
Reduced-motion behaviour remains intact where implemented.
12. Security and Privacy Review

Confirm that:

No secret, token, API key, or credential was added.
No sensitive user data is logged.
No email content is exposed unnecessarily.
No authentication check was removed.
No authorization check was weakened.
No admin-only route was exposed.
No unsafe HTML rendering was introduced.
No untrusted input is passed directly into risky operations.
No new external dependency was added without review.
No Gmail permission scope was expanded unnecessarily.
No user data retention behaviour changed without approval.
13. Performance Review

Confirm that:

No unnecessary API call was introduced.
No repeated Gmail synchronization was introduced.
No unnecessary database query was introduced.
No large dependency was added.
No unnecessary re-render was introduced.
No expensive calculation runs on every render unnecessarily.
No polling interval was shortened without approval.
No image or asset became unnecessarily large.
No blocking operation was added to the main UI path.
No layout shift was introduced.

Review question:

Does this change preserve or improve current performance?

14. Testing and Verification

Run the checks relevant to the task.

Preferred checks:

git diff --check
npm run lint
npm test
npm run type-check
npm run build

Use the actual scripts available in the repository.

Confirm:

git diff --check passes.
Lint passes.
Relevant tests pass.
Type-check passes, or existing failures are documented.
Production build passes.
Relevant manual UI checks are completed.
Browser console shows no new errors.
Network requests show no unexpected failures.

Do not claim a check passed unless it was actually run.

15. Failure Classification

Every warning or failure must be classified as one of:

Caused by this task
Pre-existing
Environment-related
Tooling-related
Unknown

For every failure, record:

Check:
Result:
Classification:
Evidence:
Action required:

Do not hide failures.

Do not describe a failure as pre-existing without evidence.

16. Git Diff Review

Before committing, inspect:

git status
git diff --stat
git diff

Confirm that:

Only expected files appear.
No accidental file was created.
No required file was omitted.
No large unexplained diff exists.
No generated or environment file was added.
No .env file was added.
No secret was added.
No lockfile changed unless dependency changes were intentional.
No design-reference file changed unexpectedly.
No documentation changed unexpectedly.

Review question:

Can every line in the diff be explained?

17. Commit Readiness

A change is ready to commit only when:

The task is complete.
Acceptance criteria are satisfied.
Scope is controlled.
The diff is understood.
Relevant checks have passed.
Failures are documented.
Manual verification is complete.
No secret or sensitive data is present.
No unrelated change remains.
The user has approved the result where visual approval is needed.
18. Required Review Summary

Before committing, prepare this summary:

Task:
Files modified:
Reason for each file:
UI changes:
Logic changes:
CSS changes:
API changes:
Database changes:
Responsive verification:
Accessibility verification:
Security review:
Lint:
Tests:
Type-check:
Build:
Warnings:
Known pre-existing issues:
Unrelated changes found:
Ready to commit: Yes / No
19. Stop Conditions

Do not commit when:

The implementation exceeds the requested scope.
An unrelated file changed without explanation.
A required check failed because of the current change.
Responsive behaviour is broken.
Mobile access is lost.
Authentication or Gmail behaviour changed unexpectedly.
A secret or credential appears in the diff.
The production build fails because of the current change.
The implementation does not match the acceptance criteria.
The diff contains changes that cannot be explained.

Fix the issue or request review before continuing.

20. Final Reviewer Decision

Use one of the following decisions:

Approved

The change matches the task, stays within scope, passes required checks, and is ready to commit.

Approved With Known Pre-existing Issue

The change is correct and ready to commit, but a clearly verified pre-existing issue remains.

Changes Required

The implementation is close, but specific corrections are required before committing.

Rejected

The change exceeds scope, introduces risk, breaks behaviour, or does not solve the requested task.

Documentation Maintenance

Update this checklist when:

The repository testing workflow changes
New required checks are added
The application architecture changes significantly
Security requirements change
Deployment requirements change
The Codex workflow changes

Do not weaken this checklist merely to allow a failing change to pass review.