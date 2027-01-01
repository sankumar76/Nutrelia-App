import { defineConfig, globalIgnores } from "eslint/config";
import nextCoreWebVitals from "eslint-config-next/core-web-vitals";
import i18next from "eslint-plugin-i18next";
import tseslint from "typescript-eslint";

/** Plugin instance already loaded by eslint-config-next (avoids a second, conflicting copy). */
function pluginFromNext(name) {
  const plugin = nextCoreWebVitals.find((entry) => entry.plugins?.[name])?.plugins?.[name];
  if (plugin === undefined)
    throw new Error(`eslint-config-next no longer provides plugin "${name}"`);
  return plugin;
}

const jsxA11y = pluginFromNext("jsx-a11y");
const react = pluginFromNext("react");

// Layering (architecture section 10). Zones: `target` must not import from `from`.
const layeringZones = [
  {
    target: "./src/lib",
    from: ["./src/server", "./src/app", "./src/components", "./src/actions"],
    message: "src/lib is pure: it must not import from server, app, components or actions.",
  },
  {
    target: "./src/components",
    from: "./src/server/repositories",
    message: "Components must not import repositories; go through actions or services.",
  },
  {
    target: [
      "./src/app",
      "./src/actions",
      "./src/lib",
      "./src/config",
      "./src/server/auth",
      "./src/server/config",
      "./src/server/email",
      "./src/server/log",
      "./src/server/rate-limit",
    ],
    from: "./src/server/repositories",
    message: "Only src/server/services may call src/server/repositories.",
  },
];

// Vendor packages that may be imported from one file only. `sonner`: the style-nonce bridge
// brackets its evaluation in `ui/sonner.tsx`, so a direct import elsewhere could load it outside
// the bracket and bring back CSP violations. `cn`: configured once for the custom theme names.
// `zod`: `src/lib/zod-config.ts` (with `zod-surface.ts`, the list of what the app uses) switches
// on jitless mode (no `new Function` probe under the CSP) and re-exports `z`, so no schema can be
// built before that runs (architecture section 8).
const SONNER_ONLY = {
  name: "sonner",
  message: 'Import `toast` and `Toaster` from "@/components/ui/sonner" (style-nonce bridge).',
};
const CN_ONLY = {
  name: "cn",
  message: 'Import `cn` from "@/lib/utils" (configured for the custom theme names).',
};
const CN_CONFIG_ONLY = {
  name: "cn/config",
  message: 'Only "src/lib/utils.ts" builds `cn`; everyone else imports it from "@/lib/utils".',
};
const CN_ENGINE_ONLY = { name: "cn/engine", message: CN_CONFIG_ONLY.message };
const ZOD_ONLY = {
  name: "zod",
  message:
    'Import `z` from "@/lib/zod-config" (Next.js code) or "../../lib/zod-config.ts" (files that plain Node runs).',
};
const ZOD_SUBPATHS_ONLY = {
  group: ["zod/*"],
  message: 'Import `z` from "@/lib/zod-config"; only that file imports the zod package.',
};

// Client code stays free of Zod (architecture section 7, "Form routes", rule 5, v1.0.8): a component
// imports the Zod-free `contracts/<x>-fields` and `import type` from the schema module, and the
// schema reaches the browser through `zodFormResolver`'s dynamic import (which this rule does not
// see on purpose). Type imports are fine: they are erased.
const CLIENT_ZOD_PATHS = [
  {
    name: "@/lib/zod-config",
    allowTypeImports: true,
    message:
      'Client code must not import Zod: use "@/lib/contracts/<x>-fields" and "import type" (architecture section 7, Form routes).',
  },
];
const CLIENT_SCHEMA_PATTERN = {
  group: [
    "@/lib/contracts/*",
    "**/lib/contracts/*",
    "!**/contracts/*-fields",
    "!**/contracts/field-errors",
  ],
  allowTypeImports: true,
  message:
    'A component imports "@/lib/contracts/<x>-fields" for values and "import type" for the schema module; zodFormResolver loads the schema lazily.',
};
// `@hookform/resolvers` bundles Zod 3 and 4 (about 85 KiB gzipped): only the `/dev/components`
// gallery (outside the budget, `devGallery` below) may use it.
const HOOKFORM_RESOLVERS_ONLY_IN_GALLERY = {
  group: ["@hookform/resolvers", "@hookform/resolvers/*"],
  message:
    'Use zodFormResolver from "@/lib/zod-form-resolver": @hookform/resolvers ships Zod 3 and 4 (about 85 KiB gzipped).',
};

/**
 * The restriction set for a file: everything except the package that file is the one entry point
 * for. `clientCode` adds the rules that keep Zod out of the browser's first-load JavaScript;
 * `devGallery` lifts the `@hookform/resolvers` ban.
 */
function restrictedImports(allowed, { clientCode = false, devGallery = false } = {}) {
  const paths = [SONNER_ONLY, CN_ONLY, CN_CONFIG_ONLY, CN_ENGINE_ONLY, ZOD_ONLY].filter(
    (entry) => !allowed.includes(entry),
  );
  const patterns = [
    ...(allowed.includes(ZOD_ONLY) ? [] : [ZOD_SUBPATHS_ONLY]),
    ...(clientCode ? [CLIENT_SCHEMA_PATTERN] : []),
    ...(devGallery ? [] : [HOOKFORM_RESOLVERS_ONLY_IN_GALLERY]),
  ];
  return ["error", { paths: clientCode ? [...paths, ...CLIENT_ZOD_PATHS] : paths, patterns }];
}

