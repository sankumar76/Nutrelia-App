import type { Metadata } from "next";
import { NotFoundContent, getNotFoundMetadata } from "@/components/app-shell/not-found-content";

/** An unknown URL: the page without the shell (PO decision OQ-1). */
export function generateMetadata(): Promise<Metadata> {
  return getNotFoundMetadata();
}

export default function RootNotFound() {
  return <NotFoundContent />;
}
