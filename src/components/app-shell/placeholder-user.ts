/**
 * The signed-in user until STORY-02.01 provides the session (NUT-17, subtask NUT-59 deletes this
 * file). Synthetic on purpose: no real name anywhere (D-005, NFR-20). Only `(app)/layout.tsx`
 * imports it, so the removal is one step.
 */
export const PLACEHOLDER_USER = {
  displayUsername: "demo_tester",
} as const;
