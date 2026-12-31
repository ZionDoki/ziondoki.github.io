// The router replaces the body, while one audio clock lives for the whole tab.
// Scope listeners and observers on long-lived objects to their current page.
let page = new AbortController();
export function listen(target, name, handler, options = {}) {
  target.addEventListener(name, handler, { ...options, signal: page.signal });
}
export function onLeave(cleanup) {
  page.signal.addEventListener('abort', cleanup, { once: true });
}
export function leavePage() {
  page.abort();
  page = new AbortController();
}
