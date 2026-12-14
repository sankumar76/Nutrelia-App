import { beforeAll, describe, expect, it, vi } from "vitest";
import {
  createLintProbe,
  LINT_TEST_TIMEOUT_MS,
  LINT_WARM_UP_TIMEOUT_MS,
  type LintProbe,
} from "./eslint-probe";

// Guard for "Form routes", rule 5 (architecture section 7, v1.0.8, NUT-17 JS budget ruling): client
// code never imports a Zod value, so Zod stays out of a form route's first-load JavaScript. A form
// imports `contracts/<x>-fields` and `import type` from the schema module; `zodFormResolver` loads
// the schema with a dynamic import.

const RESTRICTED = "no-restricted-imports";

vi.setConfig({ testTimeout: LINT_TEST_TIMEOUT_MS });

let rulesReported: LintProbe["rulesReported"];

beforeAll(async () => {
  ({ rulesReported } = await createLintProbe());
}, LINT_WARM_UP_TIMEOUT_MS);

const COMPONENT = "src/components/auth/probe.tsx";
const COMPONENT_TS = "src/components/auth/probe.ts";

const ZOD_CONFIG_VALUE =
  'import { z } from "@/lib/zod-config";\nexport const schema = z.string();\n';
const ZOD_CONFIG_TYPE =
  'import type { ZodType } from "@/lib/zod-config";\nexport type T = ZodType;\n';
const SCHEMA_VALUE =
  'import { registerSchema } from "@/lib/contracts/auth";\nexport const schema = registerSchema;\n';
const SCHEMA_VALUE_RELATIVE =
  'import { registerSchema } from "../../lib/contracts/auth";\nexport const schema = registerSchema;\n';
const SCHEMA_TYPE =
  'import type { RegisterInput } from "@/lib/contracts/auth";\nexport type T = RegisterInput;\n';
const INLINE_TYPE =
  'import { type RegisterInput } from "@/lib/contracts/auth";\nexport type T = RegisterInput;\n';
const FIELDS_VALUE =
  'import { REGISTER_FIELDS } from "@/lib/contracts/auth-fields";\nexport const fields = REGISTER_FIELDS;\n';
const FIELD_ERRORS_VALUE =
  'import { zodFieldErrors } from "@/lib/contracts/field-errors";\nexport const group = zodFieldErrors;\n';
const RESOLVER_VALUE =
  'import { zodFormResolver } from "@/lib/zod-form-resolver";\nexport const make = zodFormResolver;\n';
const HOOKFORM_RESOLVER =
  'import { zodResolver } from "@hookform/resolvers/zod";\nexport const make = zodResolver;\n';
const DYNAMIC_IMPORT =
  'export const load = () => import("@/lib/contracts/auth").then((module) => module.registerSchema);\n';

describe("client code imports no Zod value (architecture section 7, Form routes, rule 5)", () => {
  it.each([COMPONENT, COMPONENT_TS, "src/components/probe.tsx", "src/components/ui/probe.tsx"])(
    "rejects a value import of the Zod config and of a schema module in %s",
    async (path) => {
      expect(await rulesReported(path, ZOD_CONFIG_VALUE)).toContain(RESTRICTED);
      expect(await rulesReported(path, SCHEMA_VALUE)).toContain(RESTRICTED);
      expect(await rulesReported(path, SCHEMA_VALUE_RELATIVE)).toContain(RESTRICTED);
    },
  );

  it("allows type imports of the schema module and of the Zod config", async () => {
    expect(await rulesReported(COMPONENT, SCHEMA_TYPE)).not.toContain(RESTRICTED);
    expect(await rulesReported(COMPONENT, INLINE_TYPE)).not.toContain(RESTRICTED);
    expect(await rulesReported(COMPONENT, ZOD_CONFIG_TYPE)).not.toContain(RESTRICTED);
  });

  it("allows the Zod-free field modules, the resolver and the lazy dynamic import", async () => {
    expect(await rulesReported(COMPONENT, FIELDS_VALUE)).not.toContain(RESTRICTED);
    expect(await rulesReported(COMPONENT, FIELD_ERRORS_VALUE)).not.toContain(RESTRICTED);
    expect(await rulesReported(COMPONENT, RESOLVER_VALUE)).not.toContain(RESTRICTED);
    expect(await rulesReported(COMPONENT, DYNAMIC_IMPORT)).not.toContain(RESTRICTED);
  });

  it("keeps the schema modules open to the server side and to lib code", async () => {
    expect(await rulesReported("src/actions/probe.ts", SCHEMA_VALUE)).not.toContain(RESTRICTED);
    expect(await rulesReported("src/server/probe.ts", SCHEMA_VALUE)).not.toContain(RESTRICTED);
    expect(await rulesReported("src/lib/probe.ts", ZOD_CONFIG_VALUE)).not.toContain(RESTRICTED);
  });

  it("leaves the developer gallery under src/components/dev free to use Zod", async () => {
    const path = "src/components/dev/probe.tsx";
    expect(await rulesReported(path, ZOD_CONFIG_VALUE)).not.toContain(RESTRICTED);
    expect(await rulesReported(path, SCHEMA_VALUE)).not.toContain(RESTRICTED);
    expect(await rulesReported(path, HOOKFORM_RESOLVER)).not.toContain(RESTRICTED);
  });

  it("keeps the other single entry points in force inside client code", async () => {
    const sonner = 'import { toast } from "sonner";\nexport const notify = toast;\n';
    expect(await rulesReported(COMPONENT, sonner)).toContain(RESTRICTED);
    expect(
      await rulesReported(COMPONENT, 'import { z } from "zod";\nexport const s = z.string();\n'),
    ).toContain(RESTRICTED);
  });
});

describe("@hookform/resolvers is for the developer gallery only", () => {
  it.each([
    COMPONENT,
    "src/components/ui/probe.tsx",
    "src/components/probe.tsx",
    "src/lib/probe.ts",
    "src/server/probe.ts",
    "src/actions/probe.ts",
  ])("rejects it in %s", async (path) => {
    expect(await rulesReported(path, HOOKFORM_RESOLVER)).toContain(RESTRICTED);
  });

  it("allows it in the developer gallery", async () => {
    expect(await rulesReported("src/components/dev/probe.tsx", HOOKFORM_RESOLVER)).not.toContain(
      RESTRICTED,
    );
  });
});
