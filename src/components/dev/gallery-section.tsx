import type { ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface GallerySectionProps {
  readonly title: string;
  readonly children: ReactNode;
  /** Layout of the content (flex direction and gap); defaults to a column with 16 px gaps. */
  readonly className?: string;
}

/** One titled card of the component gallery: an h2 heading over the example content. */
export function GallerySection({
  title,
  children,
  className = "flex flex-col gap-4",
}: GallerySectionProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className={className}>{children}</CardContent>
    </Card>
  );
}
