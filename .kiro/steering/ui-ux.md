---
inclusion: always
---

# UI/UX

Personality: intelligent, aspirational, trustworthy, inclusive, professional, accessible.

- Tokens come from `tailwind.config.ts` (brand indigo, accent, success/warning/danger, surface neutrals). Do not hardcode hex values in components.
- Reuse `components/ui` primitives. Add a primitive before duplicating markup.
- Accessibility: WCAG AA contrast, visible focus rings, labelled form controls, keyboard operable menus, no information by colour alone (pair status colours with text or icons).
- Responsive from 360px up. Test mobile, tablet, desktop.
- Onboarding is progressive: one short step at a time, every optional step skippable, only collect data the product uses.
- Always show verification status. Never style unverified records like verified ones.
- Match results always show three groups: Why you match, What needs confirmation, Why you may not qualify.
- Avoid decorative animation, heavy gradients and filler sections. Every element must do something.
- Dates are shown in the viewer's time zone with the zone label. Numbers and currencies use `Intl` with the user's locale.
- All user-facing strings go through a message catalogue so locales can be added.