export default defineConfig([
  globalIgnores([
    "node_modules/**",
    ".next/**",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "src/generated/**",
    // Written by `npm run cn:build`; its guard is tests/config/cn-tables.test.ts (#47).
    "src/lib/cn-tables.generated.ts",
    "next-env.d.ts",
    ".claude/**",
    "claude-agent-team-kit/**",
    "docs/**",
  ]),

  ...nextCoreWebVitals,

  {
    files: ["**/*.{ts,tsx}"],
    extends: [tseslint.configs.strictTypeChecked],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      "@typescript-eslint/no-explicit-any": "error",
      "@typescript-eslint/no-non-null-assertion": "error",
      "@typescript-eslint/switch-exhaustiveness-check": "error",
      "@typescript-eslint/consistent-type-imports": "error",
      "@typescript-eslint/no-restricted-types": "off",
      // `eval` is the dynamic-code path that `no-implied-eval` (strictTypeChecked) does not cover; it
      // would let a boot module run code built from a string (architecture section 8 T4, v1.0.24).
      "no-eval": "error",
      "no-restricted-syntax": [
        "error",
        {
          selector: "TSEnumDeclaration",
          message: "Use a string-literal union or an `as const` object instead of enum.",
        },
      ],
    },
  },

  {
    files: ["**/*.{js,mjs,cjs}"],
    extends: [tseslint.configs.disableTypeChecked],
  },

  // Accessibility: jsx-a11y recommended rules as errors (coding standards section 10).
  {
    files: ["**/*.{jsx,tsx}"],
    rules: Object.fromEntries(
      Object.keys(jsxA11y.flatConfigs.recommended.rules).map((rule) => [rule, "error"]),
    ),
  },

  // Named exports only, except where Next.js requires default exports.
  {
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/app/**/{page,layout,not-found,error,global-error,loading,template,default}.tsx",
      "src/app/**/route.ts",
      "src/i18n/request.ts",
    ],
    rules: {
      "no-restricted-exports": [
        "error",
        {
          restrictDefaultExports: {
            direct: true,
            named: true,
            defaultFrom: true,
            namedFrom: true,
            namespaceFrom: true,
          },
        },
      ],
    },
  },

  // Import order and layering (architecture section 10).
  {
    files: ["src/**/*.{ts,tsx}", "tests/**/*.ts", "e2e/**/*.ts"],
    rules: {
      "import/order": [
        "error",
        {
          groups: ["builtin", "external", "internal", "parent", "sibling", "index"],
          "newlines-between": "never",
        },
      ],
      "import/no-restricted-paths": ["error", { zones: layeringZones }],
    },
  },

  // Single entry points for three vendor packages (architecture sections 8 and 10, UI rule 2). A
  // flat-config rule replaces instead of merging, so each file that may import one package gets
  // its own override that still restricts the others.
  {
    files: ["**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": restrictedImports([]) },
  },
  {
    files: ["src/components/ui/sonner.tsx"],
    rules: { "no-restricted-imports": restrictedImports([SONNER_ONLY]) },
  },
  {
    files: ["src/lib/utils.ts"],
    rules: {
      "no-restricted-imports": restrictedImports([CN_ONLY, CN_CONFIG_ONLY, CN_ENGINE_ONLY]),
    },
  },
  {
    files: ["src/lib/zod-config.ts", "src/lib/zod-surface.ts"],
    rules: { "no-restricted-imports": restrictedImports([ZOD_ONLY]) },
  },
  // Client code: no Zod in the first-load JS. These blocks come after the general one, so they win;
  // each keeps the single entry points above in force.
  {
    files: ["src/components/**/*.{ts,tsx}"],
    ignores: ["src/components/dev/**", "src/components/ui/sonner.tsx"],
    rules: { "no-restricted-imports": restrictedImports([], { clientCode: true }) },
  },
  {
    files: ["src/components/ui/sonner.tsx"],
    rules: { "no-restricted-imports": restrictedImports([SONNER_ONLY], { clientCode: true }) },
  },
  // The developer gallery is outside the route budget (architecture section 7): it keeps
  // `@hookform/resolvers` and its own Zod schema.
  {
    files: ["src/components/dev/**/*.{ts,tsx}"],
    rules: { "no-restricted-imports": restrictedImports([], { devGallery: true }) },
  },

  // Every user-visible string comes from src/messages/en.json (NFR-10).
  {
    files: ["src/app/**/*.tsx", "src/components/**/*.tsx"],
    ignores: ["**/*.test.tsx"],
    ...i18next.configs["flat/recommended"],
    rules: {
      "i18next/no-literal-string": [
        "error",
        {
          mode: "jsx-only",
          // Also report template literals such as <p>{`Save`}</p> (QLT-09).
          "should-validate-template": true,
          // The plugin replaces its default exclude list instead of extending it, so the
          // defaults (className, styleName, style, type, key, id, width, height) are repeated
          // here, followed by the project's own entries (STD-12).
          "jsx-attributes": {
            exclude: [
              "className",
              "styleName",
              "style",
              "type",
              "key",
              "id",
              "width",
              "height",
              "lang",
              "href",
              "name",
              "role",
              // Technical, never shown to users: element id references, input autofill tokens
              // and data-* markers (shadcn's data-slot).
              "htmlFor",
              "autoComplete",
              "aria-describedby",
              "aria-labelledby",
              "data-.*",
            ],
          },
        },
      ],
    },
  },

  // No raw HTML sinks in components (architecture section 8, SEC-05).
  {
    files: ["**/*.tsx"],
    plugins: { react },
    rules: { "react/no-danger": "error" },
  },

  // Tests may use looser patterns where the type checker cannot help.
  {
    files: ["**/*.test.ts", "e2e/**/*.ts"],
    rules: { "@typescript-eslint/no-unsafe-assignment": "off" },
  },

  // Config files need default exports.
  {
    files: ["*.config.{ts,mjs}"],
    rules: { "no-restricted-exports": "off" },
  },
]);
