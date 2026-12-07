import { readFileSync } from "node:fs";
import glob from "fast-glob";
import selectorParser from "postcss-selector-parser";
import ts from "typescript";

export const CONTENT_FILES = ["./{app,components,hooks,lib,constants,utils}/**/*.{ts,tsx}"];
const VARIABLE_SHORTHAND = /^(.+)-\((--.*)\)$/;
const WHITESPACE = /\s+/;
const MODERN_VIEWPORT = /\d[dsl]vh\b/;
const MODERN_VIEWPORT_VALUES = /([\d.]+)[dsl]vh\b/g;
const DYNAMIC_VIEWPORT_VALUES = /([\d.]+)dvh\b/g;

const COLOR_MIXES = {
  "color-mix(in_oklch,var(--secondary),var(--foreground)_5%)": "var(--erp-secondary-hover)",
  "color-mix(in_srgb,var(--muted)_35%,var(--card))": "var(--erp-strip)",
  "color-mix(in_srgb,var(--muted)_50%,var(--card))": "var(--erp-hover)",
};

const DATA_STATES = {
  active: "[data-state=active],[data-active]:not([data-active=false])",
  checked: "[data-state=checked],[data-checked]:not([data-checked=false])",
  closed: "[data-state=closed],[data-closed]:not([data-closed=false])",
  horizontal: "[data-orientation=horizontal]",
  open: "[data-state=open],[data-open]:not([data-open=false])",
  selected: "[data-selected=true]",
  unchecked: "[data-state=unchecked],[data-unchecked]:not([data-unchecked=false])",
  vertical: "[data-orientation=vertical]",
};

