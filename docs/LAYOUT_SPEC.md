# MailOdi Layout Specification

> Version: 1.0  
> Status: Active  
> Applies to: Dashboard and email workspace layout

---

# Purpose

This document defines the layout rules for MailOdi.

It describes spacing, alignment, panel behaviour, responsive adaptation, and scrolling expectations.

It does not require the production application to use the same DOM structure or CSS class names as the design reference.

---

# Layout Philosophy

MailOdi should use the available screen space efficiently.

The interface should feel structured, calm, and focused.

Whitespace should improve readability, but unnecessary empty space should be avoided.

The email workflow must remain more important than decorative dashboard elements.

---

# Canonical Visual Reference

Use:

`design-reference/mailodi.html`

as the visual reference for intended layout, proportions, density, and interaction behaviour.

The reference may differ from the production React implementation.

Do not copy its DOM structure directly unless explicitly requested.

---

# Primary Desktop Structure

The intended desktop workspace follows this general structure:

```text
Top Navigation
────────────────────────────────────────
Sidebar | Inbox / Main Content | Context
```

Where implemented, the primary areas are:

- Top navigation
- Left navigation sidebar
- Inbox or main message list
- Email reader or main content area
- Contextual right-side panel

The exact production structure may differ.

Do not create missing regions during a small unrelated task.

---

# Top Navigation

The top navigation should:

- Remain visually stable
- Preserve its height unless explicitly changed
- Keep search prominent
- Keep primary Gmail or account actions accessible
- Avoid unnecessary vertical padding
- Remain above the main workspace

Removing content below the navigation must not alter the navigation itself.

---

# Sidebar

The sidebar should:

- Maintain its existing width
- Preserve navigation hierarchy
- Preserve icons and labels
- Preserve active states
- Avoid unexpected horizontal resizing
- Remain usable on smaller screens according to current responsive behaviour

Do not change sidebar width during unrelated tasks.

---

# Main Content Area

The main content area should use the available remaining width.

It should not:

- Create large unused gaps
- Collapse unnecessarily
- Shift horizontally during small changes
- Change alignment without explicit instruction

When a top section is removed, content below it should naturally move upward.

Do not compensate by adding replacement padding or blank containers.

---

# Email Reader

Where a reader exists, it should:

- Receive enough width for comfortable reading
- Preserve its current horizontal alignment
- Preserve its internal spacing
- Avoid unnecessary compression
- Remain visually connected to the selected message
- Maintain readable line length

Removing content above the reader should reduce vertical offset only.

Do not alter reader width, internal structure, or action placement unless explicitly requested.

---

# Right Panel

Where a right panel exists, preserve:

- Its width
- Its position
- Its widgets
- Its internal scrolling
- Its responsive behaviour
- Its relationship to the main content

Do not remove or collapse the right panel during unrelated tasks.

---

# Dashboard Header Area

The production dashboard may contain a broad header area with:

- Greeting
- Subtitle
- Plan information
- User controls
- Gmail actions
- Mobile-specific actions

These elements may share the same container.

Removing one element does not authorize removal or restructuring of the others.

When removing greeting content:

- Remove only the targeted greeting content
- Preserve unrelated controls
- Remove only spacing directly associated with the greeting
- Allow following content to move upward naturally
- Do not rebuild the entire header

---

# Spacing Rules

Use the existing spacing system.

Do not introduce new arbitrary spacing values for small changes.

Preserve:

- Existing gaps
- Existing padding
- Existing margins
- Existing alignment rhythm
- Existing design tokens

When an element is removed:

- Remove its dedicated spacing if no longer needed
- Do not remove shared spacing used by neighbouring elements
- Do not create compensating empty space
- Do not globally reduce spacing

---

# Alignment Rules

Preserve existing:

- Left edges
- Right edges
- Panel boundaries
- Header alignment
- Reader alignment
- Button alignment
- Grid relationships

A vertical change must not accidentally become a horizontal redesign.

---

# Height and Screen Usage

MailOdi should use the viewport efficiently.

Avoid:

- Large unused areas above content
- Empty dashboard headers
- Unnecessary minimum heights
- Containers that reserve space for removed elements

When safe, content should expand into freed space naturally.

Do not force full-height behaviour unless it already exists or the task explicitly requests it.

---

# Scrolling Behaviour

Preserve existing scrolling behaviour.

Depending on the current implementation, MailOdi may use:

- Page-level scrolling
- Independent panel scrolling
- Fixed navigation
- Sticky headers
- Scrollable inbox regions
- Scrollable context panels

Do not change overflow, sticky positioning, scroll containers, or height calculations during unrelated tasks.

After layout changes, verify that:

- Content remains reachable
- No panel becomes trapped
- No accidental double scrollbar appears
- Mobile scrolling still works
- Sticky or fixed elements still behave correctly

---

# Responsive Behaviour

Preserve the current responsive implementation.

Desktop layout may adapt by:

- Collapsing the sidebar
- Hiding secondary details
- Stacking panels
- Replacing desktop actions with mobile actions
- Reordering content

Do not remove mobile-only actions merely because they appear duplicated on desktop.

Before removing a Gmail-related control, verify whether it is:

- Desktop-only
- Mobile-only
- Contextual
- The only available control at a breakpoint

Do not change breakpoints during small UI tasks.

---

# Empty Space Rules

Empty space is acceptable when it improves readability.

Empty space is not acceptable when it exists only because removed content still reserves layout space.

After deleting an element, inspect for:

- Empty wrappers
- Unused margins
- Unused padding
- Minimum-height rules
- Grid rows
- Flex gaps
- Spacer components

Remove only the spacing that is exclusively associated with the deleted element.

---

# CSS Modification Rules

For layout tasks:

- Prefer modifying existing local styles
- Remove only confirmed unused styles
- Do not rename classes
- Do not reorganize stylesheets
- Do not replace the styling system
- Do not alter global layout tokens
- Do not reformat unrelated CSS

If a class is shared by multiple elements, do not remove it merely because one usage was deleted.

---

# Layout Verification Checklist

After every layout change, confirm:

1. The requested content changed.
2. Top navigation did not move unexpectedly.
3. Sidebar width did not change.
4. Main content horizontal alignment is unchanged.
5. Reader width is unchanged where applicable.
6. Right panel width and position are unchanged.
7. No unnecessary vertical gap remains.
8. Scrolling still works.
9. No accidental horizontal overflow appears.
10. Responsive behaviour remains intact.
11. Mobile actions remain available.
12. No unrelated component shifted.

---

# Known Current Limitation

The design reference contains a dedicated reader-based workspace structure.

The current React application may not yet contain an equivalent reader pane.

Do not resolve this mismatch during a small layout task.

A full migration to the reference workspace requires a separate, explicitly approved implementation task.

---

# Documentation Maintenance

Update this file when:

- The primary dashboard layout changes
- A dedicated reader pane is implemented
- Panel widths are intentionally changed
- Scrolling architecture changes
- Responsive breakpoints change
- The right panel is intentionally removed or redesigned
- The HTML design reference is replaced

Do not update it for minor copy or isolated spacing changes.

---

End of Layout Specification.