'use strict';
const films = [
  ['tide', 'Red', 'Tide', '붉은 물결', '퍼포먼스 필름', '해변에서 붉은 옷자락을 펼치는 무용수'],
  ['dawn', 'First', 'Light', '첫 배', '다큐멘터리', '새벽 바다를 바라보는 어부'],
  ['kiln', 'Soft', 'Earth', '흙의 시간', '브랜드 필름', '물레 위에서 백자를 빚는 손'],
];
const studio = [
  {
    src: 'studio',
    name: 'Studio',
    label: '스튜디오',
    alt: '촬영 자료를 함께 살펴보는 필름룸 제작진',
    copy: '연출자와 촬영감독, 편집자가 첫 미팅부터 함께합니다. 촬영에 들어가기 전에 장면마다 어떤 빛과 소리가 필요한지 스토리보드에 적어 둡니다.',
  },
  {
    src: 'shoot',
    name: 'On set',
    label: '촬영',
    alt: '해변에서 붉은 옷을 입은 무용수를 따라가는 카메라',
    copy: '〈붉은 물결〉은 해 질 무렵에 찍었습니다. 무용수가 몸을 돌릴 때 옷자락이 바람을 타고 펼쳐지도록 파도가 빠지는 순간에 맞춰 촬영했습니다.',
  },
  {
    src: 'edit',
    name: 'Editing',
    label: '편집',
    alt: '편집실 모니터에 보이는 도예가의 손과 물레',
    copy: '〈흙의 시간〉에서는 물레가 돌아가는 소리에 맞춰 장면을 이었습니다. 흙을 누르는 손의 힘이 느껴지도록 손끝이 멈추는 순간까지 화면을 남겼습니다.',
  },
];
const $ = (s) => document.querySelector(s);
const film = $('#cinema'),
  about = $('#about');
const toggle = $('#toggle'),
  reduce = matchMedia('(prefers-reduced-motion: reduce)');
const num = (n) => String(n + 1).padStart(2, '0');
const add = (host, tag, cls, markup) => {
  const el = document.createElement(tag);
  el.className = cls;
  el.innerHTML = markup;
  $(host).append(el);
  return el;
};
const shots = films.map(([src, a, b, kr, type, alt], i) => {
  const image = add('.pictures', 'div', 'screen', `<img src="${src}.webp" alt="${alt}">`);
  const title = add(
    '.credits',
    'div',
    'credit',
    `<h1 lang="en"><span><b>${a}</b></span> <span><b>${b}</b></span></h1><p>${kr}<i></i>${type}</p>`,
  );
  const btn = add('.rail', 'button', 'frame', `<img src="${src}.webp" alt=""><em></em>`);
  btn.setAttribute('aria-label', kr);
  btn.dataset.goto = i;
  return {
    image,
    art: image.firstChild,
    title,
    words: title.querySelectorAll('b'),
    tag: title.lastChild,
    btn,
    bar: btn.lastChild,
  };
});
const chapters = studio.map(({ src, label, alt }, i) => {
  const image = add('.studio-photo', 'div', 'still', `<img src="${src}.webp" alt="${alt}">`);
  const btn = add('.chapters', 'button', '', `${label}<i></i>`);
  btn.dataset.goto = i + films.length;
  return { image, btn, bar: btn.lastChild };
});
const clamp = (x) => Math.max(0, Math.min(1, x));
const smooth = (x) => {
  x = clamp(x);
  return x * x * x * (10 + x * (6 * x - 15));
};
const ease = (x) => 1 - (1 - clamp(x)) ** 4;
const move = (el, x, y, scale = 1) => (el.style.transform = `translate3d(${x}%,${y}%,0) scale(${scale})`);
const photo = (wrap, x, y, s) => {
  move(wrap, x, y);
  move(wrap.firstChild, -x, -y, s);
};
const duration = 4,
  count = films.length + chapters.length;
let index = -1,
  previous = -1,
  frame = 0,
  running = false;
