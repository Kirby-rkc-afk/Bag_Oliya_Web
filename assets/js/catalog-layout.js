// Run independently of the API-backed modules so the first paint has the same
// filter geometry as the ready catalog. Native details toggling stays intact.
(() => {
  function prepareCatalog() {
    const main = document.getElementById('main');
    if (main) main.inert = true;
    const panel = document.getElementById('catalog-filters');
    if (!panel) return false;
    panel.open = !window.matchMedia('(max-width: 650px)').matches;
    return true;
  }
  if (prepareCatalog()) return;
  const observer = new MutationObserver(() => {
    if (prepareCatalog()) observer.disconnect();
  });
  observer.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('DOMContentLoaded', () => observer.disconnect(), { once: true });
})();