// Split variants without splitting colons inside selectors or CSS functions.
function splitVariants(candidate) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < candidate.length; index += 1) {
    const char = candidate[index];
    if (char === "[" || char === "(") depth += 1;
    if (char === "]" || char === ")") depth -= 1;
    if (char === ":" && depth === 0) {
      parts.push(candidate.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(candidate.slice(start));
  return parts;
}

function stateSelector(variant) {
  if (variant.startsWith("data-")) {
    const state = variant.slice(5);
    if (state.startsWith("[")) return `[data-${state.slice(1, -1)}]`;
    return DATA_STATES[state]
      ? `:where(${DATA_STATES[state]})`
      : `[data-${state}]:not([data-${state}=false])`;
  }
  if (variant.startsWith("aria-")) {
    const state = variant.slice(5);
    return state.startsWith("[") ? `[aria-${state.slice(1, -1)}]` : `[aria-${state}=true]`;
  }
  return variant.startsWith("[") ? variant.slice(1, -1) : `:${variant}`;
}

function normalizeGroupVariant(variant) {
  const slash = variant.lastIndexOf("/");
  const hasName = slash > variant.lastIndexOf("]");
  const name = hasName ? variant.slice(slash + 1) : "";
  const condition = hasName ? variant.slice(0, slash) : variant;
  const peer = condition.startsWith("peer-");
  const marker = peer ? "peer" : "group";
  const group = name ? `.${marker}\\/${name}` : `.${marker}`;
  if (condition.startsWith("group-has-")) {
    return `[${group}:has(${stateSelector(condition.slice(10))})_&]`;
  }
  if (condition.startsWith(`${marker}-data-[`)) return variant;
  return `[${group}${stateSelector(condition.slice(marker.length + 1))}${peer ? "~" : "_"}&]`;
}

function normalizeVariant(variant) {
  if (variant === "*") return "[&>*]";
  if (variant === "**") return "[&_*]";
  if (variant === "supports-backdrop-filter") return "supports-[backdrop-filter:blur(0)]";
  if (variant === "nth-last-2") return "[&:nth-last-child(2)]";
  if (variant === "[&>[role=checkbox],[role=radio]]")
    return "[&>:is([role=checkbox],[role=radio])]";
  if (variant.startsWith("[") && !variant.includes("&")) {
    return `[&:is(${variant.slice(1, -1)})]`;
  }
  if (variant.startsWith("not-")) {
    const condition = variant.slice(4);
    const selector = condition.startsWith("has-")
      ? `:has(${stateSelector(condition.slice(4))})`
      : stateSelector(condition);
    return `[&:not(${selector})]`;
  }
  if (variant.startsWith("in-")) return `[${stateSelector(variant.slice(3))}_&]`;
  if (variant.startsWith("has-")) return `[&:has(${stateSelector(variant.slice(4))})]`;
  if (
    variant.startsWith("group-has-") ||
    variant.startsWith("group-data-") ||
    variant.startsWith("peer-data-")
  ) {
    return normalizeGroupVariant(variant);
  }
  if (variant.startsWith("data-") && !variant.startsWith("data-[")) {
    return `[&${stateSelector(variant)}]`;
  }
  return variant;
}

function normalizeSpacing(value) {
  let result = value;
  let start = result.indexOf("--spacing(");
  while (start !== -1) {
    let end = start + 10;
    let depth = 1;
    while (end < result.length && depth > 0) {
      if (result[end] === "(") depth += 1;
      if (result[end] === ")") depth -= 1;
      end += 1;
    }
    const argument = result.slice(start + 10, end - 1);
    const spacing = Number(argument);
    const replacement = Number.isFinite(spacing)
      ? `${spacing * 0.25}rem`
      : `calc(${argument}*0.25rem)`;
    result = result.slice(0, start) + replacement + result.slice(end);
    start = result.indexOf("--spacing(");
  }
  return result;
}

function normalizeClass(candidate) {
  const parts = splitVariants(candidate);
  let utility = normalizeSpacing(parts.pop());
  const important = utility.endsWith("!");
  if (important) utility = utility.slice(0, -1);
  for (const [mix, fallback] of Object.entries(COLOR_MIXES))
    utility = utility.replace(mix, fallback);
  const variable = utility.match(VARIABLE_SHORTHAND);
  if (variable) utility = `${variable[1]}-[var(${variable[2]})]`;
  if (utility.startsWith("transform-[")) utility = `[transform:${utility.slice(11)}`;
  if (utility.startsWith("ease-[")) utility = `[transition-timing-function:${utility.slice(6)}`;
  if (utility.startsWith("duration-[")) utility = `[transition-duration:${utility.slice(10)}`;
  if (utility === "outline-none") utility = "[outline-style:none]";
  if (utility === "wrap-break-word") utility = "break-words";
  if (utility === "wrap-anywhere") utility = "[overflow-wrap:anywhere]";
  // V4 applies stacked variants left-to-right; V3 applies them right-to-left.
  return [...parts.map(normalizeVariant).reverse(), `${important ? "!" : ""}${utility}`].join(":");
}

function sourceClasses(content) {
  const source = ts.createSourceFile(
    "content.tsx",
    content,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX
  );
  const classes = new Set();
  function visit(node) {
    if (
      ts.isStringLiteralLike(node) ||
      ts.isTemplateHead(node) ||
      ts.isTemplateMiddle(node) ||
      ts.isTemplateTail(node)
    ) {
      const text = ts.isTaggedTemplateExpression(node.parent)
        ? (node.rawText ?? node.text)
        : node.text;
      for (const candidate of text.split(WHITESPACE)) {
        if (candidate) classes.add(candidate);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(source);
  return classes;
}

export function normalizeContent(content) {
  return [...sourceClasses(content)].map(normalizeClass).join(" ");
}

// Keep shadcn's source classes intact. The equivalent V3 utility is generated
// from normalized content, then its selector also matches the original class.
export default function compatibility() {
  return {
    OnceExit(root) {
      const aliases = new Map();
      for (const file of glob.sync(CONTENT_FILES)) {
        let content;
        try {
          content = readFileSync(file, "utf8");
        } catch (error) {
          // A matched file can be deleted before it is read; it has no classes to alias.
          if (error.code === "ENOENT") continue;
          throw error;
        }
        for (const candidate of sourceClasses(content)) {
          const normalized = normalizeClass(candidate);
          if (normalized === candidate) continue;
          const originals = aliases.get(normalized) ?? new Set();
          originals.add(candidate);
          aliases.set(normalized, originals);
        }
      }
      root.walkRules((rule) => {
        if (!rule.selector.includes(".")) return;
        rule.selector = selectorParser((selectors) => {
          const nodes = [];
          selectors.walkClasses((node) => {
            nodes.push(node);
          });
          for (const node of nodes) {
            const originals = aliases.get(node.value);
            if (!originals) continue;
            const replacement = selectorParser.pseudo({ value: ":is" });
            for (const value of [node.value, ...originals]) {
              const selector = selectorParser.selector();
              const className = selectorParser.className({ value: "" });
              className.value = value;
              selector.append(className);
              replacement.append(selector);
            }
            node.replaceWith(replacement);
          }
        }).processSync(rule.selector);
      });
      root.walkRules((rule) => {
        // Safari 15.0-15.3 also lacks :focus-visible. The small browser polyfill
        // supplies this class; native selectors remain available to newer Safari.
        if (!rule.selector.includes(":focus-visible")) return;
        const selector = selectorParser((selectors) => {
          selectors.walkPseudos((node) => {
            if (node.value === ":focus-visible") {
              node.replaceWith(selectorParser.className({ value: "focus-visible" }));
            }
          });
        }).processSync(rule.selector);
        if (selector !== rule.selector) rule.cloneBefore({ selector });
      });
      root.walkDecls((declaration) => {
        // Safari 15.0 predates dvh/svh. Prefer the original units where supported
        // but retain a vh declaration for the older browser.
        if (declaration.prop === "--erp-dvh" || !MODERN_VIEWPORT.test(declaration.value)) return;
        if (declaration.prop.startsWith("--")) {
          // Unknown units inside custom properties do not fall back to the
          // preceding declaration, so use a feature-detected shared unit.
          declaration.value = declaration.value.replace(
            DYNAMIC_VIEWPORT_VALUES,
            "calc(var(--erp-dvh) * $1)"
          );
        } else {
          declaration.cloneBefore({
            value: declaration.value.replace(MODERN_VIEWPORT_VALUES, "$1vh"),
          });
        }
      });
    },
    postcssPlugin: "granite-tailwind-v3-compatibility",
  };
}
