// The renderer releases the same region that supplied its first-paint skeleton.
// No elapsed-time guess hides an unfinished surface or enables its controls.
export function finishLoading(region) {
  if (!region) return;
  region.querySelectorAll('[data-loading-placeholder], [data-loading-label]').forEach((placeholder) => placeholder.remove());
  region.querySelectorAll('[data-loading-content][inert]').forEach((content) => { content.inert = false; });
  region.setAttribute('aria-busy', 'false');
  region.removeAttribute('data-loading-region');
}

export function finishPageLoading(root = document) {
  root.querySelectorAll('[data-loading-region]').forEach(finishLoading);
}
