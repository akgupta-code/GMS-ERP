"use strict";
module.exports = () => ({
  async OnceExit(root, { result }) {
    const [{ default: postcss }, { default: compatibility }, { default: hasPseudo }] =
      await Promise.all([
        import("postcss"),
        import("./compatibility.mjs"),
        import("css-has-pseudo"),
      ]);
    const transformed = await postcss([compatibility(), hasPseudo()]).process(root.toString(), {
      from: result.opts.from,
      map: false,
    });
    root.removeAll();
    root.append(transformed.root.nodes);
  },
  postcssPlugin: "granite-tailwind-compatibility-pass",
});
module.exports.postcss = true;