function choose(to, from) {
  const paper = to >= 3;
  const transferFocus = (paper ? film : about).contains(document.activeElement);
  film.inert = paper;
  about.inert = !paper;
  for (const [i, f] of shots.entries()) {
    const active = i === to;
    f.btn.setAttribute('aria-pressed', active);
    f.image.style.display = f.title.style.display = active || i === from ? 'block' : 'none';
    f.image.style.zIndex = active ? 1 : 0;
    f.title.setAttribute('aria-hidden', !active);
    f.image.setAttribute('aria-hidden', !active);
    f.bar.style.transform = 'scaleX(0)';
    if (!active) {
      photo(f.image, 0, 0, 1.06);
      f.title.style.opacity = 0;
    }
  }
  for (const [i, chapter] of chapters.entries()) {
    const active = i + films.length === to;
    chapter.btn.setAttribute('aria-pressed', active);
    chapter.bar.style.transform = 'scaleX(0)';
    chapter.image.style.display = active || i + films.length === from ? 'block' : 'none';
    chapter.image.style.zIndex = active ? 1 : 0;
    chapter.image.setAttribute('aria-hidden', !active);
    if (!active) photo(chapter.image, 0, 0, 1.05);
  }
  if (paper) {
    const i = to - films.length;
    $('#chapter-no').textContent = num(i);
    $('#chapter-name').textContent = studio[i].name;
    $('.studio-copy').textContent = studio[i].copy;
  } else $('#current').textContent = num(to);
  $('#status').textContent = paper ? studio[to - films.length].label : films[to][3];
  if (transferFocus) (paper ? about : film).querySelector('.jump').focus({ preventScroll: true });
  move(about, 0, paper ? 0 : 101);
  move(film, 0, paper ? -101 : 0);
  $('main').classList.toggle('about', paper);
}
function render(to, from, seconds) {
  if (index !== to || previous !== from) {
    index = to;
    previous = from;
    choose(to, from);
  }
  const paper = to >= 3;
  const time = reduce.matches ? duration : seconds;
  const flow = clamp(time / duration);
  const pan = reduce.matches ? 0 : flow;
  if (!paper) {
    const item = shots[to];
    const open = from < 0 ? 1 : smooth(time / 0.92);
    photo(item.image, 0, (1 - open) * 100, 1.095 - 0.08 * pan);
    if (from >= 0 && from < 3) {
      const old = shots[from];
      move(old.art, 0, -7 * open, 1.015 + open * 0.13);
      old.title.style.opacity = String(1 - smooth(time / 0.32));
    }
    const enter = from < 0 ? duration : time - 0.24;
    item.title.style.opacity = String(ease(enter / 0.7));
    item.words.forEach((w, i) => move(w, 0, 105 * (1 - ease((enter - 0.095 * i) / 0.86))));
    item.tag.style.opacity = String(ease((enter - 0.24) / 0.67));
    item.bar.style.transform = `scaleX(${flow})`;
  } else {
    const chapter = chapters[to - films.length];
    const open = from < 0 ? 1 : smooth(time / 0.88);
    photo(chapter.image, 0, 100 * (1 - open), 1.06 - 0.05 * pan);
    chapter.bar.style.transform = `scaleX(${flow})`;
    $('.studio-copy').style.opacity = String(open);
  }
}
const sequence = makeSequence();
const steps = [5, 9, 13, 22, 26, 30];
let position = 0,
  target = 0,
  last = 0,
  dragging = false,
  loaded = false;
