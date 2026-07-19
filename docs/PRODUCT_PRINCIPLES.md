# MailOdi Product Principles

> Version: 1.0  
> Status: Active  
> Applies to: Product, design, frontend, AI, and workflow decisions

---

# Purpose

This document defines the product principles that guide MailOdi.

These principles explain why MailOdi behaves the way it does and help prevent future features, design changes, and AI systems from weakening the product’s core experience.

When a proposed change conflicts with these principles, the principles take priority unless the product owner explicitly approves an exception.

---

# Product Vision

MailOdi is an AI-first email workspace that helps people understand what matters, remember commitments, respond clearly, and prevent important conversations from being forgotten.

MailOdi should not feel like a collection of AI widgets.

It should feel like a focused email workspace where intelligence appears exactly when it is useful.

---

# Principle 1 — Email Comes Before AI

The email is the primary object in MailOdi.

AI must support the email experience rather than compete with it.

The reader, message content, sender context, and user actions should remain central.

Do not allow AI panels, scores, cards, or summaries to overpower the actual email.

---

# Principle 2 — AI Must Be Contextual

AI should appear where the user needs help.

Examples include:

- Inside the email reader
- Near a reply action
- Beside an extracted commitment
- Within follow-up suggestions
- During prioritization
- During drafting

Avoid placing AI features in disconnected areas merely to make the product appear more intelligent.

---

# Principle 3 — Reduce Cognitive Load

Every feature should help the user decide one of the following:

- What requires attention?
- What can wait?
- What did I promise?
- Who is waiting for me?
- What should I reply?
- What should I do next?

Do not add information that creates more decisions without providing clear value.

---

# Principle 4 — Preserve User Control

AI assists the user.

AI does not silently take control.

Users should be able to:

- Review generated drafts
- Edit generated drafts
- Ignore recommendations
- Mark items reviewed
- Resolve or restore commitments
- Open messages in Gmail
- Understand why something was prioritized

Do not send AI-generated replies automatically unless the user explicitly authorizes that behaviour through a future approved feature.

---

# Principle 5 — Trust Before Automation

MailOdi handles private and important email data.

Users must trust the product before they rely on advanced automation.

Prefer:

- Clear actions
- Reviewable drafts
- Transparent behaviour
- Safe defaults
- Reversible decisions
- Explicit consent

Avoid surprising actions.

---

# Principle 6 — Gmail Familiarity Reduces Friction

MailOdi should feel familiar to people who already use Gmail.

Use recognizable email patterns where they improve usability:

- Familiar inbox structure
- Clear sender and subject hierarchy
- Search-first navigation
- Predictable reading behaviour
- Familiar compose and reply actions

MailOdi should improve email workflows without forcing users to relearn email.

---

# Principle 7 — Speed Matters More Than Decoration

The product should feel immediate.

Prioritize:

- Fast loading
- Fast inbox navigation
- Fast reader opening
- Responsive interactions
- Useful loading states
- Reliable background synchronization

Do not add heavy visual effects that reduce speed or clarity.

Animations should communicate state, not exist only for decoration.

---

# Principle 8 — Simplicity Beats Feature Count

A smaller number of useful features is better than many weak features.

Do not add features merely because competitors have them.

Each feature should solve a clear user problem and fit naturally into the MailOdi workflow.

---

# Principle 9 — Commitments Are a Core Differentiator

MailOdi should help users remember:

- What they promised
- What others promised
- What is due
- What is overdue
- What is waiting on someone else
- What needs follow-up

Commitment intelligence should remain one of MailOdi’s central product capabilities.

It should not become a generic task manager disconnected from email.

---

# Principle 10 — Priority Must Be Useful, Not Mysterious

Priority systems should help users understand what deserves attention.

Priority may consider:

- Urgency
- Sender importance
- Commitments
- Deadlines
- User preferences
- Relationship context
- Follow-up risk
- Message category

Avoid presenting unexplained scores as absolute truth.

Where practical, provide understandable reasons for priority decisions.

---

# Principle 11 — Reply Assistance Must Remain Safe

Reply generation should be user-editable and context-aware.

Do not generate or encourage replies for messages such as:

- OTP emails
- Security alerts
- Scam messages
- Suspicious requests
- Automated no-reply messages
- Newsletters where a reply is not appropriate

The user must review a reply before it is sent.

---

# Principle 12 — The Workspace Should Support Action

MailOdi should help users move from reading to action.

A useful email experience should make it easy to:

- Reply
- Draft
- Review
- Resolve
- Follow up
- Track a commitment
- Open in Gmail
- Find related context

Avoid passive dashboards that only display information without helping the user act.

---

# Principle 13 — Do Not Hide Important State

Important states should be visible and understandable.

Examples include:

- Reviewed
- Resolved
- Waiting
- Overdue
- Draft ready
- Reply blocked
- Syncing
- Sync failed
- Gmail disconnected

Users should understand what happened and what they can do next.

---

# Principle 14 — Reliability Is a Product Feature

Background jobs, Gmail synchronization, AI processing, and notifications must be reliable.

A feature is not complete only because its UI exists.

Production readiness includes:

- Error handling
- Retry behaviour
- Monitoring
- Rate limits
- Security
- Clear fallback states
- Honest failure messages

---

# Principle 15 — Mobile Must Remain Usable

Desktop may provide the richest workspace, but mobile must remain functional.

Important actions must remain accessible on smaller screens.

Do not preserve desktop complexity at the cost of mobile usability.

---

# Principle 16 — Protect the Existing Experience

Do not redesign working areas while implementing unrelated features.

Product improvements should be deliberate, scoped, and reviewable.

Small product requests should result in small changes.

---

# Decision Test

Before adding or changing a feature, ask:

1. Does this help the user process email?
2. Does this reduce cognitive load?
3. Does this keep the email central?
4. Does this preserve user control?
5. Is the behaviour understandable?
6. Is the feature safe and reversible?
7. Does it improve action, not only presentation?
8. Can it be implemented without harming speed?
9. Does it fit MailOdi’s core differentiation?
10. Is this the smallest useful version?

If several answers are no, reconsider the change.

---

# Product Owner Authority

These principles guide implementation but do not replace product-owner decisions.

When instructions from the product owner explicitly conflict with this document:

1. Identify the conflict.
2. Explain it clearly.
3. Follow the explicit approved instruction.
4. Do not silently reinterpret the request.

---

End of Product Principles.