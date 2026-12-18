# Design: OpenSide

The locked system. Every Hallmark run reads this first, and every screen shares it. Change it on purpose; the file is the rule.

## System
- Genre: atmospheric
- Shape: app screen (side panel, options page, in-page toolbar and panels)
- Theme: Bloom (by request), restyle depth: the layout is kept
- Axes: light/grotesk-sans/warm · posture: committed

## Tokens
`src/assets/theme.css` is the source of truth. It uses the project's token names, so Tailwind makes each one a utility (`bg-paper`, `text-mute`, `rubber`).
```css
@theme {
  --color-paper: oklch(97% 0.01 72);        /* the ground of a page */
  --color-surface: oklch(98.7% 0.007 78);   /* a raised sheet: cards, inputs, the in-page panels */
  --color-panel: oklch(94.6% 0.013 70);     /* the second neutral: the rail, pills, wells */
  --color-panel-hover: oklch(91.5% 0.016 66);
  --color-line: oklch(21% 0.024 40 / 0.1);  /* a shade ring, never a hard hairline */
  --color-ink: oklch(21% 0.024 40);  --color-mute: oklch(49% 0.02 56);
  --color-accent: oklch(53% 0.145 36);  --color-accent-ink: oklch(98.5% 0.008 72);  --color-focus: oklch(53% 0.145 36);
  --color-rubber: oklch(55% 0.15 34);  --color-rubber-hi: oklch(66% 0.125 42);  --color-rubber-lo: oklch(43% 0.125 31);
  --font-sans: Ranade, ui-sans-serif, system-ui, sans-serif;
  --radius-lg: 10px;  --radius-xl: 12px;  --radius-2xl: 18px;
  --shadow-sm: var(--raise-1);  --shadow-md: var(--raise-2);
}
```
Dark is Bloom by lamplight: an umber ground, warm ink and a lighter terracotta, set on `:root[data-theme="dark"]` and `:host([data-theme="dark"])`.

## Type
- One family: Ranade 400 for text, 500 for labels and controls, 700 for heads. The files are bundled in `src/assets/fonts`, so no page loads a remote font.
- Heads are one weight and one colour, tracked -0.024em, sentence case.
- Labels are 12px, weight 500, `text-mute`, sentence case. Never tracked capitals.
- The in-page tools run in a shadow root, which cannot load Ranade, so they use the system sans.

## Surfaces
- Pages sit on `bg-paper`. Cards are `bg-surface` sheets raised by `shadow-sm`, with a 5% shade ring.
- The accent marks the primary action, the current selection and state. Never a terracotta card or field.

## Controls
- Primary: the `rubber` utility. A domed terracotta cap lit from the top, which sinks 1px on press. Flat and grey when disabled.
- Secondary: a `bg-panel` pill, or a sheet with `shadow-sm`.
- Focus: a 2px `--color-focus` outline, 2px offset, on every control.

## Motion
- Character: calm. State changes only, 150 to 250ms, transform and opacity. No bounce. Under reduced motion, everything ends at once.

## Exports
`src/assets/theme.css` in this project. It is a Tailwind v4 `@theme` block.
