/** Count something that happened (a story opened, a card saved). Does nothing until analytics is switched on. */
export function track(event: string, props?: Record<string, string | number | boolean>) {
  try {
    (window as unknown as { posthog?: { capture: (e: string, p?: object) => void } }).posthog?.capture(event, props);
  } catch {}
}
