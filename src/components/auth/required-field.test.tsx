import { renderToStaticMarkup } from "react-dom/server";
import { useForm } from "react-hook-form";
import { describe, expect, it } from "vitest";
import { AuthTextField } from "./auth-text-field";
import { PasswordField } from "./password-field";

// AC-1, AC-2 of NUT-107 (UX spec 4.5 R-1): a required input exposes `aria-required="true"`, never the
// native `required` attribute (the forms are `noValidate`; the 4.4 messages stay the only validation
// UI), and the show/hide password button carries neither.

interface Values {
  readonly field: string;
}

type RequiredProp = { readonly required?: boolean | undefined };

function TextHarness({
  type,
  required,
}: RequiredProp & { readonly type: "text" | "email" | "date" }) {
  const { control } = useForm<Values>({ defaultValues: { field: "" } });
  return (
    <AuthTextField
      control={control}
      name="field"
      label="Label"
      type={type}
      autoComplete="username"
      announceError
      {...(required === undefined ? undefined : { required })}
    />
  );
}

function PasswordHarness({ required, lockedBy }: RequiredProp & { readonly lockedBy?: string }) {
  const { control } = useForm<Values>({ defaultValues: { field: "" } });
  return (
    <PasswordField
      control={control}
      name="field"
      label="Password"
      showLabel="Show password"
      autoComplete="current-password"
      announceError
      {...(required === undefined ? undefined : { required })}
      {...(lockedBy === undefined ? undefined : { lockedBy })}
    />
  );
}

function inputOf(html: string): string {
  return /<input[^>]*>/.exec(html)?.[0] ?? "";
}

const REQUIRED_VALUES: readonly (boolean | undefined)[] = [undefined, true];

describe("AuthTextField required convention (AC-1)", () => {
  it.each(["text", "email", "date"] as const)(
    "marks a %s input aria-required when required is omitted or true",
    (type) => {
      for (const required of REQUIRED_VALUES) {
        const html = renderToStaticMarkup(<TextHarness type={type} required={required} />);
        expect(inputOf(html)).toContain('aria-required="true"');
      }
    },
  );

  it("leaves the attribute off, not aria-required=false, when required is false", () => {
    const html = renderToStaticMarkup(<TextHarness type="text" required={false} />);
    expect(html).not.toContain("aria-required");
  });

  it("never uses the native required attribute", () => {
    for (const required of [undefined, true, false]) {
      const html = renderToStaticMarkup(<TextHarness type="email" required={required} />);
      expect(html).not.toMatch(/\srequired(=|\s|>)/i);
    }
  });

  it("keeps aria-invalid on the input beside aria-required", () => {
    const html = renderToStaticMarkup(<TextHarness type="text" />);
    expect(inputOf(html)).toContain('aria-invalid="false"');
  });
});

describe("PasswordField required convention (AC-1, AC-2)", () => {
  it("marks the password input aria-required when required is omitted or true", () => {
    for (const required of REQUIRED_VALUES) {
      const html = renderToStaticMarkup(<PasswordHarness required={required} />);
      expect(inputOf(html)).toContain('aria-required="true"');
      expect(inputOf(html)).toContain('type="password"');
    }
  });

  it("leaves the attribute off when required is false", () => {
    const html = renderToStaticMarkup(<PasswordHarness required={false} />);
    expect(html).not.toContain("aria-required");
  });

  it("never uses the native required attribute", () => {
    for (const required of [undefined, true, false]) {
      const html = renderToStaticMarkup(<PasswordHarness required={required} />);
      expect(html).not.toMatch(/\srequired(=|\s|>)/i);
    }
  });

  it("does not put aria-required or required on the show/hide button, whatever the prop", () => {
    for (const required of [undefined, true, false]) {
      const html = renderToStaticMarkup(<PasswordHarness required={required} />);
      const button = /<button[^>]*>/.exec(html)?.[0] ?? "";
      expect(button).toContain('aria-pressed="false"');
      expect(button).toContain('aria-label="Show password"');
      expect(button).not.toMatch(/aria-required|\srequired(=|\s|>)/i);
    }
  });

  it("keeps aria-required on the natively disabled input while the log-in is locked", () => {
    const html = renderToStaticMarkup(<PasswordHarness lockedBy="lock-alert" />);
    expect(inputOf(html)).toMatch(/\sdisabled(=|\s|>)/);
    expect(inputOf(html)).toContain('aria-required="true"');
    expect(/<button[^>]*>/.exec(html)?.[0]).not.toContain("aria-required");
  });

  it("exactly one element in the field carries aria-required", () => {
    const html = renderToStaticMarkup(<PasswordHarness />);
    expect(html.match(/aria-required/g)).toHaveLength(1);
  });
});
