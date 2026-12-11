import messages from "@/messages/en.json";

/** Walks `Namespace.child` through the real `en.json`; a missing key fails the test loudly. */
function lookup(path: string): string {
  const found = path
    .split(".")
    .reduce<unknown>(
      (node, key) =>
        typeof node === "object" && node !== null ? Reflect.get(node, key) : undefined,
      messages,
    );
  if (typeof found !== "string") throw new Error(`en.json has no string at "${path}"`);
  return found;
}

/**
 * A stand-in for `getTranslations` from next-intl/server that reads the real `en.json`, so tests
 * see the real copy. It fills `{name}` placeholders from the values given and nothing else.
 */
export function translationsFor(namespace: string) {
  return (key: string, values: Readonly<Record<string, string>> = {}): string =>
    lookup(`${namespace}.${key}`).replaceAll(/\{(\w+)\}/g, (_, name: string) => values[name] ?? "");
}

/** Mock factory: `vi.mock("next-intl/server", () => intlServerMock())`. */
export function intlServerMock() {
  return { getTranslations: (namespace: string) => Promise.resolve(translationsFor(namespace)) };
}
