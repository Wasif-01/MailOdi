# MailOdi UI Constitution

> Version: 1.0
> Status: Active
> Applies to: All UI, UX, frontend, and design decisions

---

# Purpose

This document defines the permanent UI philosophy of MailOdi.

It is not implementation documentation.

It is not a coding guide.

It defines the visual identity and interaction principles that should remain consistent as the product evolves.

Whenever implementation details conflict with these principles, the product owner should review the decision before changes are made.

---

# Mission

MailOdi should feel like a modern email workspace enhanced by AI.

Users should always feel they are managing email—not operating an AI dashboard.

The interface should remain calm, focused, and action-oriented.

---

# Principle 1 — Email is the Primary Object

The email itself is always the center of the workspace.

Every other component exists to help the user understand, prioritize, or act on email.

AI should never visually compete with the message itself.

---

# Principle 2 — AI Should Be Contextual

AI appears only where it provides immediate value.

Examples:

- Priority explanation
- Reply assistance
- Commitment extraction
- Follow-up suggestions
- Relationship insights

Avoid persistent AI panels that distract from the user's workflow.

---

# Principle 3 — Familiarity Reduces Learning

MailOdi should feel familiar to Gmail users.

Users should immediately recognize:

- Inbox
- Reader
- Search
- Navigation
- Reply flow
- Compose flow

Innovation should improve workflows, not force users to relearn email.

---

# Principle 4 — The Reader Is Sacred

The email reader is the most important area of the application.

It should always receive enough space for comfortable reading.

Do not unnecessarily reduce its width or readability.

When layout changes occur, protect the reader first.

---

# Principle 5 — Visual Hierarchy

Information should appear in this order:

1. Navigation
2. Search
3. Inbox
4. Email Reader
5. Contextual AI
6. Secondary widgets

The user's attention should naturally flow from email discovery to action.

---

# Principle 6 — Simplicity

Every UI element should have a purpose.

Remove unnecessary visual noise.

Avoid decorative elements that do not improve usability.

Whitespace should improve readability, not waste screen space.

---

# Principle 7 — Consistency

Maintain consistency in:

- Spacing
- Colors
- Typography
- Border radius
- Shadows
- Icons
- Buttons
- Cards
- Hover behaviour
- Animations

Users should never feel like different parts of the product were designed by different teams.

---

# Principle 8 — Motion Has Purpose

Animations should communicate state changes.

Examples:

- Loading
- Selection
- Expansion
- Success
- Failure

Avoid animations used only for decoration.

---

# Principle 9 — Speed Is a Feature

A responsive interface builds trust.

Prefer:

- Instant feedback
- Skeleton loading
- Optimistic interactions where appropriate
- Efficient rendering

Do not sacrifice speed for visual complexity.

---

# Principle 10 — Preserve Existing Behaviour

When implementing new features:

- Do not redesign unrelated areas.
- Do not change familiar interactions.
- Do not remove working functionality without approval.

Small requests should result in small changes.

---

# Principle 11 — Accessibility

The interface should remain usable through:

- Keyboard navigation
- Clear focus states
- Readable contrast
- Predictable interactions
- Logical tab order

Accessibility is part of usability, not an optional enhancement.

---

# Principle 12 — Responsive by Design

Desktop is the primary workspace.

Mobile should remain fully usable.

Layouts may adapt, but functionality should not disappear without good reason.

---

# Principle 13 — Trust Through Transparency

The interface should clearly communicate:

- Loading states
- Sync status
- Errors
- Success
- AI decisions
- User actions

Avoid hidden behaviour.

Users should understand what the application is doing.

---

# Principle 14 — Incremental Evolution

MailOdi should evolve gradually.

Avoid large visual redesigns unless intentionally planned.

Protect user familiarity.

Improve the product through small, deliberate iterations.

---

# UI Decision Checklist

Before implementing a UI change, ask:

1. Does this keep email central?
2. Does this reduce cognitive load?
3. Does it improve usability?
4. Does it preserve familiarity?
5. Does it avoid unnecessary redesign?
6. Does it maintain consistency?
7. Is it the smallest useful change?
8. Does it support MailOdi's long-term vision?

If several answers are "No", reconsider the change.

---

End of Constitution.