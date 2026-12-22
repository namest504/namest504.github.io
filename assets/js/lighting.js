(() => {
  const scene = document.querySelector('.intro-frame');
  const figure = scene.querySelector('.relief');
  const canvas = figure.querySelector('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  // The atlas has eight lights clockwise from the right, then one over the lens.
  const atlas = new Image();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const rest = -Math.SQRT1_2;
  let x = rest,
    y = rest,
    targetX = rest,
    targetY = rest;
  let size = 0,
    frame = 0,
    last = 0,
    falloff;

  function layer(index, weight) {
    if (weight <= 0) return;
    ctx.globalAlpha = weight;
    ctx.drawImage(atlas, (index % 3) * size, Math.floor(index / 3) * size, size, size, 0, 0, size, size);
  }

  function paint(time) {
    frame = 0;
    const elapsed = last ? Math.min(time - last, 64) : 16;
    const follow = reduced.matches ? 1 : 1 - Math.exp(-elapsed / 70);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    if (Math.hypot(targetX - x, targetY - y) > 0.002) {
      last = time;
      frame = requestAnimationFrame(paint);
    } else {
      last = 0;
      x = targetX;
      y = targetY;
    }

    const angle = ((Math.atan2(y, x) * 4) / Math.PI + 8) % 8;
    const a = Math.floor(angle);
    const mix = angle - a;
    const radius = Math.min(1, Math.hypot(x, y));
    ctx.clearRect(0, 0, size, size);
    ctx.globalCompositeOperation = 'lighter';
    layer(a, radius * (1 - mix));
    layer((a + 1) % 8, radius * mix);
    layer(8, 1 - radius);
    ctx.globalAlpha = 1;
    // Attenuate the unlit side without painting the light over the openings.
    const cx = size * (0.5 + x * 0.35);
    const cy = size * (0.5 + y * 0.35);
    ctx.globalCompositeOperation = 'source-atop';
    ctx.setTransform(1, 0, 0, 1, cx, cy);
    ctx.fillStyle = falloff;
    ctx.fillRect(-cx, -cy, size, size);
    ctx.resetTransform();
    figure.style.setProperty('--light-x', x);
    figure.style.setProperty('--light-y', y);
  }

  function schedule() {
    if (size && !frame) frame = requestAnimationFrame(paint);
  }
  function point(event) {
    if (!event.isPrimary) return;
    const rect = figure.getBoundingClientRect();
    const dx = event.clientX - rect.left - rect.width / 2;
    const dy = event.clientY - rect.top - rect.height / 2;
    const distance = Math.max(rect.width * 0.49, Math.hypot(dx, dy));
    targetX = dx / distance;
    targetY = dy / distance;
    schedule();
  }
  function release() {
    targetX = targetY = rest;
    schedule();
  }
  scene.addEventListener('pointermove', point, { passive: true });
  scene.addEventListener('pointerdown', point, { passive: true });
  scene.addEventListener('pointerleave', (event) => {
    if (event.pointerType !== 'touch') release();
  });
  scene.addEventListener('pointercancel', release);
  window.addEventListener('blur', release);

  // Keep the first render visible until all angles are available. Deep links need no atlas.
  const observer = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    observer.disconnect();
    atlas.onload = () => {
      size = atlas.naturalWidth / 3;
      canvas.width = canvas.height = size;
      falloff = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 0.92);
      falloff.addColorStop(0.3, 'rgba(5, 15, 41, 0)');
      falloff.addColorStop(1, 'rgba(5, 15, 41, .25)');
      paint(performance.now());
      figure.classList.add('lit');
    };
    atlas.src = figure.clientWidth * devicePixelRatio <= 720 ? canvas.dataset.small : canvas.dataset.full;
  });
  observer.observe(figure);
})();
