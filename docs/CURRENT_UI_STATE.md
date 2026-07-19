# MailOdi Current UI State

> Version: 1.0  
> Status: Active  
> Last reviewed: July 2026  
> Applies to: Current production React/Next.js implementation

---

# Purpose

This document describes the current implemented state of the MailOdi user interface.

It is not a future design plan.

It is not a replacement for the canonical design reference.

Its purpose is to prevent developers and AI coding tools from assuming that every structure shown in `design-reference/mailodi.html` already exists in the production application.

---

# Current Technology

The current MailOdi application uses:

- Next.js
- React
- TypeScript
- Component-based frontend architecture
- Production dashboard implementation under the `app` directory
- Gmail-connected application state
- Existing backend APIs and database-backed functionality

Frontend changes must respect the current React architecture.

Do not directly copy HTML, CSS, or JavaScript from the design reference without adapting it to the production implementation.

---

# Production Dashboard

The current production dashboard exists in the React application.

At the time this document was created, the main dashboard implementation includes a broader dashboard header area containing:

- Greeting text
- Contextual subtitle
- Plan or account-related information
- User controls
- Gmail-related action controls
- Responsive or mobile-specific actions

The current greeting is part of this broader dashboard header.

It is not guaranteed to exist as an isolated component.

Before modifying it, inspect the current JSX and styles to identify the smallest safe change.

---

# Greeting State

The current dashboard includes greeting content similar to:

- `Good evening, Wasif.`
- A contextual MailOdi status subtitle

The subtitle may be computed dynamically rather than written directly in JSX.

Therefore:

- Search for both visible text and computed variables.
- Do not assume the subtitle is a static string.
- Do not remove unrelated account, plan, or user controls located in the same header.
- Do not remove a Gmail action unless it is confirmed to be the duplicate action named in the task.

---

# Email Reader State

The canonical HTML reference contains structures such as:

- `.reader-pane`
- `.reader-inner`
- `.greeting-row`

The current React application may not contain exact equivalents.

The production application does not necessarily use the same DOM structure, CSS classes, layout names, or component boundaries as the HTML reference.

Therefore:

- Do not assume `.reader-pane` exists in production.
- Do not invent a reader component to satisfy wording in a prompt.
- Do not rename current production components to match the reference.
- Do not restructure the dashboard merely to imitate the reference.
- Use the reference for visual intent, not as a direct implementation map.

When a task refers to “moving the reader upward,” interpret it as removing the vertical space occupied by the greeting so the existing content below naturally shifts upward.

Only make explicit reader-related changes when an actual reader structure is found in the current implementation.

---

# Design Reference Relationship

`design-reference/mailodi.html` is the canonical visual and interaction reference.

It represents the intended design direction and may contain:

- Layouts not yet implemented
- Prototype-only interactions
- Static sample data
- Different class names
- Different DOM structure
- Different responsive logic
- JavaScript written specifically for the prototype

The production React application remains the source of truth for:

- Actual component structure
- Current routes
- Current state management
- Current API behaviour
- Existing backend integration
- Current responsive implementation
- Current working interactions

Use the design reference to understand appearance and intent.

Use the React implementation to determine how changes must be made.

---

# Current Layout Principles

The current dashboard should preserve:

- Existing top navigation
- Existing search experience
- Existing sidebar
- Existing inbox or message-related sections
- Existing dashboard panels
- Existing right-side content where present
- Existing statistics
- Existing AI priority information
- Existing Gmail actions
- Existing responsive behaviour
- Existing mobile controls
- Existing scroll behaviour

Do not remove or restructure these areas unless the task explicitly requires it.

---

# Current Behaviour That Must Be Protected

Unless explicitly requested, preserve:

- Gmail connection behaviour
- Gmail synchronization behaviour
- API calls
- Dashboard data loading
- State management
- User controls
- Plan information
- Responsive actions
- Mobile Gmail controls
- Loading states
- Error handling
- Keyboard behaviour
- Existing navigation
- Existing backend integration

---

# Current Known Mismatch

There is a known mismatch between the design reference and the current production dashboard.

The design reference shows a more explicit three-area email workspace with a dedicated reader structure.

The current production dashboard may still use a broader dashboard-style composition without a directly equivalent reader pane.

This mismatch must not be resolved implicitly during small tasks.

Do not perform a full dashboard conversion unless the product owner explicitly approves a dedicated migration task.

---

# Rules for Small UI Tasks

For small tasks:

1. Inspect the production implementation first.
2. Find the actual JSX, styles, variables, and responsive behaviour involved.
3. Use the HTML reference only to understand visual intent.
4. Make the smallest safe production change.
5. Do not rebuild the page to match the prototype.
6. Do not create missing prototype structures unless explicitly requested.
7. Preserve all unrelated dashboard functionality.

---

# Verification Requirements

After a UI change, verify:

- The requested element changed.
- Unrelated header controls remain.
- Gmail actions still work.
- Mobile behaviour remains intact.
- The dashboard still renders.
- No unrelated layout shift occurred.
- No backend or API behaviour changed.
- The design reference file was not modified.

---

# Documentation Maintenance

Update this file when:

- The production dashboard architecture changes significantly.
- A dedicated reader pane is implemented.
- The HTML reference is replaced.
- Major navigation changes are introduced.
- The dashboard is converted into the full email workspace layout.
- Component boundaries change in ways that affect future UI tasks.

Do not update this document for trivial spacing or copy changes.

---

End of Current UI State.