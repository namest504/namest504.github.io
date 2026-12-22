'use strict';
// Each chapter is a function of time so that reversing a scroll retraces the same motion.
function makeSequence() {
  const root = $('main'),
    lens = $('#optics'),
    canvas = lens.querySelector('canvas'),
    scene = lens.querySelector('img');
  const ctx = canvas.getContext('2d'),
    caption = $('.intro-type'),
    gallery = $('#gallery');
  const title = $('#opening'),
    advance = $('#replay'),
    bar = $('.scrub');
  const glass = new Image();
  glass.src = 'optic.webp?v=cherry';
  let view;
  const plates = [...films.map(([src]) => src), ...studio.map(({ src }) => src)].map((src) =>
    add('#panels', 'div', 'panel', `<img src="${src}.webp" alt="">`),
  );
  const tau = Math.PI * 2;
  const mix = (a, b, p) => a + (b - a) * p;
  function circle(r) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, tau);
    ctx.clip();
  }
  // Match the first shot's opening frame, so the lens can dissolve over an identical picture.
  function measure(w, h, pixel) {
    const art = shots[0].art,
      zoom = 1.095;
    const cover = Math.max(w / scene.naturalWidth, h / scene.naturalHeight);
    const width = scene.naturalWidth * cover,
      height = scene.naturalHeight * cover;
    const [fx, fy] = getComputedStyle(art)
      .objectPosition.split(' ')
      .map((v) => parseFloat(v) / 100);
    // 66% 42% is the transform origin of .screen img.
    view = {
      w,
      h,
      pixel,
      bleed: -canvas.offsetLeft,
      dark: getComputedStyle(lens).backgroundColor,
      width: width * zoom,
      height: height * zoom,
      left: mix(0.66 * w, (w - width) * fx, zoom),
      top: mix(0.42 * h, (h - height) * fy, zoom),
    };
    scene.style.width = `${view.width}px`;
    scene.style.height = `${view.height}px`;
    canvas.width = Math.round((w + 2 * view.bleed) * pixel);
    canvas.height = Math.round((h + 2 * view.bleed) * pixel);
  }
  function optic(s) {
    const w = root.clientWidth,
      h = root.clientHeight,
      small = w / h < 0.8;
    const pixel = Math.min(devicePixelRatio, 2);
    if (view?.w !== w || view.h !== h || view.pixel !== pixel) measure(w, h, pixel);
    const center = smooth((s - 1.05) / 2.3),
      iris = smooth((s - 1.7) / 1.6),
      burst = smooth((s - 2.3) / 2.25);
    const x = mix(small ? 0.5 : 0.736, 0.5, center) * w,
      y = mix(small ? 0.35 : 0.5, 0.5, center) * h;
    const origin = small ? Math.min(w * 0.85, h * 0.51) : Math.min(w * 0.47, h * 0.92);
    const startD = origin * (0.93 + 0.1 * s) + center * Math.min(w, h) * 0.21;
    const d = startD * Math.pow((Math.hypot(w, h) * 4) / startD, burst);
    const radius = d * (0.17 + 0.007 * iris);
    const leave = smooth((s - 1.05) / 1.12);
    caption.style.transform = `translate3d(${small ? 0 : -12 * leave}%,${-50 - 32 * leave}%,0) scale(${1 + 0.085 * leave})`;
    caption.style.opacity = 1 - leave;
    lens.style.opacity = 1 - smooth((s - 4.12) / 0.87);

    // The distant scene reaches its final size while the nearby lens is still rushing past.
    const left = Math.min(radius, x),
      right = Math.min(radius, w - x);
    const top = Math.min(radius, y),
      bottom = Math.min(radius, h - y);
    const settle = smooth((s - 1.9) / 1.85);
    const scale = Math.max(mix(0.42, 1, settle), (left + right) / view.width, (top + bottom) / view.height);
    const pan = smooth((s - 2.4) / 1.65);
    const width = view.width * scale,
      height = view.height * scale;
    // The portrait opening is narrower than the dancer, so it drifts up toward her face.
    const eye = small ? mix(0.4, 0.29, settle) : 0.4;
    const px = Math.max(right - width, Math.min(-left, mix(-width * 0.69, view.left - x, pan)));
    const py = Math.max(bottom - height, Math.min(-top, mix(-height * eye, view.top - y, pan)));
    scene.style.transform = `translate3d(${x + px}px,${y + py}px,0) scale(${scale})`;
    scene.style.opacity = smooth((s - 0.45) / 1.5);

    const passed = radius * 0.8 > Math.hypot(w, h) / 2;
    canvas.style.visibility = passed ? 'hidden' : 'inherit';
    if (passed) return;
    // Only the lens leaves focus as it comes near; the scene behind stays sharp.
    const blur = Math.min(d * 0.006, Math.min(w, h) * 0.026, view.bleed / 2.6) * smooth((s - 2.5) / 1.4);
    canvas.style.filter = blur > 0.05 ? `blur(${blur}px)` : 'none';
    ctx.setTransform(pixel, 0, 0, pixel, 0, 0);
    ctx.fillStyle = view.dark;
    ctx.fillRect(0, 0, w + 2 * view.bleed, h + 2 * view.bleed);
    ctx.save();
    ctx.translate(x + view.bleed, y + view.bleed);
    function ring(f, angle) {
      ctx.save();
      circle(d * f);
      ctx.rotate(angle);
      ctx.drawImage(glass, -d * 0.5, -d * 0.5, d, d);
      ctx.restore();
    }
    const focus = smooth((s - 0.27) / 2.75);
    ring(0.5, -0.19 + focus * 1.03 + 0.09 * s);
    ring(0.438, 0.15 - focus * 0.91 - s * 0.065);
    ring(0.381, focus * 0.37 + s * 0.14);
    // The blade opening in optic.webp is centered at (508, 503), with radii 165 × 171.
    // Normalize just the blades so the opening stays concentric as they rotate.
    ctx.save();
    circle(d * 0.251);
    ctx.rotate(-focus * 1.42 - 0.05 * s);
    ctx.drawImage(glass, 178, 161, 660, 684, -d * 0.33, -d * 0.33, d * 0.66, d * 0.66);
    ctx.restore();
    // Sweep a glint along the rim.
    const light = ctx.createConicGradient(s * 1.54 - 1, 0, 0);
    light.addColorStop(0, 'transparent');
    light.addColorStop(0.085, 'rgba(244,222,235,.82)');
    light.addColorStop(0.19, 'transparent');
    light.addColorStop(1, 'transparent');
    ctx.strokeStyle = light;
    ctx.lineWidth = Math.max(1, d * 0.0023);
    ctx.beginPath();
    ctx.arc(0, 0, d * 0.469, 0, tau);
    ctx.stroke();
    // Cut past the irregular blade tips and leave only the soft shadow they cast into the opening.
    const shade = ctx.createRadialGradient(0, 0, radius * 0.8, 0, 0, radius);
    shade.addColorStop(0, 'rgba(0,0,0,0)');
    shade.addColorStop(0.6, 'rgba(0,0,0,.09)');
    shade.addColorStop(1, 'rgba(0,0,0,.36)');
    circle(radius);
    ctx.globalCompositeOperation = 'copy';
    ctx.fillStyle = shade;
    ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
    ctx.restore();
  }
  function galleryFlight(s) {
    const mobile = root.clientWidth / root.clientHeight < 0.8;
    const unfurl = smooth(s / 1.36),
      turn = smooth((s - 0.38) / 2.7),
      fan = smooth((s - 1.35) / 1.63),
      close = smooth((s - 3.7) / 1.3);
    gallery.style.opacity = smooth(s / 0.32) * (1 - close);
    gallery.style.backgroundColor = 'var(--color-sheet)';
    const focus = 2 + turn;
    plates.forEach((p, i) => {
      const diff = i - focus;
      const angle = (i / plates.length) * tau + 0.65 + (1 - fan) * 0.83 + close * 0.9;
      const radial = (i % 2 ? 1 : 0.87) * (1 + close * 1.25);
      const x = mix(diff * (mobile ? 63 : 35) * unfurl, Math.cos(angle) * radial * (mobile ? 61 : 45), fan);
      const y = mix(-3 + Math.abs(diff) * 3 * unfurl, Math.sin(angle) * radial * (mobile ? 39 : 48), fan);
      const z = mix(-Math.abs(diff) * 15 * unfurl, -10 - 6 * Math.cos(angle), fan);
      const zoom = mix(mobile ? 3.9 : 3.15, 1, unfurl) * (1 - fan * 0.32);
      const rotY = mix(-diff * 21 * unfurl, Math.cos(angle) * -26, fan);
      const rotZ = mix(-4 * Math.sin(Math.PI * unfurl), 11 * Math.cos(angle), fan);
      p.style.opacity = i === 2 ? 1 : smooth((s - 0.38 - 0.045 * Math.abs(i - 2)) / 0.7);
      p.style.transform = `translate(-50%,-50%) translate3d(${x}vw,${y}vh,${z}vw) rotateY(${rotY}deg) rotateZ(${rotZ}deg) scale(${zoom})`;
      p.firstChild.style.transform = `scale(${1.09 + 0.09 * Math.sin(angle + s)})`;
    });
    title.style.opacity = smooth((s - 2.2) / 0.72) * (1 - smooth((s - 3.78) / 0.78));
    title.style.transform = `scale(${0.55 + 0.45 * fan + 0.4 * close})`;
  }
  function paint(t) {
    const intro = t < 5,
      bridge = t >= 17 && t < 22;
    root.classList.toggle('intro', intro);
    root.classList.toggle('bridge', bridge);
    bar.style.transform = `scaleX(${t / 34})`;
    advance.hidden = !intro || t >= 4.12;
    if (!advance.hidden) advance.style.opacity = 1 - smooth((t - 3.7) / 0.42);
    lens.style.display = intro ? 'block' : 'none';
    gallery.style.display = bridge ? 'block' : 'none';
    if (intro) {
      render(0, -1, 0);
      optic(t);
    } else if (bridge) {
      if (t < 19.95) render(2, 1, 4);
      else render(3, -1, 0);
      galleryFlight(t - 17);
    } else {
      const filmTime = t - (t < 17 ? 5 : 10),
        i = Math.min(5, Math.floor(filmTime / 4));
      render(i, i === 0 || i === 3 ? -1 : i - 1, filmTime - 4 * i);
    }
    if (intro || bridge) {
      film.inert = true;
      about.inert = true;
    } else {
      film.inert = t >= 22;
      about.inert = t < 22;
    }
  }
  return { paint, loaded: Promise.all([glass.decode(), scene.decode()]) };
}
