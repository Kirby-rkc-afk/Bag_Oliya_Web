// Small interaction effects. CSS owns entrances; these helpers follow real actions.
const closingDialogs = new WeakMap();
const feedbackAnimations = new WeakMap();
const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

export function pulseFeedback(element) {
  if (!(element instanceof HTMLElement)) return;
  feedbackAnimations.get(element)?.cancel();
  if (reduceMotion() || typeof element.animate !== 'function') return;
  const animation = element.animate([
    { transform: 'scale(1)' },
    { transform: 'scale(1.18)', offset: 0.42 },
    { transform: 'scale(1)' },
  ], { duration: 300, easing: 'cubic-bezier(.2,.8,.2,1)' });
  feedbackAnimations.set(element, animation);
  animation.finished.catch(() => {}).finally(() => {
    if (feedbackAnimations.get(element) === animation) feedbackAnimations.delete(element);
  });
}

export function closeWithMotion(dialog) {
  if (!(dialog instanceof HTMLDialogElement) || !dialog.open) return Promise.resolve();
  if (closingDialogs.has(dialog)) return closingDialogs.get(dialog);
  if (reduceMotion() || typeof dialog.animate !== 'function') {
    dialog.close();
    return Promise.resolve();
  }
  // Capture an interrupted entrance rather than jumping to its final frame.
  const current = getComputedStyle(dialog);
  const drawer = dialog.classList.contains('drawer');
  dialog.dataset.closing = 'true';
  const animation = dialog.animate([
    { opacity: current.opacity, transform: current.transform },
    { opacity: drawer ? 0.8 : 0, transform: drawer ? 'translateX(100%)' : 'translateY(6px) scale(.985)' },
  ], { duration: drawer ? 180 : 140, easing: 'cubic-bezier(.4,0,1,1)', fill: 'forwards' });
  const finished = animation.finished.catch(() => {}).then(() => {
    if (dialog.open) dialog.close();
  }).finally(() => {
    animation.cancel();
    delete dialog.dataset.closing;
    closingDialogs.delete(dialog);
  });
  closingDialogs.set(dialog, finished);
  return finished;
}
