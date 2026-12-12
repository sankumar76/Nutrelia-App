/** "Skip to main content": the first Tab stop on every page (NUT-15 AC-7). Label from the server. */
export function SkipLink({ label }: { readonly label: string }) {
  return (
    <a
      href="#main-content"
      className="bg-primary text-primary-foreground sr-only z-50 rounded-lg font-semibold focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:px-4 focus:py-2"
    >
      {label}
    </a>
  );
}
