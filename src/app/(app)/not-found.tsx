import type { Metadata } from "next";
import { NotFoundContent, getNotFoundMetadata } from "@/components/app-shell/not-found-content";

/** A bad `/diary/[date]` keeps the shell: this page renders inside `(app)/layout` (PO decision OQ-1). */
export function generateMetadata(): Promise<Metadata> {
  return getNotFoundMetadata();
}

export default function AppNotFound() {
  return <NotFoundContent />;
}
