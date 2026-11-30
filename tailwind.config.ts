import containerQueries from "@tailwindcss/container-queries";
import type { Config } from "tailwindcss";
import defaultTheme from "tailwindcss/defaultTheme";
import plugin from "tailwindcss/plugin";
import animate from "tailwindcss-animate";
import { CONTENT_FILES, normalizeContent } from "./lib/tailwind/compatibility.mjs";

const COLOR_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "success",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
] as const;

const config: Config = {
  content: {
    files: CONTENT_FILES,
    transform: { ts: normalizeContent, tsx: normalizeContent },
  },
  darkMode: "class",
  future: { hoverOnlyWhenSupported: true },
  plugins: [
    animate,
    containerQueries,
    plugin(({ addUtilities }) => {
      addUtilities({
        ".field-sizing-content": { fieldSizing: "content" },
        ".no-scrollbar": { "&::-webkit-scrollbar": { display: "none" }, scrollbarWidth: "none" },
        ".outline-hidden": { outline: "2px solid transparent", outlineOffset: "2px" },
        ".scroll-fade": {
          maskImage:
            "linear-gradient(to bottom, transparent, #000 2.5rem, #000 calc(100% - 2.5rem), transparent)",
        },
        ".scroll-fade-b": {
          maskImage: "linear-gradient(to bottom, #000, #000 calc(100% - 2.5rem), transparent)",
        },
        ".scroll-fade-x": {
          maskImage:
            "linear-gradient(to right, transparent, #000 2.5rem, #000 calc(100% - 2.5rem), transparent)",
        },
      });
    }),
  ],
  theme: {
    extend: {
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "caret-blink": "caret-blink 1.25s ease-out infinite",
      },
      aria: { invalid: "invalid=true" },
      blur: { xs: "4px" },
      borderRadius: {
        "2xl": "calc(var(--radius) * 1.8)",
        "3xl": "calc(var(--radius) * 2.2)",
        "4xl": "calc(var(--radius) * 2.6)",
        lg: "var(--radius)",
        md: "calc(var(--radius) * 0.8)",
        sm: "calc(var(--radius) * 0.6)",
        xl: "calc(var(--radius) * 1.4)",
      },
      boxShadow: {
        sm: "0 1px 3px 0 rgb(0 0 0 / 0.1), 0 1px 2px -1px rgb(0 0 0 / 0.1)",
        xs: "0 1px 2px 0 rgb(0 0 0 / 0.05)",
      },
      colors: Object.fromEntries(
        COLOR_TOKENS.map((name) => [
          name,
          `rgb(var(--${name}-rgb) / calc(var(--${name}-alpha, 1) * <alpha-value>))`,
        ])
      ),
      fontFamily: {
        heading: ["var(--font-heading)", ...defaultTheme.fontFamily.sans],
        mono: ["var(--font-geist-mono)", ...defaultTheme.fontFamily.mono],
        sans: ["var(--font-sans)", ...defaultTheme.fontFamily.sans],
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--accordion-panel-height, auto)" },
        },
        "accordion-up": {
          from: { height: "var(--accordion-panel-height, auto)" },
          to: { height: "0" },
        },
        "caret-blink": { "0%,70%,100%": { opacity: "1" }, "20%,50%": { opacity: "0" } },
      },
      maxWidth: ({ theme }) => theme("spacing"),
      minWidth: ({ theme }) => theme("spacing"),
      ringWidth: { "3": "3px", DEFAULT: "1px" },
      spacing: { "4.5": "1.125rem", "5.25": "1.3125rem", "18": "4.5rem" },
      textUnderlineOffset: { "3": "3px" },
      transitionDuration: { "250": "250ms", "450": "450ms" },
    },
  },
};

export default config;
