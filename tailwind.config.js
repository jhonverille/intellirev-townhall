/** @type {import('tailwindcss').Config} */

// Colors are CSS variables (RGB triplets) defined in globals.css, so the same
// class names render the light or dark palette depending on the `.dark` class.
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;
const primary = Object.fromEntries(
  [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950].map((s) => [s, `rgb(var(--p-${s}) / <alpha-value>)`])
);

module.exports = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary,
        // Semantic neutrals. Prefer these over slate-* so dark mode works everywhere.
        canvas: token("canvas"),         // page background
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
      },
      fontSize: {
        // Floor for labels and metadata; nothing in the UI should go below this.
        "2xs": ["0.6875rem", { lineHeight: "1rem" }],
      },
      letterSpacing: {
        wider: "0.04em",
        widest: "0.08em",
      },
      boxShadow: {
        sm: "0 1px 2px rgb(15 23 42 / 0.04), 0 1px 3px rgb(15 23 42 / 0.06)",
        DEFAULT: "0 1px 2px rgb(15 23 42 / 0.04), 0 2px 6px rgb(15 23 42 / 0.06)",
        md: "0 2px 4px rgb(15 23 42 / 0.04), 0 6px 16px rgb(15 23 42 / 0.06)",
        lg: "0 4px 8px rgb(15 23 42 / 0.04), 0 12px 32px rgb(15 23 42 / 0.08)",
        xl: "0 8px 16px rgb(15 23 42 / 0.06), 0 24px 48px rgb(15 23 42 / 0.10)",
        "2xl": "0 32px 64px rgb(15 23 42 / 0.14)",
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
