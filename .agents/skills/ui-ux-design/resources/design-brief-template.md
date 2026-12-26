# Design Brief Template

Copy the relevant fields into `CONTEXT.md` §4 (project-wide) or into a feature spec/ticket §3 (screen-level overrides). Never leave placeholders blank before building a new screen.

```markdown
## Design Brief

- **Product Archetype**: `<Operational SaaS | Admin/Internal | Fintech | Editorial/Content | Marketing/Landing | Consumer Mobile | Field Tool>`
- **Primary User & JTBD**: `<Who uses this screen and what job are they trying to finish?>`
- **Primary Action (1 Focus)**: `<The single most important CTA on the screen>`
- **Platform & Stack**: `<Web (React/Next/Vue/Svelte/Astro/Tailwind/shadcn) | Flutter (Material 3 / Cupertino)>`
- **Visual Direction & Tone**: `<e.g., Calm Swiss-inspired ledger, crisp neutral hairline surfaces, single deep-slate teal accent — zero purple gradient/glassmorphism>`
- **Layout & Density**: `<e.g., Master-detail split / Compact operational table / Focused wizard / Asymmetric editorial>` + `<Compact | Comfortable | Airy>`
- **Typography Pairing**: `<Display / UI font + Body + Mono for IDs/numbers; note tabular-nums>`
- **Color & Surface Tokens**: `<Semantic token source (CSS vars / @theme / ThemeExtension / ColorScheme), light/dark support, accent role>`
- **Motion Style**: `<e.g., Crisp 150ms ease-out state feedback, zero bounce, honors prefers-reduced-motion>`
- **Product Language & Tone**: `<e.g., Natural Bahasa Indonesia (semi-formal, concise, action-verb buttons) | Plain English — zero AI clichés>`
- **Key States & A11y**: `<Loading skeleton | Empty + CTA | Inline blur validation | Server retry | In-flight lock | WCAG 2.2 AA targets & focus>`
- **Explicit Anti-Slop Constraints**: `<e.g., No card-in-card nesting, no decorative emojis, no 3-column icon-blurb filler, authentic ID/EN sample data>`
```
