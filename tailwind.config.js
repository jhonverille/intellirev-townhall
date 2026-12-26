/** @type {import('tailwindcss').Config} */

// Colors are CSS variables (RGB triplets) defined in globals.css, so the same
// class names render the light or dark palette depending on the `.dark` class.
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
const primary = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((s) => [s, `rgb(var(--p-${s}) / <alpha-value>)`])
);

// Status colors, muted to sit beside the terracotta accent. Only the shades the app uses.
const status = {
  emerald: { 50: "#eef1e8", 100: "#dfe5d4", 200: "#c5cfb5", 400: "#a8ba8f", 500: "#6f8757", 600: "#52663c", 700: "#42522f" },
  amber: { 50: "#f7efdd", 100: "#eee0bf", 200: "#dfc88f", 400: "#dab265", 500: "#b98a2f", 600: "#835d15", 700: "#6b4c11" },
  rose: { 50: "#f8e8e6", 100: "#f0d2cf", 200: "#e2aeaa", 400: "#e88f87", 500: "#b8322f", 600: "#a02723", 700: "#831e1b" },
  sky: { 50: "#e8eded", 100: "#d5dfe0", 400: "#9bb7bc", 500: "#55777e", 600: "#446167" },
  violet: { 50: "#f0eaee", 100: "#e3d7df", 400: "#c6a9bc", 500: "#86627a", 600: "#6c4b61", 700: "#583c4f" },
};
status.red = status.rose;
status.pink = status.rose;
status.blue = status.sky;
status.purple = status.violet;
status.teal = status.emerald;

module.exports = {
  darkMode: "class",
  content: [
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        display: ["var(--font-display)", "Impact", "sans-serif"], // headings and big numbers
        mono: ["var(--font-mono)", "ui-monospace", "monospace"], // small labels and dates
      },
      colors: {
        ...status,
        primary,
        // Semantic neutrals. Prefer these over slate-* so dark mode works everywhere.
        backdrop: token("backdrop"),     // behind the page
        canvas: token("canvas"),         // the page itself
        surface: token("surface"),       // cards, panels, inputs on canvas
        "surface-2": token("surface-2"), // subtle fills, hover states
        "surface-3": token("surface-3"), // stronger fills, dividers, skeletons
        edge: token("edge"),             // default borders
        "edge-soft": token("edge-soft"), // hairlines inside cards
        "edge-strong": token("edge-strong"),
        fg: token("fg"),                 // primary text
        "fg-2": token("fg-2"),           // secondary text
        muted: token("muted"),           // tertiary text, icons
        faint: token("faint"),           // placeholders, disabled
        overlay: "rgb(var(--c-overlay))",
        ink: token("ink"),               // main buttons
        "ink-fg": token("ink-fg"),       // text on them
      },
      // Square, printed look: every size is a hairline of rounding. `rounded-full` is for dots.
      borderRadius: { sm: "1px", DEFAULT: "2px", md: "2px", lg: "2px", xl: "2px", "2xl": "2px", "3xl": "2px", sheet: "1.25rem" },
      fontSize: {
        // Floor for labels and metadata; nothing in the UI should go below this.
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      letterSpacing: {
        wider: "0.04em",
        widest: "0.08em",
      },
      boxShadow: {
        // Cards are drawn with lines; only things that float cast a shadow.
        sm: "none",
        DEFAULT: "none",
        md: "0 2px 8px rgb(48 40 28 / 0.10)",
        lg: "0 4px 16px rgb(48 40 28 / 0.12)",
        xl: "0 8px 28px rgb(48 40 28 / 0.14)",
        "2xl": "0 16px 48px rgb(48 40 28 / 0.20)",
      },
      transitionTimingFunction: {
        out: "cubic-bezier(0.16, 1, 0.3, 1)",
      },
      backgroundImage: {
        "gradient-radial": "radial-gradient(var(--tw-gradient-stops))",
        "gradient-conic": "conic-gradient(from 180deg at 50% 50%, var(--tw-gradient-stops))",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};
