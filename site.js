/* Progressive enhancement: the site stays readable without JavaScript. */
(() => {
  'use strict';

  document.querySelectorAll('#year').forEach((year) => {
    year.textContent = new Date().getFullYear();
  });

  const motionImages = [...document.querySelectorAll('img[data-motion-src], video[data-motion-video]')];
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let preference;
  try { preference = localStorage.getItem('skows-preview-motion'); } catch { /* Storage can be disabled. */ }
  let motionEnabled = preference === 'play' || (preference !== 'pause' && !reducedMotion.matches && !navigator.connection?.saveData);
  let viewerOpen = false;
  let motionIcon;
  let motionLabel;

  function refreshMotion() {
    for (const el of motionImages) {
      const play = motionEnabled && el.dataset.visible === 'true' && !document.hidden && !viewerOpen;
      if (el.tagName === 'VIDEO') {
        // Videos keep their poster until they first play; after that they pause on the current frame.
        if (play) { if (el.preload === 'none') el.preload = 'auto'; el.play().catch(() => {}); } else el.pause();
        continue;
      }
      const source = play ? el.dataset.motionSrc : el.dataset.poster;
      if (el.getAttribute('src') !== source) el.src = source;
    }
    if (motionIcon) motionIcon.textContent = motionEnabled ? '❚❚' : '▶';
    if (motionLabel) motionLabel.textContent = motionEnabled ? 'Pause clips' : 'Play clips';
  }

  if (motionImages.length) {
    for (const img of motionImages) if (img.tagName === 'IMG') img.dataset.poster = img.getAttribute('src');
    const controls = document.createElement('div');
    controls.className = 'motion-controls';
    const motionButton = document.createElement('button');
    motionButton.type = 'button';
    motionButton.className = 'motion-toggle';
    motionIcon = document.createElement('span');
    motionIcon.setAttribute('aria-hidden', 'true');
    motionLabel = document.createElement('span');
    motionButton.append(motionIcon, motionLabel);
    motionButton.addEventListener('click', () => {
      motionEnabled = !motionEnabled;
      try { localStorage.setItem('skows-preview-motion', motionEnabled ? 'play' : 'pause'); } catch { /* Optional preference. */ }
      refreshMotion();
    });
    controls.append(motionButton);
    const header = document.querySelector('.header-inner');
    (header || document.body).append(controls);
    if ('IntersectionObserver' in window) {
      const observer = new IntersectionObserver((entries) => {
        for (const entry of entries) entry.target.dataset.visible = String(entry.isIntersecting);
        refreshMotion();
      }, { threshold: 0.08 });
      motionImages.forEach((img) => observer.observe(img));
    } else {
      motionImages.forEach((img) => { img.dataset.visible = 'true'; });
    }
    reducedMotion.addEventListener('change', (event) => {
      if (event.matches) motionEnabled = false;
      refreshMotion();
    });
    document.addEventListener('visibilitychange', refreshMotion);
    refreshMotion();
  }

  // Carousels scroll natively; the arrow buttons move one slide at a time.
  document.querySelectorAll('[data-carousel]').forEach((carousel) => {
    const track = carousel.querySelector('.carousel-track');
    const controls = carousel.querySelector('.carousel-controls');
    const buttons = [...controls.querySelectorAll('.carousel-btn')];
    const [previous, next] = buttons;
    function syncControls() {
      const end = track.scrollWidth - track.clientWidth;
      controls.hidden = end <= 1;
      previous.disabled = track.scrollLeft <= 1;
      next.disabled = track.scrollLeft >= end - 1;
    }
    track.addEventListener('scroll', syncControls, { passive: true });
    window.addEventListener('resize', syncControls);
    syncControls();
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const starts = [...track.querySelectorAll('.slide')].map((slide) => slide.offsetLeft - track.offsetLeft);
        const now = track.scrollLeft;
        const target = Number(button.dataset.dir) > 0
          ? starts.find((x) => x > now + 4) ?? track.scrollWidth
          : [...starts].reverse().find((x) => x < now - 4) ?? 0;
        track.scrollTo({ left: target, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      });
    });
  });

  // Native dialogs provide keyboard focus containment, Escape, and a readable still.
  const zoomImages = [...document.querySelectorAll('.gallery-media img, .case-image img, .case-cover img, .chart-figure img')];
  if (zoomImages.length && typeof HTMLDialogElement !== 'undefined') {
    const dialog = document.createElement('dialog');
    dialog.className = 'image-viewer';
    dialog.setAttribute('aria-label', 'Expanded screenshot');
    const bar = document.createElement('div');
    bar.className = 'image-viewer-head';
    const title = document.createElement('span');
    title.textContent = 'Screenshot';
    const close = document.createElement('button');
    close.className = 'image-viewer-close';
    close.type = 'button';
    close.textContent = 'Close ×';
    close.autofocus = true;
    bar.append(title, close);
    const figure = document.createElement('figure');
    const expanded = document.createElement('img');
    const caption = document.createElement('figcaption');
    figure.append(expanded, caption);
    dialog.append(bar, figure);
    document.body.append(dialog);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    let opener;
    dialog.addEventListener('close', () => {
      viewerOpen = false;
      refreshMotion();
      opener?.focus({ preventScroll: true });
    });
    for (const img of zoomImages) {
      if (img.closest('a, button')) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'image-zoom';
      button.setAttribute('aria-label', `Enlarge image: ${img.alt}`);
      img.before(button);
      button.append(img);
      button.addEventListener('click', () => {
        opener = button;
        expanded.src = img.dataset.poster || img.getAttribute('src');
        expanded.alt = img.alt;
        caption.textContent = img.closest('figure')?.querySelector('figcaption')?.textContent || img.alt;
        viewerOpen = true;
        refreshMotion();
        dialog.showModal();
      });
    }
  }
})();
