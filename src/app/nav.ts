// Navigation between views by location hash.

let showView: () => void = () => {};

/** Sets the function that shows the view of the current hash. */
export function setViewHandler(handler: () => void): void {
  showView = handler;
}

/** Goes to `hash`; when it is the current hash already, its view is shown again. */
export function go(hash: string): void {
  if (location.hash === hash) showView();
  else location.hash = hash;
}
