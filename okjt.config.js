/**
 * TFE's theme for the OKJT kit (@okjt/ui, @okjt/site, @okjt/dashboard).
 * Generates resources/css/okjt-theme.css: `npm run theme` (CI: `npm run
 * theme:check`).
 *
 * `theme.colors` are the public pages on the site kit (Layouts/SiteFrame):
 * dark, TFE's near-black and white. `theme.dashboard` applies while the
 * dashboard shell is mounted (`admin-theme` on <html>): the #08080a page,
 * #131316 cards, white text at falling strengths, TFE red.
 *
 * Two of the kit's names are also shadcn's (`accent`, `muted`, from
 * tailwind.config.js), and a Tailwind theme has one variable per name, so
 * those two keep shadcn's own values here and get TFE's in site-kit.css,
 * only on pages the site kit draws.
 */
export default {
  theme: {
    colors: {
      ink: '#ffffff',
      inkDeep: '#000000',
      body: '#f2f2f3',
      soft: '#b9b9be',
      muted: 'hsl(var(--muted))',
      faint: '#94949a',
      accent: 'hsl(var(--accent))',
      accentStrong: '#ff4b52',
      accentDark: '#ff4b52',
      accentSoft: '#ffb3b6',
      // The chosen tab and the main button are white with dark words, as
      // TFE's own filled button is; red on them is the darker one.
      accentOnFill: '#c8161d',
      fill: '#ffffff',
      fillHover: '#e4e4e7',
      onInk: '#0b0b0d',
      line: '#26262a',
      lineStrong: '#3a3a40',
      tint: '#0b0b0d',
      paper: '#08080a',
      paperWarm: '#0f0f12',
      surface: '#151518',
      panel: '#131316',
      contrast: '#ffffff',
      positive: '#34d399',
      positiveDark: '#6ee7b7',
      tone: 'neutral',
    },
    // Dialogs are white with dark words on every page (kit 0.56), TFE's own
    // (TfeModal, resources/css/dialog.css) and the kit's. `accent` is
    // shadcn's name (above), so the red is given here.
    dialog: {
      colors: { accent: '#c8161d', accentStrong: '#c8161d', accentDark: '#a81118', action: '#c8161d' },
    },
    dashboard: {
      colorScheme: 'dark',
      colors: {
        ink: '#ffffff',
        inkDeep: '#000000',
        body: '#f2f2f3',
        soft: 'rgb(255 255 255 / 0.72)',
        muted: 'rgb(255 255 255 / 0.58)',
        faint: 'rgb(255 255 255 / 0.45)',
        accent: '#e31b23',
        // Red as TEXT on the dark surfaces is #ff4b52: #e31b23 measures
        // 3.9:1 on a card (CLAUDE.md, UX plan PRs J + K).
        accentStrong: '#ff4b52',
        accentDark: '#ff4b52',
        // Decorative accent: the kit draws icons in it (summary cards), so a
        // pale TFE red, as Najenga does, not a see-through fill.
        accentSoft: '#ffb3b6',
        line: 'rgb(255 255 255 / 0.07)',
        lineStrong: 'rgb(255 255 255 / 0.14)',
        tint: 'rgb(255 255 255 / 0.05)',
        paper: '#08080a',
        paperWarm: '#0f0f12',
        surface: '#131316',
        contrast: '#ffffff',
        action: '#e31b23',
        positive: '#34d399',
        positiveDark: '#6ee7b7',
        tone: {
          50: 'rgb(255 255 255 / 0.04)',
          100: 'rgb(255 255 255 / 0.07)',
          200: 'rgb(255 255 255 / 0.14)',
          300: 'rgb(255 255 255 / 0.2)',
          // 400 up is text (the kit's hints and labels): at least 58% white,
          // TFE's floor for muted text on the dark surfaces (axe, AA).
          400: 'rgb(255 255 255 / 0.58)',
          500: 'rgb(255 255 255 / 0.62)',
          600: 'rgb(255 255 255 / 0.68)',
          700: 'rgb(255 255 255 / 0.75)',
          800: 'rgb(255 255 255 / 0.85)',
          900: 'rgb(255 255 255 / 0.95)',
          950: '#ffffff',
        },
      },
    },
    fonts: {
      sans: "Figtree, ui-sans-serif, system-ui, sans-serif, \"Apple Color Emoji\", \"Segoe UI Emoji\", \"Segoe UI Symbol\", \"Noto Color Emoji\"",
      display: "Figtree, ui-sans-serif, system-ui, sans-serif",
    },
  },
};
