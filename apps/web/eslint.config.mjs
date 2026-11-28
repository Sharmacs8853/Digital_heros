import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

/**
 * Import boundaries for the atomic design system (ENGINEERING_PLAN §4.1).
 * Lower layers may never import higher ones; UI never imports server code.
 */
const restrict = (...groups) => ({
  "no-restricted-imports": [
    "error",
    {
      patterns: groups.map(([group, message]) => ({ group, message })),
    },
  ],
});

const NO_SERVER = [
  ["@/server", "@/server/*"],
  "UI code must not import server modules. Call /api/v1 instead.",
];
const NO_FEATURES = [
  ["@/features", "@/features/*"],
  "Shared components must stay domain-agnostic.",
];
const NO_TEMPLATES = [
  ["@/components/templates", "@/components/templates/*"],
  "Templates are the top atomic layer.",
];
const NO_ORGANISMS = [
  ["@/components/organisms", "@/components/organisms/*"],
  "Lower layers cannot import organisms.",
];
const NO_MOLECULES = [
  ["@/components/molecules", "@/components/molecules/*"],
  "Atoms cannot import molecules.",
];

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    files: ["src/components/atoms/**"],
    rules: restrict(NO_SERVER, NO_FEATURES, NO_TEMPLATES, NO_ORGANISMS, NO_MOLECULES),
  },
  {
    files: ["src/components/molecules/**"],
    rules: restrict(NO_SERVER, NO_FEATURES, NO_TEMPLATES, NO_ORGANISMS),
  },
  {
    files: ["src/components/organisms/**"],
    rules: restrict(NO_SERVER, NO_FEATURES, NO_TEMPLATES),
  },
  {
    files: ["src/components/templates/**"],
    rules: restrict(NO_SERVER, NO_FEATURES),
  },
  {
    files: ["src/features/**"],
    rules: restrict(NO_SERVER),
  },
  globalIgnores([".next/**", "out/**", "build/**", "next-env.d.ts"]),
]);

export default eslintConfig;
