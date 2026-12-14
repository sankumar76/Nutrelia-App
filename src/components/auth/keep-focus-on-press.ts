import type { MouseEvent } from "react";

/**
 * Stops a mouse or touch press from moving focus, so the field being edited is not blurred. A blur
 * shows that field's message, which moves everything below it between press and release and loses
 * the click (DEF-019, DEF-021). The click itself is still delivered. Keyboard use is unchanged.
 */
export function keepFocusOnPress(event: MouseEvent<HTMLElement>): void {
  event.preventDefault();
}
