/**
 * Scroll-in effects. The first time an element with `data-reveal` (fade up)
 * or `data-draw` (lines, highlighter, ink strokes) comes into view it gets
 * `.is-visible`; CSS in globals.css does the animating. Numbers with
 * `data-count="7"` inside a visible element count up to their value.
 * Without JavaScript, or with reduced motion, everything is simply shown.
 */
const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const els = document.querySelectorAll<HTMLElement>('[data-reveal], [data-draw]');

function countUp(root: HTMLElement) {
  const targets = root.matches('[data-count]')
    ? [root]
    : [...root.querySelectorAll<HTMLElement>('[data-count]')];
  for (const el of targets) {
    if (el.dataset.counted) continue;
    el.dataset.counted = 'true';
    const to = Number(el.dataset.count);
    if (reduced || !Number.isFinite(to) || to === 0) continue;
    const start = performance.now();
    const duration = 1100;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - (1 - t) ** 4;
      el.textContent = String(Math.round(to * eased));
      if (t < 1) requestAnimationFrame(tick);
    };
    el.textContent = '0';
    requestAnimationFrame(tick);
  }
}

function show(el: HTMLElement) {
  el.classList.add('is-visible');
  countUp(el);
}

if (!('IntersectionObserver' in window)) {
  for (const el of els) show(el);
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        show(entry.target as HTMLElement);
        io.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -8% 0px', threshold: 0.05 },
  );
  for (const el of els) io.observe(el);
}
