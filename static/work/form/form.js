import { products, finishes, amount } from './products.js';
// span: left and right edge of the product in its photo (%), so a new finish sweeps across the product only
// near: point the camera moves toward (% of the photo)
const pieces = {
  arc: {
    ...products.arc,
    size: 'W 760 D 900 H 720 mm',
    span: [21, 76],
    near: [48, 73],
    macro: '벤딩 오크 프레임과 가로대가 만나는 부분',
    rows: (f) => [
      ['구조', '반원으로 굽힌 오크 프레임 2개'],
      ['결합', '둥근 가로대 관통 맞춤'],
      ['시트', `${f.felt} 울 펠트, 좌면 높이 360 mm`],
    ],
  },
  disc: {
    ...products.disc,
    size: 'Ø 900 H 370 mm',
    span: [26, 74],
    near: [31, 64],
    macro: '둥글린 상판 모서리와 반원 다리',
    rows: () => [
      ['구조', '원형 상판과 반원 다리 2장'],
      ['결합', '다리 십자 맞춤'],
      ['상판', '오크 집성, 두께 50 mm'],
    ],
  },
  grid: {
    ...products.grid,
    size: 'W 1200 D 320 H 780 mm',
    span: [26, 74],
    near: [71, 46],
    macro: '가로대와 세로대가 엇갈린 모서리',
    rows: () => [
      ['구조', '가로 3칸, 세로 2칸'],
      ['결합', '십자 반턱 맞춤'],
      ['수납', '오른쪽 아래 1칸 도어'],
    ],
  },
  dome: {
    ...products.dome,
    size: 'Ø 420 H 900 mm',
    span: [38, 62],
    near: [50, 27],
    macro: '나무를 돌려 깎은 갓과 꼭지',
    rows: () => [
      ['구조', '반구 갓, 원형 받침'],
      ['결합', '기둥이 갓 중심을 관통'],
      ['광원', 'LED 2700 K'],
    ],
  },
};

const keys = Object.keys(pieces);
const chosen = Object.fromEntries(keys.map((k) => [k, 'oak']));
let piece = 'arc';

const $ = (s) => document.querySelector(s);
const form = $('.bar');
const stage = $('.stage');
const camera = $('.camera');
const track = $('.track');
const macro = $('.macro');
const act = $('.act');
const status = $('[role=status]');
const frames = [...document.querySelectorAll('.frame')];
const drawings = [...document.querySelectorAll('.lineup button')];
const cells = [...document.querySelectorAll('.spec dl div')];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const css = getComputedStyle(document.documentElement);
const easeOut = css.getPropertyValue('--ease-out');
const easeInOut = css.getPropertyValue('--ease-in-out');

const latest = new WeakMap();
async function wipe(holder, src, alt, [from, to], back = false) {
  latest.set(holder, src);
  const next = new Image(1536, 1024);
  next.src = src;
  next.alt = alt;
  next.draggable = false;
  await next.decode();
  if (latest.get(holder) !== src) return;
  const old = [...holder.children];
  holder.append(next);
  const hidden = back ? `inset(0 0 0 ${to}%)` : `inset(0 ${100 - from}% 0 0)`;
  const shown = back ? `inset(0 0 0 ${from}%)` : `inset(0 ${100 - to}% 0 0)`;
  const motion = calm.matches
    ? next.animate({ opacity: [0, 1] }, 150)
    : next.animate({ clipPath: [hidden, shown] }, { duration: 950, easing: easeInOut });
  await motion.finished;
  old.forEach((img) => img.remove());
}

function write(el, text, delay = 0) {
  if (el.textContent === text) return;
  el.textContent = text;
  if (calm.matches) return;
  el.animate(
    { opacity: [0, 1], transform: ['translateY(0.7em)', 'none'] },
    { duration: 520, delay, easing: easeOut, fill: 'backwards' },
  );
}

function describe() {
  const p = pieces[piece];
  const f = finishes[chosen[piece]];
  write($('[data-text=ko]'), p.ko);
  write($('[data-text=size]'), p.size, 40);
  write($('[data-text=name]'), p.name);
  [['크기', p.size], ...p.rows(f), ['마감', f.coat]].forEach(([term, value], i) => {
    write(cells[i].querySelector('dt span'), term, i * 40);
    write(cells[i].querySelector('dd span'), value, i * 40);
  });
  $('#unit-price').value = amount(piece);
  status.textContent = `${p.name} ${p.ko}, ${f.ko} 마감`;
}

function showMacro(back) {
  const f = chosen[piece];
  macro.dataset.piece = piece;
  wipe(
    macro,
    `${piece}-${f}-detail.webp`,
    `${pieces[piece].name}의 ${pieces[piece].macro}, ${finishes[f].ko} 마감`,
    [0, 100],
    back,
  );
}

function choosePiece(next) {
  camera.style.setProperty('--dx', '0px');
  if (next === piece) return;
  const step = keys.indexOf(next) - keys.indexOf(piece);
  const time = 1250 + (Math.abs(step) - 1) * 260;
  piece = next;
  camera.style.setProperty('--i', keys.indexOf(piece));
  camera.style.setProperty('--dolly', `${time}ms`);
  camera.style.setProperty('--wait', `${time * 0.42}ms`);
  frames.forEach((el) => {
    const on = el.dataset.piece === piece;
    el.classList.toggle('on', on);
    el.setAttribute('aria-hidden', !on);
  });
  drawings.forEach((el) => el.setAttribute('aria-pressed', el.dataset.piece === piece));
  form.elements.piece.value = piece;
  form.elements.finish.value = chosen[piece];
  showMacro(step > 0);
  describe();
  move();
}

