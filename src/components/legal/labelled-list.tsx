interface LabelledItem {
  readonly label: string;
  readonly value: string;
}

/**
 * One entry of a legal page as labelled lines, a description list rather than a table, so long text
 * wraps at 320 px (UX 4.9.3).
 */
export function LabelledList({ items }: { readonly items: readonly LabelledItem[] }) {
  return (
    <dl className="flex flex-col gap-1">
      {items.map((item) => (
        <div key={item.label}>
          <dt className="text-muted-foreground">{item.label}</dt>
          <dd className="break-words">{item.value}</dd>
        </div>
      ))}
    </dl>
  );
}
