const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12h17m-7-7 7 7-7 7"/></svg>';
const searchIcon =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10" cy="10" r="7.3"/><path d="m15 15 6 6"/></svg>';
const search = (value) =>
  `<form class="rpm-find" action="/rpm/parts/" role="search"><input type="search" name="q" value="${value}" placeholder="부품명 또는 품번 검색" aria-label="부품명 또는 품번" maxlength="60"><button aria-label="검색">${searchIcon}</button></form>`;
function tile(part, url, won) {
  return `<a class="rpm-tile" href="${url('part', { id: part.id })}">
    <div class="rpm-photo"><img width="900" height="900" src="${part.image}" alt=""><span>${part.code}</span></div>
    <strong>${part.name}${arrow}</strong><span>${part.spec}</span><small>참고가 <b>${won(part.price)}</b></small></a>`;
}
const chevron = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7"/></svg>';
const sectionHead = (name, href) =>
  `<div class="rpm-block-head"><h2>${name}</h2><a href="${href}">전체보기 ${chevron}</a></div>`;

function home(ctx) {
  const { root, parts, data, url, esc, stageText, orderTotal, won, plate, kindOf } = ctx;
  const open = data.requests.filter((r) => !r.orderId);
  const recent = data.orders.slice(0, 2);
  const card = (r) => {
    const p = parts.find((part) => part.id === r.part);
    return `<a class="panel activity" href="${url('quotes', { id: r.id })}">
      <img src="${p.image}" alt="" width="88" height="88">
      <div><strong>${p.name} · ${r.qty}개</strong><p><span class="rpm-plate">${plate(r.vehicle)}</span>${kindOf(r)}</p>
      <small>${r.created} <b>입찰 ${r.quotes.length}건</b></small></div>
      <span class="badge ${r.quotes.length ? 'bidding' : 'waiting'}">${r.quotes.length ? '입찰중' : '대기중'}</span>
    </a>`;
  };
  root.innerHTML = `<h1 class="rpm-hero"><a href="${url('request')}">
    <img src="/rpm/images/hero.webp" alt="" fetchpriority="high">
    <span>찾고 있는 부품</span><strong>바로 견적 알아보기 ${chevron}</strong>
  </a></h1>
  <div class="buyer-board">
    <section class="my-fleet">
      ${sectionHead('내 차량', url('garage'))}
      <div class="panel vehicle-info" aria-live="polite"></div>
      ${data.garage.length > 1 ? `<div class="car-select" role="group" aria-label="차량 선택">${data.garage.map((id) => `<button type="button" data-vehicle="${id}" aria-label="${plate(id)} 선택"></button>`).join('')}</div>` : ''}
      ${data.garage.length < ctx.vehicles.length ? `<a class="btn add-car" href="${url('garage', { add: 1 })}">내 차량 추가 등록하기 <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h16M12 4v16"/></svg></a>` : ''}
    </section>
    <section class="seeking">
      ${sectionHead('찾고 있는 부품', url('requests', { status: 'open' }))}
      <div class="activity-list">${open.slice(0, 3).map(card).join('') || `<div class="panel empty">진행 중인 요청이 없습니다.<a class="btn" href="${url('request')}">부품 구매 요청</a></div>`}</div>
    </section>
    ${
      recent.length
        ? `<section class="recent-orders">
      ${sectionHead('주문·배송 현황', url('orders'))}
      <div class="recent-list">${recent
        .map((o) => {
          const p = parts.find((part) => part.id === o.part);
          return `<a class="panel recent" href="${url('order', { id: o.id })}"><img src="${p.image}" alt="" width="64" height="64">
        <div><strong>${p.name}</strong><small>${esc(o.seller)} · ${won(orderTotal(o))}</small></div><span class="badge">${stageText[o.stage]}</span></a>`;
        })
        .join('')}</div></section>`
        : ''
    }
  </div>
  <section class="browse">${sectionHead('부품 찾기', url('parts'))}
    ${search('')}<div class="rpm-grid">${parts.map((p) => tile(p, url, won)).join('')}</div>
  </section>`;
  const fleet = root.querySelector('.my-fleet');
  const keys = fleet.querySelectorAll('[data-vehicle]');
  function showVehicle() {
    const car = ctx.vehicles.find((v) => v.id === data.vehicle);
    const count = data.requests.filter((r) => r.vehicle === car.id).length;
    fleet.querySelector('.vehicle-info').innerHTML =
      `<div class="plate-head"><a href="${url('garage')}" class="rpm-plate">${car.plate}</a>
      <span>${data.garage.indexOf(car.id) + 1} / ${data.garage.length}</span></div>
      <dl><div><dt>차종명</dt><dd>${car.name} · ${car.year}년식</dd></div>
      <div><dt>원동기 형식</dt><dd>${car.engine} · ${car.trim}</dd></div>
      <div><dt>파츠 구매 요청</dt><dd>${count ? `<a class="text-link" href="${url('requests', { vehicle: car.id })}">${count}건 ${chevron}</a>` : '0건'}</dd></div></dl>`;
    for (const key of keys) key.setAttribute('aria-pressed', key.dataset.vehicle === car.id);
  }
  showVehicle();
  function select(id) {
    if (id === data.vehicle) return;
    data.vehicle = id;
    if (ctx.save()) showVehicle();
  }
  for (const key of keys) key.onclick = () => select(key.dataset.vehicle);
  const swipe = fleet.querySelector('.vehicle-info');
  let start;
  swipe.onpointerdown = (e) => {
    if (e.isPrimary) start = e.clientX;
  };
  swipe.onpointercancel = () => {
    start = null;
  };
  swipe.onpointerup = (e) => {
    if (!e.isPrimary || start == null) return;
    const dx = e.clientX - start;
    start = null;
    if (Math.abs(dx) > 40)
      select(
        data.garage[(data.garage.indexOf(data.vehicle) - Math.sign(dx) + data.garage.length) % data.garage.length],
      );
  };
}

function account({ root, url, data, vehicles }) {
  const current = vehicles.find((v) => v.id === data.vehicle);
  const link = (label, target) => `<a href="${target}">${label}${chevron}</a>`;
  const totals = [
    ['내 차량', data.garage.length, '대', 'garage'],
    ['파츠 요청', data.requests.length, '건', 'requests'],
    ['주문 내역', data.orders.length, '건', 'orders'],
  ];
  root.innerHTML = `<div class="my-account">
    <section class="account-summary"><div><h1>마이페이지</h1><a href="${url('garage')}">${current.name} · ${current.plate} ${chevron}</a></div>
    <nav aria-label="내 이용 내역">${totals.map(([label, n, unit, page]) => `<a href="${url(page)}"><strong>${n}<small>${unit}</small></strong>${label}</a>`).join('')}</nav></section>
    <div class="my-list">
    <section class="panel"><h2>파츠 구매 요청</h2>${link('파츠 구매 현황', url('requests'))}${link('새 견적 요청', url('request'))}${link('내 차량 관리', url('garage'))}</section>
    <section class="panel"><h2>주문·배송</h2>${link('주문·배송 현황', url('orders'))}${link('취소·반품·교환 현황', url('orders', { filter: 'claim' }))}${link('구매 후기', url('orders', { filter: 'confirmed' }))}</section>
    <section class="panel"><h2>문의</h2>${link('판매처와 채팅', url('chat'))}${link('고객센터 · 1:1 문의', url('help'))}</section>
    </div></div>`;
}
function catalogue({ root, parts, url, won, esc, params }) {
  const categories = ['전체', ...new Set(parts.map((p) => p.category))];
  const selected = params.get('category');
  let filter = categories.includes(selected) ? selected : '전체';
  root.innerHTML = `<section class="rpm-catalog"><div class="rpm-block-head"><h1>부품 찾기</h1>${search(esc(params.get('q')))}</div>
    <div class="rpm-filters" role="group" aria-label="분류">${categories.map((text) => `<button type="button">${text}</button>`).join('')}</div>
    <div class="rpm-grid"></div><div class="empty" hidden>검색 조건에 맞는 부품이 없습니다.<button class="btn secondary">전체 부품 보기</button></div></section>`;
  const form = root.querySelector('form');
  const input = form.elements.q;
  const buttons = root.querySelectorAll('.rpm-filters button');
  const normalize = (s) => s.toLowerCase().replace(/[\s-]/g, '');
  const paint = () => {
    const q = normalize(input.value);
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b.textContent === filter)));
    const results = parts.filter(
      (p) =>
        (filter === '전체' || p.category === filter) &&
        normalize([p.name, p.code, p.category, p.spec].join(' ')).includes(q),
    );
    root.querySelector('.rpm-grid').innerHTML = results.map((p) => tile(p, url, won)).join('');
    root.querySelector('.empty').hidden = results.length > 0;
    history.replaceState(null, '', url('parts', { q: input.value, category: filter === '전체' ? '' : filter }));
  };
  buttons.forEach(
    (b) =>
      (b.onclick = () => {
        filter = b.textContent;
        paint();
      }),
  );
  input.oninput = paint;
  form.onsubmit = (e) => {
    e.preventDefault();
    paint();
  };
  root.querySelector('.empty button').onclick = () => {
    input.value = '';
    filter = '전체';
    paint();
    input.focus();
  };
  paint();
}
function product({ root, parts, data, vehicles, params, won, url, esc }) {
  const part = parts.find((p) => p.id === (params.get('id') || 'disc'));
  if (!part) {
    root.innerHTML = `<div class="empty">해당 부품을 찾을 수 없습니다.<a class="btn" href="${url('parts')}">부품 목록</a></div>`;
    return;
  }
  const vehicle = vehicles.find((v) => v.id === data.vehicle);
  const existing = data.requests.find((r) => r.vehicle === data.vehicle && r.part === part.id && !r.orderId);
  const reviews = data.orders.filter((o) => o.part === part.id && o.review);
  document.title = `${part.name} · RPM`;
  root.innerHTML = `<a class="shop-back" href="${url('parts')}">← 부품 목록</a><article class="rpm-product">
  <figure class="rpm-photo"><img src="${part.image}" alt="${part.name}"><span>${part.code}</span></figure>
  <div><div class="muted">${part.category}</div><h1>${part.name}</h1><p class="shop-description">${part.description}</p>
  <dl><div><dt>제품 규격</dt><dd>${part.spec}</dd></div><div><dt>선택한 차량</dt><dd>${vehicle.name} · ${vehicle.year}년식 <a class="text-link" href="${url('garage')}">변경</a></dd></div><div><dt>참고가</dt><dd>${won(part.price)} / 1개</dd></div></dl>
  <p class="muted shop-note">실제 호환 여부와 판매 가격은 견적에서 확인하세요.</p>
  <div class="actions"><a class="btn primary" href="${url('request', { part: part.id })}">견적 요청 ${arrow}</a>${existing ? `<a class="btn secondary" href="${url('quotes', { id: existing.id })}">받은 견적 ${existing.quotes.length}건</a>` : ''}</div></div></article>
  ${reviews.length ? `<section class="rpm-bottom"><h2>구매 후기</h2><div>${reviews.map((o) => `<p><b>${esc(o.seller)} · ${esc(o.review.stars)}점</b> ${esc(o.review.text)}</p>`).join('')}</div></section>` : ''}
  <section class="rpm-related"><h2>다른 부품</h2><div class="rpm-grid">${parts
    .filter((p) => p.id !== part.id)
    .slice(0, 3)
    .map((p) => tile(p, url, won))
    .join('')}</div></section>`;
}
export function render(ctx) {
  ({ home, my: account, parts: catalogue, part: product })[ctx.page](ctx);
}
