/** Confetti burst for rare big moments. Lazy-loaded; skipped under reduced motion. */
export async function celebrate(): Promise<void> {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const { default: confetti } = await import('canvas-confetti');
  const colors = ['#ffc83d', '#b8322a', '#1b1a17', '#f6f1e7'];
  void confetti({
    particleCount: 90,
    spread: 70,
    origin: { y: 0.65 },
    colors,
    disableForReducedMotion: true,
  });
  setTimeout(() => {
    void confetti({ particleCount: 50, angle: 60, spread: 55, origin: { x: 0 }, colors });
    void confetti({ particleCount: 50, angle: 120, spread: 55, origin: { x: 1 }, colors });
  }, 180);
}
