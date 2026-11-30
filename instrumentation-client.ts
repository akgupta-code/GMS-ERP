// Next runs this synchronously before hydration. Older Safari lacks the array
// copy methods used by workspace restoration and several tables.
import "@/lib/polyfills/legacy-arrays";
import "focus-visible";
import cssHasPseudo from "css-has-pseudo/browser";

if (!CSS.supports("selector(:has(*))")) {
  cssHasPseudo(document, {
    observedAttributes: [
      "aria-expanded",
      "aria-invalid",
      "data-align",
      "data-checked",
      "data-disabled",
      "data-icon",
      "data-orientation",
      "data-sidebar",
      "data-size",
      "data-slot",
      "data-variant",
    ],
  });
}
