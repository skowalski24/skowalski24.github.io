// Clips play only while they're on screen. With "reduce motion" on, they wait for a tap and moving pictures become stills.
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clips = document.querySelectorAll('video[data-play]');
if (still) {
  clips.forEach(v => { v.controls = true; });
  document.querySelectorAll('img[src*="art/"][src$=".webp"]').forEach(i => { i.src = i.src.replace('.webp', '.png'); });
} else {
  const see = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) e.target.play().catch(() => {}); else e.target.pause(); }), { rootMargin: '120px' });
  clips.forEach(v => see.observe(v));
}

// A trailer waits behind its cover until you press the button, and goes back to it when it's over.
document.querySelectorAll('.premiere').forEach(box => {
  const v = box.querySelector('video'), b = box.querySelector('.watch');
  const cover = () => { v.controls = false; b.hidden = false; };
  cover();
  b.addEventListener('click', () => { b.hidden = true; v.controls = true; v.focus({ preventScroll: true }); v.play().catch(() => {}); });
  v.addEventListener('ended', () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); v.load(); cover(); });
});