function chooseFinish(next) {
  chosen[piece] = next;
  const p = pieces[piece];
  const frame = frames[keys.indexOf(piece)];
  const label = form.querySelector(`[value=${piece}]`).parentElement;
  [frame, label, drawings[keys.indexOf(piece)]].forEach((el) => (el.dataset.finish = next));
  wipe(
    frame.querySelector('.photo'),
    `${piece}-${next}.webp`,
    `${p.name} ${p.ko}, ${finishes[next].ko} 마감`,
    p.span,
  );
  showMacro(false);
  describe();
}

form.addEventListener('change', ({ target }) =>
  target.name === 'piece' ? choosePiece(target.value) : chooseFinish(target.value),
);
drawings.forEach((el) => el.addEventListener('click', () => choosePiece(el.dataset.piece)));

// fetch the other finishes when a pointer or focus reaches the swatches
const warmed = new Set();
const warm = () => {
  if (warmed.has(piece)) return;
  warmed.add(piece);
  Object.keys(finishes).forEach((f) => {
    new Image().src = `${piece}-${f}.webp`;
  });
};
$('.finishes').addEventListener('pointerover', warm);
$('.finishes').addEventListener('focusin', warm);

// scroll moves the camera into the joint, then the close-up takes over
const clamp = (v) => Math.min(1, Math.max(0, v));
let progress = 0;
function move() {
  progress = clamp(scrollY / (act.offsetHeight - stage.offsetHeight));
  const fade = clamp((progress - 0.3) / 0.28);
  macro.style.opacity = fade;
  macro.style.visibility = fade ? 'visible' : 'hidden';
  camera.style.visibility = fade === 1 ? 'hidden' : 'visible';
  if (calm.matches) return;
  const [x, y] = pieces[piece].near;
  const width = track.offsetWidth;
  const height = track.offsetHeight;
  const ox = (stage.clientWidth - width) / 2 + (width * x) / 100;
  const oy = track.offsetTop + (height * y) / 100;
  const push = clamp(progress / 0.62);
  camera.style.transformOrigin = `${ox}px ${oy}px`;
  camera.style.transform = `scale(${1 + push * push * 2.4})`;
  macro.style.transform = `scale(${1 + progress * 0.08})`;
}
let queued = false;
addEventListener(
  'scroll',
  () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      move();
    });
  },
  { passive: true },
);
// frame width changes with the window, so the room must not glide on resize
let settle = 0;
addEventListener('resize', () => {
  track.style.transition = 'none';
  clearTimeout(settle);
  settle = setTimeout(() => (track.style.transition = ''), 100);
  move();
});
const options = new URLSearchParams(location.search);
const requestedPiece = options.get('piece');
const requestedFinish = options.get('finish');
if (Object.hasOwn(products, requestedPiece)) choosePiece(requestedPiece);
if (Object.hasOwn(finishes, requestedFinish) && requestedFinish !== chosen[piece]) {
  form.elements.finish.value = requestedFinish;
  chooseFinish(requestedFinish);
}
$('#unit-price').value = amount(piece);
window.addEventListener('pageshow', () => {
  form.elements.piece.value = piece;
  form.elements.finish.value = chosen[piece];
});
move();

// drag the room sideways
let grab = null;
stage.addEventListener('pointerdown', (e) => {
  if (e.button || progress > 0.3) return;
  const width = track.offsetWidth;
  const at = new DOMMatrix(getComputedStyle(track).transform).m41 + keys.indexOf(piece) * width;
  grab = { id: e.pointerId, x: e.clientX, at, dx: at, width, time: e.timeStamp };
});
stage.addEventListener('pointermove', (e) => {
  if (e.pointerId !== grab?.id) return;
  const moved = e.clientX - grab.x;
  if (!stage.classList.contains('drag')) {
    if (Math.abs(moved) < 6) return;
    stage.setPointerCapture(e.pointerId);
    stage.classList.add('drag');
  }
  const i = keys.indexOf(piece);
  const beyond = (i === 0 && moved > 0) || (i === keys.length - 1 && moved < 0);
  grab.dx = grab.at + moved * (beyond ? 0.25 : 1);
  camera.style.setProperty('--dx', `${grab.dx}px`);
});
const release = (e) => {
  if (e.pointerId !== grab?.id) return;
  const { x, time } = grab;
  grab = null;
  if (!stage.classList.contains('drag')) return;
  stage.classList.remove('drag');
  const moved = e.clientX - x;
  const fast = Math.abs(moved) / (e.timeStamp - time) > 0.4;
  const turn = e.type === 'pointerup' && (fast || Math.abs(moved) > stage.clientWidth * 0.22);
  const i = keys.indexOf(piece) - (turn ? Math.sign(moved) : 0);
  track.offsetWidth; // apply the end of the drag before the transition starts
  choosePiece(keys[Math.min(keys.length - 1, Math.max(0, i))]);
};
stage.addEventListener('pointerup', release);
stage.addEventListener('pointercancel', release);
