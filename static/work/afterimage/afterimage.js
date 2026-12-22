(() => {
  const art = document.querySelector('#art');
  const canvas = document.querySelector('canvas');
  const links = [...document.querySelectorAll('.paintings a')];
  const room = document.querySelector('#view-room');
  const home = document.querySelector('.hero-art');
  const viewer = home.querySelector('.viewer');
  const counter = document.querySelector('#number');
  const title = document.querySelector('#work-name');
  const captions = [
    art.alt,
    'A blue fishing boat beside a row of waterfront houses',
    'A white lighthouse above a rocky coastline',
    'A sailboat crossing the reflection of the setting sun',
  ];
  const previous = document.querySelector('#previous');
  const next = document.querySelector('#next');
  const expand = document.querySelector('#expand');
  const frame = document.querySelector('.frame');
  const status = document.querySelector('[role=status]');
  const controls = document.querySelector('.controls');
  const play = document.querySelector('#play');
  const waves = controls.querySelector('input');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  let active = -1;
  let playing = !calm.matches;
  let raf = 0;
  let last = 0;
  let elapsed = 0;
  let inView = true;
  let opener;

  function centerPrint() {
    frame.scrollLeft = (frame.scrollWidth - frame.clientWidth) / 2;
    frame.scrollTop = (frame.scrollHeight - frame.clientHeight) / 2;
  }

  function select(index) {
    if (index === active) return;
    active = index;
    links.forEach((link, i) => {
      if (i === active) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    });
    canvas.hidden = true;
    art.alt = captions[index];
    art.src = links[index].href;
    title.textContent = links[index].textContent.trim();
    frame.setAttribute('aria-label', `${title.textContent} · Enlarge painting`);
    counter.textContent = `${String(index + 1).padStart(2, '0')} / ${String(links.length).padStart(2, '0')}`;
    status.textContent = `${title.textContent}, ${index + 1} of ${links.length}`;
    centerPrint();
  }

  function show(index) {
    select((index + links.length) % links.length);
    history.replaceState(null, '', `#${links[active].dataset.scene}`);
  }

  function fromHash() {
    const index = links.findIndex((link) => link.dataset.scene === location.hash.slice(1));
    if (index >= 0 || active < 0) select(Math.max(0, index));
  }

  // Move the same canvas into the lightbox; its texture, wave strength and clock stay intact.
  function enlarge(trigger) {
    opener = trigger;
    const origin = trigger === expand ? frame : trigger;
    const startRect = origin.getBoundingClientRect();
    frame.removeAttribute('role');
    frame.removeAttribute('tabindex');
    frame.removeAttribute('aria-haspopup');
    room.append(viewer);
    expand.setAttribute('aria-expanded', 'true');
    expand.setAttribute('aria-label', 'Close enlarged view');
    room.showModal();
    expand.focus({ preventScroll: true });
    centerPrint();
    if (!calm.matches) {
      const end = frame.getBoundingClientRect();
      const dx = startRect.left + startRect.width / 2 - end.left - end.width / 2;
      const dy = startRect.top + startRect.height / 2 - end.top - end.height / 2;
      frame.animate(
        [
          { transform: `translate(${dx}px, ${dy}px) scale(${startRect.width / end.width})` },
          { transform: 'none' },
        ],
        { duration: 490, easing: 'cubic-bezier(.16,1,.3,1)' },
      );
    }
  }
  function enableFrame() {
    frame.setAttribute('role', 'button');
    frame.setAttribute('aria-haspopup', 'dialog');
    frame.tabIndex = 0;
  }
  enableFrame();
  room.addEventListener('close', () => {
    for (const animation of frame.getAnimations()) animation.cancel();
    home.append(viewer);
    enableFrame();
    expand.setAttribute('aria-expanded', 'false');
    expand.setAttribute('aria-label', 'Enlarge painting');
    opener.focus({ preventScroll: true });
  });
  room.addEventListener('click', (event) => {
    if (event.target === room) room.close();
  });

  for (const button of [previous, next, expand]) button.hidden = false;
  previous.onclick = () => show(active - 1);
  next.onclick = () => show(active + 1);
  expand.onclick = () => (room.open ? room.close() : enlarge(expand));
  links.forEach((link, index) => {
    link.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      show(index);
      enlarge(link);
    });
  });
  addEventListener('hashchange', fromHash);
  addEventListener('keydown', (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (!room.open && !inView) return;
    if (event.target === waves || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
    event.preventDefault();
    show(active + (event.key === 'ArrowLeft' ? -1 : 1));
    if (links.includes(event.target)) links[active].focus({ preventScroll: true });
  });

  let start;
  let swiped = false;
  frame.addEventListener('click', () => {
    if (!swiped && !room.open) enlarge(frame);
  });
  frame.addEventListener('keydown', (event) => {
    if (!room.open && ['Enter', ' '].includes(event.key)) {
      event.preventDefault();
      enlarge(frame);
    }
  });
  frame.addEventListener('pointerdown', (event) => {
    swiped = false;
    if (!event.isPrimary || event.button !== 0 || frame.scrollWidth > frame.clientWidth) return;
    start = event;
    frame.setPointerCapture(event.pointerId);
  });
  frame.addEventListener('pointercancel', () => {
    start = null;
  });
  frame.addEventListener('pointerup', (event) => {
    if (!start || event.pointerId !== start.pointerId) return;
    const dx = event.clientX - start.clientX;
    const dy = event.clientY - start.clientY;
    start = null;
    swiped = Math.hypot(dx, dy) > 10;
    if (Math.abs(dx) > Math.max(40, Math.abs(dy))) show(active + (dx < 0 ? 1 : -1));
  });

  // Navigation and enlargement work even when WebGL is unavailable.
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'low-power' });
  let time, strength, scene;
  function setup() {
    if (!gl) return;
    const program = gl.createProgram();
    for (const [type, source] of [
      [gl.VERTEX_SHADER, POSTER_VERT],
      [gl.FRAGMENT_SHADER, POSTER_FRAG],
    ]) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.error(gl.getProgramInfoLog(program));
      gl.deleteProgram(program);
      return;
    }
    gl.useProgram(program);
    time = gl.getUniformLocation(program, 'time');
    strength = gl.getUniformLocation(program, 'strength');
    scene = gl.getUniformLocation(program, 'scene');
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    controls.hidden = false;
    upload();
  }

  function upload() {
    if (controls.hidden || !art.complete || !art.naturalWidth || art.currentSrc !== links[active].href) return;
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, art);
    gl.uniform1i(scene, active);
    canvas.hidden = false;
    schedule();
  }

  function schedule() {
    if (!raf && inView && !canvas.hidden && !document.hidden) raf = requestAnimationFrame(draw);
  }

  function draw(now) {
    raf = 0;
    if (canvas.hidden) return;
    if (playing && last) elapsed += Math.min(0.08, (now - last) / 1000);
    last = now;
    gl.uniform1f(time, elapsed);
    gl.uniform1f(strength, waves.valueAsNumber / 50);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    if (playing && waves.valueAsNumber) schedule();
  }

  function setPlaying(on) {
    playing = on;
    play.classList.toggle('playing', on);
    play.querySelector('span').textContent = on ? 'Pause' : 'Play';
    last = 0;
    schedule();
  }

  art.addEventListener('load', upload);
  canvas.addEventListener('webglcontextlost', (event) => {
    event.preventDefault();
    canvas.hidden = controls.hidden = true;
  });
  canvas.addEventListener('webglcontextrestored', setup);
  play.onclick = () => setPlaying(!playing);
  waves.oninput = schedule;
  calm.onchange = () => setPlaying(!calm.matches);
  document.addEventListener('visibilitychange', schedule);
  fromHash();
  setPlaying(playing);
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    if (inView) schedule();
  }).observe(frame);
  if (gl) {
    new ResizeObserver(([entry]) => {
      const scale = Math.min(devicePixelRatio, 2, art.width ? 1536 / entry.contentRect.width : 1);
      canvas.width = Math.round(entry.contentRect.width * scale);
      canvas.height = Math.round(entry.contentRect.height * scale);
      gl.viewport(0, 0, canvas.width, canvas.height);
      schedule();
    }).observe(frame.querySelector('#print'));
    setup();
  }
})();
