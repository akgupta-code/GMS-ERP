import { resolve } from "node:path";

// Selector aliases must be in place before :has selectors are encoded for the
// Safari 15 polyfill. Run that final transform in its own PostCSS pass.
const config = {
  plugins: [
    ["tailwindcss", {}],
    // Turbopack loads plugins from its generated build directory, not this file.
    [resolve(process.cwd(), "lib/tailwind/postcss-compatibility.cjs"), {}],
    ["autoprefixer", {}],
  ],
};

export default config;
