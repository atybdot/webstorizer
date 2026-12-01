import { defineConfig } from "vite-plus";

/**
 * Vite+ runs the project toolchain: Oxlint, Oxfmt, and Vitest.
 * Astro owns dev and build, so this file is not used by the app itself.
 *
 * The lint rules below mirror outtrue's `recommended` config. They are
 * inlined because a JS config only accepts objects in `extends`.
 */
export default defineConfig({
  lint: {
    jsPlugins: [{ name: "design-system", specifier: "outtrue" }],
    rules: {
      "design-system/classname-passthrough": "error",
      "design-system/closed-variants": "error",
      "design-system/icon-button-label": "error",
      "design-system/known-tokens": "error",
      "design-system/layout-only-classname": "error",
      "design-system/no-duplicate-primitives": "error",
      "design-system/no-important": "error",
      "design-system/no-raw-values": "error",
      "design-system/no-reach-in-selectors": "error",
      "design-system/no-rebuilt-primitives": "error",
      "design-system/no-template-classname": "error",
      "design-system/one-way-imports": [
        "error",
        { layers: ["src/components/ui", "src/components", "src/pages"] },
      ],
      "design-system/prefer-shorthand": "error",
      "design-system/primitive-naming": "error",
      "design-system/wrapped-libraries": "error",
      "design-system/no-cross-surface-imports": "off",
      "react/react-in-jsx-scope": "off",
      "unicorn/require-post-message-target-origin": "off",
    },
    plugins: ["typescript", "react", "unicorn", "oxc"],
    categories: {
      correctness: "error",
      suspicious: "warn",
    },
    env: {
      browser: true,
      es2024: true,
    },
    settings: {
      "design-system": {
        primitives: "src/components/ui",
        alias: { "@/": "src/" },
      },
    },
    overrides: [
      {
        files: ["src/components/ui/**"],
        rules: {
          "design-system/layout-only-classname": "off",
          "design-system/no-duplicate-primitives": "off",
          "design-system/no-important": "off",
          "design-system/no-raw-values": "off",
          "design-system/no-reach-in-selectors": "off",
          "design-system/no-rebuilt-primitives": "off",
          "design-system/primitive-naming": "off",
          "unicorn/no-array-callback-reference": "off",
          "eslint/no-underscore-dangle": "off",
        },
      },
    ],
    ignorePatterns: ["dist/**", ".astro/**", "rust/**", "node_modules/**"],
  },
  fmt: {
    printWidth: 100,
    singleQuote: false,
    semi: true,
    sortImports: true,
    ignorePatterns: ["dist/**", ".astro/**", "rust/**"],
  },
});
