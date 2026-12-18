// components/dashboard/support/useRevealPane.ts
import { useCallback, useEffect, useRef } from 'react';

// How much of the pane must already show for a selection to count as visible.
const MIN_VISIBLE_PX = 160;

/** True when enough of the pane is on screen that a change inside it would be seen. */
export function isPaneInView(rect: { top: number; bottom: number }, viewportHeight: number): boolean {
  const visible = Math.min(rect.bottom, viewportHeight) - Math.max(rect.top, 0);
  return visible >= Math.min(MIN_VISIBLE_PX, rect.bottom - rect.top);
}

/**
 * For a pane that can end up below the list that controls it. `reveal` brings
 * it into view and moves focus to it, but only when it is not already showing,
 * so the side-by-side layout never scrolls. `loadedKey` identifies the content
 * the pane is showing (null while it loads).
 */
export function useRevealPane<T extends HTMLElement>(loadedKey: string | null) {
  const paneRef = useRef<T | null>(null);
  const isAwaitingContentRef = useRef(false);

  const show = useCallback(() => {
    const pane = paneRef.current;
    // ponytail: measured against the window, which holds while the dashboard's
    // scroll area fills the viewport; measure against that element if it stops.
    if (!pane || isPaneInView(pane.getBoundingClientRect(), window.innerHeight)) return;

    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    pane.focus({ preventScroll: true });
    pane.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'start' });
  }, []);

  const reveal = useCallback(() => {
    isAwaitingContentRef.current = true;
    show();
  }, [show]);

  // The pane shrinks to a loading line and grows again when the content lands,
  // which can leave it below the fold a second time.
  useEffect(() => {
    if (!loadedKey || !isAwaitingContentRef.current) return;
    isAwaitingContentRef.current = false;
    show();
  }, [loadedKey, show]);

  return { paneRef, reveal };
}