function paint(second) {
  position = Math.max(0, Math.min(34, second));
  sequence.paint(position);
}
function request() {
  if (!frame) frame = requestAnimationFrame(tick);
}
function tick(now) {
  frame = 0;
  const dt = last ? Math.min(100, now - last) / 1000 : 0;
  last = now;
  if (running) {
    if (!reduce.matches) paint((position + dt) % 34);
    else {
      target += dt;
      if (target >= 4) {
        paint(steps[(index + 1) % count] + 2);
        target = 0;
      }
    }
  } else if (Math.abs(target - position) > 0.002) {
    paint(position + (target - position) * (1 - Math.exp(-dt * 12)));
  } else if (!dragging) {
    paint(target);
    return;
  }
  request();
}
function play(on) {
  running = on;
  last = 0;
  target = on && reduce.matches ? 0 : position;
  toggle.dataset.running = String(on);
  toggle.setAttribute('aria-label', on ? '일시정지' : '재생');
  request();
}
function seek(to) {
  if (running) play(false);
  target = Math.max(0, Math.min(33.999, to));
  if (reduce.matches) paint(target);
  request();
}
function jump(n) {
  if (!loaded) return;
  const to = (n + count) % count;
  // Give readers control over how long they spend on the studio notes.
  const keep = running && to < films.length;
  const route = steps[to];
  const crossing =
    position < 5 || (position >= 17 && position < 22) || Math.abs(index - to) !== 1 || to === 3 || to === 0;
  const fromKeyboard = document.activeElement.closest('section');
  paint(route + (reduce.matches || !keep ? 1.8 : crossing ? 1.15 : 0));
  play(keep);
  if (fromKeyboard?.inert) $('section:not([inert]) .jump').focus({ preventScroll: true });
}
function step(delta) {
  if (position < 5) jump(delta < 0 ? 5 : 0);
  else if (position >= 17 && position < 22) jump(delta < 0 ? 2 : 3);
  else jump(index + delta);
}
for (const button of document.querySelectorAll('[data-goto]'))
  button.addEventListener('click', () => jump(+button.dataset.goto));
$('#prev').onclick = () => step(-1);
$('#next').onclick = () => step(1);
toggle.onclick = () => play(!running);
$('#replay').onclick = () => jump(0);
document.addEventListener('keydown', (e) => {
  if (e.key === 'Home') {
    e.preventDefault();
    seek(reduce.matches ? 7 : 0);
  }
  if (e.key === 'End') {
    e.preventDefault();
    seek(33.9);
  }
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    e.preventDefault();
    step(e.key === 'ArrowRight' ? 1 : -1);
  }
});
function scrollByPixels(pixels) {
  if (!loaded || reduce.matches || !pixels) return;
  seek((running ? position : target) + (pixels * 4.5) / Math.max(530, innerHeight));
}
window.addEventListener(
  'wheel',
  (e) => {
    if (reduce.matches || e.ctrlKey || innerHeight < 625) return;
    e.preventDefault();
    scrollByPixels(e.deltaY * (e.deltaMode === 1 ? 17 : e.deltaMode === 2 ? innerHeight : 1));
  },
  { passive: false },
);
let pointer;
window.addEventListener(
  'touchstart',
  (e) => {
    const touch = e.touches[0];
    pointer = { x: touch.clientX, y: touch.clientY, initial: touch.clientY };
  },
  { passive: true },
);
window.addEventListener(
  'touchmove',
  (e) => {
    if (!pointer || reduce.matches || innerHeight < 625 || e.touches.length !== 1) return;
    const y = e.touches[0].clientY;
    if (Math.abs(y - pointer.initial) > 10) {
      dragging = true;
      e.preventDefault();
      scrollByPixels((pointer.y - y) * 1.8);
      pointer.y = y;
    }
  },
  { passive: false },
);
window.addEventListener(
  'touchend',
  (e) => {
    if (!pointer) return;
    const dx = e.changedTouches[0].clientX - pointer.x;
    if (!dragging && Math.abs(dx) > 65) step(dx < 0 ? 1 : -1);
    pointer = null;
    dragging = false;
  },
  { passive: true },
);
window.addEventListener('touchcancel', () => {
  pointer = null;
  dragging = false;
});
window.addEventListener('resize', () => {
  if (loaded) paint(position);
});
reduce.addEventListener('change', () => {
  if (reduce.matches) {
    play(false);
    seek(steps[index] + 2);
  }
});
window.seekPreview = (seconds) => {
  cancelAnimationFrame(frame);
  frame = 0;
  paint(seconds);
};
window.ready = Promise.all([sequence.loaded, ...[...document.images].map((im) => im.decode())]).then(() => {
  loaded = true;
  const introduction = location.hash === '#about';
  const autoplay = !introduction && !reduce.matches && !navigator.connection?.saveData;
  paint(introduction ? steps[films.length] + 2 : autoplay ? 0 : 7);
  play(autoplay);
});
