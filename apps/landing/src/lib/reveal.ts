/**
 * Scroll reveals: elements with `data-reveal` fade up the first time they come
 * into view. CSS does the animation (globals.css); this only adds the class.
 * Without JavaScript, or with reduced motion, everything is simply visible.
 */
const els = document.querySelectorAll<HTMLElement>('[data-reveal]');

if (!('IntersectionObserver' in window)) {
  for (const el of els) el.classList.add('is-visible');
} else {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.add('is-visible');
        io.unobserve(entry.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
  );
  for (const el of els) io.observe(el);
}
