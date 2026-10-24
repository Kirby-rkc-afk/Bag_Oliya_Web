/* Apply the saved appearance before styles render, including on workspace pages. */
(() => {
  const key = 'bagoliya:appearance:v1';
  const options = ['system', 'light', 'dark'];
  const device = window.matchMedia('(prefers-color-scheme: dark)');
  const boundSwitches = new WeakSet();
  let preference = 'system';
  try { const saved = localStorage.getItem(key); if (options.includes(saved)) preference = saved; } catch { /* Keep the device preference when storage is unavailable. */ }

  function getTheme() { return preference === 'system' ? (device.matches ? 'dark' : 'light') : preference; }
  function apply() {
    const theme = getTheme();
    document.documentElement.dataset.theme = theme;
    document.documentElement.dataset.appearance = preference;
    document.documentElement.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = theme === 'dark' ? '#181613' : '#faf6f0';
    document.querySelectorAll('[data-theme-switch]').forEach((input) => { input.checked = theme === 'dark'; });
    document.querySelectorAll('[data-theme-system]').forEach((input) => { input.checked = preference === 'system'; });
    document.querySelectorAll('[data-theme-state]').forEach((label) => { label.textContent = theme === 'dark' ? 'Dark' : 'Light'; });
    window.dispatchEvent(new CustomEvent('bagoliya:theme-changed', { detail: { preference, theme } }));
  }
  function setPreference(value) {
    if (!options.includes(value)) return;
    preference = value;
    try { localStorage.setItem(key, value); } catch { /* The current page can still change appearance. */ }
    apply();
  }
  function bindSwitch(input) {
    if (boundSwitches.has(input)) return;
    boundSwitches.add(input);
    const automatic = input.hasAttribute('data-theme-system');
    input.checked = automatic ? preference === 'system' : getTheme() === 'dark';
    input.addEventListener('change', () => {
      if (automatic) setPreference(input.checked ? 'system' : getTheme());
      else setPreference(input.checked ? 'dark' : 'light');
    });
  }
  function discover(root) {
    if (!(root instanceof Element || root instanceof Document)) return;
    if (root.matches?.('input[data-theme-switch], input[data-theme-system]')) bindSwitch(root);
    root.querySelectorAll('input[data-theme-switch], input[data-theme-system]').forEach(bindSwitch);
  }
  window.BagoliyaTheme = Object.freeze({ getPreference: () => preference, getTheme, setPreference });
  apply();
  device.addEventListener('change', () => { if (preference === 'system') apply(); });
  window.addEventListener('storage', (event) => {
    if (event.key !== key && event.key !== null) return;
    preference = options.includes(event.newValue) ? event.newValue : 'system';
    apply();
  });
  new MutationObserver((records) => records.forEach((record) => record.addedNodes.forEach(discover))).observe(document.documentElement, { childList: true, subtree: true });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => discover(document), { once: true });
  else discover(document);
})();
