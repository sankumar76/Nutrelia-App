import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createLintProbe,
  LINT_TEST_TIMEOUT_MS,
  LINT_WARM_UP_TIMEOUT_MS,
  type LintProbe,
} from "../../lint/eslint-probe";

// NUT-14 round-1 fix A4 (architecture v1.0.5 section 8 condition 1 and section 10 UI rule 2): one
// `no-restricted-imports` rule keeps `sonner` inside ui/sonner.tsx and `cn` / `cn/config` inside
// lib/utils.ts. QA's own probes, independent of the developer's probes in tests/lint.

vi.setConfig({ testTimeout: LINT_TEST_TIMEOUT_MS });

let rulesReported: LintProbe["rulesReported"];

beforeAll(async () => {
  ({ rulesReported } = await createLintProbe());
}, LINT_WARM_UP_TIMEOUT_MS);

const RESTRICTED = (rules: string[]): boolean =>
  rules.some((rule) => rule.endsWith("no-restricted-imports"));

const SONNER = 'import { toast } from "sonner";\nexport const probe = toast;\n';
const CN_PACKAGE = 'import { cn } from "cn";\nexport const probe = cn("a");\n';
const CN_CONFIG = 'import { createCn } from "cn/config";\nexport const probe = createCn({});\n';

describe("A4: sonner is importable only from ui/sonner.tsx", () => {
  it("rejects `sonner` in a feature component", async () => {
    expect(RESTRICTED(await rulesReported("src/components/food/probe.tsx", SONNER))).toBe(true);
  });

  it("rejects `sonner` in another ui component and in app code", async () => {
    expect(RESTRICTED(await rulesReported("src/components/ui/button.tsx", SONNER))).toBe(true);
    expect(RESTRICTED(await rulesReported("src/app/probe.tsx", SONNER))).toBe(true);
  });

  it("allows `sonner` in src/components/ui/sonner.tsx", async () => {
    expect(RESTRICTED(await rulesReported("src/components/ui/sonner.tsx", SONNER))).toBe(false);
  });

  it("allows the wrapper import everywhere", async () => {
    const code = 'import { toast } from "@/components/ui/sonner";\nexport const probe = toast;\n';
    expect(RESTRICTED(await rulesReported("src/components/food/probe.tsx", code))).toBe(false);
  });
});

describe("A4: cn and cn/config are importable only from lib/utils.ts", () => {
  it("rejects the `cn` package in a ui component and a feature component", async () => {
    expect(RESTRICTED(await rulesReported("src/components/ui/probe.tsx", CN_PACKAGE))).toBe(true);
    expect(RESTRICTED(await rulesReported("src/components/food/probe.tsx", CN_PACKAGE))).toBe(true);
  });

  it("rejects `cn/config` outside lib/utils.ts", async () => {
    expect(RESTRICTED(await rulesReported("src/lib/other.ts", CN_CONFIG))).toBe(true);
    expect(RESTRICTED(await rulesReported("src/components/ui/probe.tsx", CN_CONFIG))).toBe(true);
  });

  it("allows both in src/lib/utils.ts", async () => {
    expect(RESTRICTED(await rulesReported("src/lib/utils.ts", CN_CONFIG))).toBe(false);
    expect(RESTRICTED(await rulesReported("src/lib/utils.ts", CN_PACKAGE))).toBe(false);
  });

  it("allows the configured helper through the alias", async () => {
    const code = 'import { cn } from "@/lib/utils";\nexport const probe = cn("a");\n';
    expect(RESTRICTED(await rulesReported("src/components/ui/probe.tsx", code))).toBe(false);
  });
});
