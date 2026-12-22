const CONDITIONS = {
  순정: ['신품', '재생품', '무관'],
  애프터: ['신품', '재생품', '무관'],
  중고: ['중고'],
};
const KINDS = Object.keys(CONDITIONS);
const QUANTITIES = [1, 2, 3, 4];
const NOTES = [
  '없음',
  '차량 호환 여부 확인 후 발송',
  '볼트·부속품 포함',
  '발송 전 실물 사진 확인',
  '가장 빠른 배송 희망',
];
const FILTERS = [
  ['all', '전체', () => true],
  ['open', '진행 중', (r) => !r.orderId],
  ['waiting', '대기중', (r) => !r.orderId && !r.quotes.length],
  ['bidding', '입찰중', (r) => !r.orderId && r.quotes.length > 0],
  ['ordered', '주문 완료', (r) => !!r.orderId],
];
const SORTS = [
  ['total', '총액 낮은순', (a, b) => a.total - b.total || a.days - b.days],
  ['days', '배송 빠른순', (a, b) => a.days - b.days || a.total - b.total],
  ['rating', '평점 높은순', (a, b) => b.rating - a.rating || a.total - b.total],
];

// Unsaved form values, kept so a re-render from another tab does not wipe them.
let draft = null;
let busy = false;
// Demo plate chosen on the registration screen, and whether it has been looked up.
let lookup = { id: null, found: false };
addEventListener('pageshow', () => (busy = false));

export function render(ctx) {
  const view = { garage, request, requests, quotes }[ctx.page];
  const el = document.createElement('div');
  el.className = `buyer buyer-${ctx.page}`;
  view(ctx, el);
  ctx.root.replaceChildren(el);
}

function rerender(ctx, focus) {
  render(ctx);
  ctx.root.querySelector(focus)?.focus({ preventScroll: true });
}

function commit(ctx, message) {
  if (ctx.save(message)) return true;
  location.reload();
  return false;
}

function onAction(el, handlers) {
  el.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-act]');
    if (button) handlers[button.dataset.act](button.dataset.value);
  });
}

function setParam(ctx, key, value) {
  const next = new URL(location.href);
  for (const params of [next.searchParams, ctx.params]) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  history.replaceState(history.state, '', next);
}

const find = (list, id) => list.find((item) => item.id === id);
const activeVehicle = ({ garage, vehicle }) => (garage.includes(vehicle) ? vehicle : garage[0]);
const vehicleText = (v) => `${v.name} ${v.year} ${v.trim}`;
const conditionText = (value) => (value === '무관' ? '상태 무관' : value);
const joined = (...values) => [...new Set(values)].join(' · ');
const plateTag = (ctx, id) => `<span class="rpm-plate">${ctx.esc(ctx.plate(id))}</span>`;
const quoteTotal = (ctx, quote, qty) => ctx.orderTotal({ price: quote.price, shipping: quote.shipping, qty });

function openRequest(ctx, id) {
  const target = find(ctx.data.requests, id);
  if (target && !target.orderId) return target;
  ctx.notify('이미 주문했거나 삭제한 요청입니다.');
  rerender(ctx, 'h1');
  return null;
}

function chips(items, current, act, label) {
  return `<div class="by-chips" role="group" aria-label="${label}">${items
    .map(
      ([key, text, count]) =>
        `<button type="button" data-act="${act}" data-value="${key}" aria-pressed="${key === current}">${text}${
          count === undefined ? '' : ` <span>${count}</span>`
        }</button>`,
    )
    .join('')}</div>`;
}

function purchaseTabs({ url, page }) {
  return `<nav class="by-switch" aria-label="파츠 구매">${[
    ['requests', '구매 현황'],
    ['request', '구매 등록'],
  ]
    .map(([route, text]) => `<a href="${url(route)}"${route === page ? ' aria-current="page"' : ''}>${text}</a>`)
    .join('')}</nav>`;
}

function statusBadge({ data, esc, stageText }, r) {
  if (r.orderId)
    return `<span class="badge by-ordered">${esc(stageText[find(data.orders, r.orderId).stage])}</span>`;
  return r.quotes.length
    ? '<span class="badge by-bidding">입찰중</span>'
    : '<span class="badge by-waiting">대기중</span>';
}

function emptyState(title, text, links) {
  return `<div class="empty by-empty"><h1 tabindex="-1">${title}</h1><p>${text}</p><div class="actions">${links}</div></div>`;
}

function notFound({ url }) {
  return emptyState(
    '견적 요청을 찾을 수 없습니다',
    '삭제한 요청이거나 주소가 올바르지 않습니다.',
    `<a class="btn primary" href="${url('requests')}">구매 현황</a><a class="btn secondary" href="${url('parts')}">부품 보기</a>`,
  );
}

async function removeRequest(ctx, id) {
  const { data, parts, ask, notify, go, page } = ctx;
  const target = openRequest(ctx, id);
  if (!target) return;
  const name = find(parts, target.part).name;
  if (!(await ask(`${name} 견적 요청(${id})을 삭제할까요? 받은 견적도 함께 삭제됩니다.`))) return;
  if (!openRequest(ctx, id)) return;
  data.requests = data.requests.filter((r) => r.id !== id);
  if (!commit(ctx, `${id} 견적 요청 삭제`)) return;
  if (page === 'requests') {
    rerender(ctx, 'h1');
    notify('견적 요청을 삭제했습니다.');
  } else go('requests');
}

/* 내 차량 */

function garage(ctx, el) {
  if (ctx.params.get('add') === '1') {
    register(ctx, el);
    return;
  }
  const { data, vehicles, esc, url, ask, notify } = ctx;
  const active = activeVehicle(data);
  const only = data.garage.length === 1;

  const card = (id) => {
    const v = find(vehicles, id);
    const name = esc(v.name);
    const count = data.requests.filter((r) => r.vehicle === id).length;
    return `<li class="panel by-car">
      <div class="by-car-top">${plateTag(ctx, id)}${
        id === active
          ? '<span class="badge">기본 차량</span>'
          : `<button type="button" class="by-quiet" data-act="activate" data-value="${esc(id)}" aria-label="${name} 기본 차량으로 선택">기본으로 선택</button>`
      }</div>
      <dl class="by-facts">
        <div><dt>차종명</dt><dd>${name}</dd></div>
        <div><dt>연식·모델</dt><dd>${esc(`${v.year} · ${v.trim}`)}</dd></div>
        <div><dt>원동기 형식명</dt><dd>${esc(v.engine)}</dd></div>
        <div><dt>파츠 구매 요청</dt><dd>${
          count
            ? `<a class="text-link" href="${esc(url('requests', { vehicle: id }))}" aria-label="${name} 구매 요청 ${count}건 보기">${count}건</a>`
            : '0건'
        }</dd></div>
      </dl>
      <div class="by-car-actions">
        <a class="btn secondary" href="${esc(url('request', { vehicle: id }))}" aria-label="${name} 견적 요청">견적 요청</a>
        <button type="button" class="by-quiet" data-act="remove" data-value="${esc(id)}" aria-label="${name} 삭제"${
          only ? ' disabled aria-describedby="by-last"' : ''
        }>삭제</button>
      </div>
    </li>`;
  };

  el.innerHTML = `
    <header class="by-head">
      <h1 tabindex="-1">내 차량 <span class="by-count">${data.garage.length}</span></h1>
      <a class="btn primary by-add" href="${url('garage', { add: 1 })}">내 차량 추가 등록하기</a>
    </header>
    <ul class="by-cars">${data.garage.map(card).join('')}</ul>
    ${only ? '<p class="muted by-hint" id="by-last">차량은 1대 이상 등록되어 있어야 합니다. 다른 차량을 추가하면 삭제할 수 있습니다.</p>' : ''}`;

  onAction(el, {
    activate(id) {
      const { name } = find(vehicles, id);
      data.vehicle = id;
      if (!commit(ctx, `기본 차량을 ${name} 차량으로 변경`)) return;
      rerender(ctx, 'h1');
      notify(`${name} 차량을 기본으로 선택했습니다.`);
    },
    async remove(id) {
      const { name } = find(vehicles, id);
      const used = data.requests.some((r) => r.vehicle === id);
      const kept = used ? ' 이 차량으로 등록한 견적 요청은 그대로 남습니다.' : '';
      if (!(await ask(`${name} 차량을 삭제할까요?${kept}`))) return;
      if (!data.garage.includes(id) || data.garage.length < 2) return rerender(ctx, 'h1');
      data.garage = data.garage.filter((v) => v !== id);
      data.vehicle = activeVehicle(data);
      if (!commit(ctx, `${name} 차량 삭제`)) return;
      rerender(ctx, 'h1');
      notify(`${name} 차량을 삭제했습니다.`);
    },
  });
}

function register(ctx, el) {
  const { data, vehicles, esc, url, notify } = ctx;
  const rest = vehicles.filter((v) => !data.garage.includes(v.id));
  if (!rest.some((v) => v.id === lookup.id)) lookup = { id: null, found: false };
  const found = lookup.found && find(rest, lookup.id);

  const form = `<form class="panel by-lookup" novalidate>
      <header>
        <svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6"/><path d="m15 15 5 5"/></svg>
        <div><h2>차량 정보 입력</h2><p class="muted">차량번호를 선택하세요.</p></div>
      </header>
      <fieldset aria-describedby="by-plate-error">
        <legend>차량번호</legend>
        <div class="by-plates">${rest
          .map(
            (v) =>
              `<label><input type="radio" name="plate" value="${esc(v.id)}"${v.id === lookup.id ? ' checked' : ''}>${plateTag(ctx, v.id)}</label>`,
          )
          .join('')}</div>
        <p class="by-error" id="by-plate-error" role="alert"></p>
      </fieldset>
      <div class="field">
        <label for="by-owner">소유주명</label>
        <input id="by-owner" value="시연 고객" readonly aria-describedby="by-notice">
      </div>
      <div class="by-notice" id="by-notice">
        <h3>안내사항</h3>
        <ul>
          <li>차량번호와 소유주명은 모두 가상 정보입니다.</li>
          <li>실제 차량을 조회하거나 개인정보를 저장하지 않습니다.</li>
        </ul>
      </div>
      <button class="btn primary">조회하기</button>
    </form>`;

  const result = (v) => `<section class="panel by-found" aria-labelledby="by-found-title">
      <h2 id="by-found-title" tabindex="-1">조회한 차량</h2>
      ${plateTag(ctx, v.id)}
      <dl class="by-facts">
        <div><dt>차종명</dt><dd>${esc(v.name)}</dd></div>
        <div><dt>연식·모델</dt><dd>${esc(`${v.year} · ${v.trim}`)}</dd></div>
        <div><dt>원동기 형식명</dt><dd>${esc(v.engine)}</dd></div>
      </dl>
      <button type="button" class="btn primary" data-act="add" data-value="${esc(v.id)}">이 차량 등록하기</button>
    </section>`;

  el.innerHTML = `
    <a class="text-link by-back" href="${url('garage')}">내 차량</a>
    <header class="by-head"><h1 tabindex="-1">내 차량 등록</h1></header>
    ${
      rest.length
        ? `<div class="by-register">${form}<div class="by-register-side">
            ${found ? result(found) : ''}
            <section class="panel by-owned" aria-labelledby="by-owned-title">
              <h2 id="by-owned-title">등록한 차량 <span class="by-count">${data.garage.length}</span></h2>
              <ul>${data.garage
                .map((id) => `<li>${plateTag(ctx, id)}<span>${esc(find(vehicles, id).name)}</span></li>`)
                .join('')}</ul>
            </section>
          </div></div>`
        : `<div class="panel by-empty"><h2>모든 차량을 등록했습니다</h2><p>차량을 삭제하면 다시 등록할 수 있습니다.</p><div class="actions"><a class="btn secondary" href="${url('garage')}">내 차량 보기</a></div></div>`
    }`;

  onAction(el, {
    add(id) {
      const { name } = find(vehicles, id);
      data.vehicle = activeVehicle(data) ?? id;
      data.garage.push(id);
      if (!commit(ctx, `${name} 차량 추가`)) return;
      setParam(ctx, 'add', '');
      rerender(ctx, 'h1');
      notify(`${name} 차량을 등록했습니다.`);
    },
  });
  if (!rest.length) return;

  const lookupForm = el.querySelector('form');
  lookupForm.addEventListener('change', ({ target }) => {
    lookup = { id: target.value, found: false };
    el.querySelector('#by-plate-error').textContent = '';
    el.querySelector('.by-found')?.remove();
  });
  lookupForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!lookup.id) {
      el.querySelector('#by-plate-error').textContent = '차량번호를 선택하세요.';
      lookupForm.querySelector('[name="plate"]').focus();
      return;
    }
    lookup.found = true;
    render(ctx);
    const title = ctx.root.querySelector('#by-found-title');
    title.focus({ preventScroll: true });
    title.parentElement.scrollIntoView({ block: 'nearest' });
  });
}

/* 견적 요청 작성·수정 */

function nextRequestId({ requests, logs }) {
  // Logs are included so that a deleted request's number is not handed out again.
  const used = [...requests.map((r) => r.id), ...logs.map((l) => l.message)].join(' ').matchAll(/R-(\d+)/g);
  let max = 1000;
  for (const [, n] of used) max = Math.max(max, Number(n));
  return `R-${max + 1}`;
}

function today() {
  const d = new Date();
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('.');
}

function request(ctx, el) {
  const { data, params, parts, vehicles, esc, won, url, go, ask, notify, partImage, makeQuotes, kindOf } = ctx;
  const id = params.get('id');
  const editing = id ? find(data.requests, id) : null;

  if (id && !editing) {
    el.innerHTML = notFound(ctx);
    return;
  }
  if (editing?.orderId) {
    el.innerHTML = emptyState(
      '주문한 요청은 수정할 수 없습니다',
      `${esc(id)} 요청은 이미 주문으로 이어졌습니다.`,
      `<a class="btn primary" href="${esc(url('order', { id: editing.orderId }))}">주문 상세</a><a class="btn secondary" href="${url('requests')}">구매 현황</a>`,
    );
    return;
  }
  if (!editing && !data.garage.length) {
    el.innerHTML = emptyState(
      '차량을 먼저 등록하세요',
      '등록한 차량에 맞춰 견적을 요청할 수 있습니다.',
      `<a class="btn primary" href="${url('garage', { add: 1 })}">차량 등록</a>`,
    );
    return;
  }

  const vehicleIds = [...data.garage];
  if (editing && !vehicleIds.includes(editing.vehicle)) vehicleIds.push(editing.vehicle);
  const notes = editing && !NOTES.includes(editing.note) ? [editing.note, ...NOTES] : NOTES;

  const wantedPart = params.get('part');
  const wantedVehicle = params.get('vehicle');
  const key = id ?? `new:${wantedPart}:${wantedVehicle}`;
  const saved = editing && {
    part: editing.part,
    vehicle: editing.vehicle,
    qty: editing.qty,
    kind: kindOf(editing),
    condition: editing.condition,
    note: editing.note,
  };
  const values =
    draft?.key === key
      ? draft.values
      : saved
        ? { ...saved }
        : {
            part: find(parts, wantedPart)?.id ?? '',
            vehicle: data.garage.includes(wantedVehicle) ? wantedVehicle : activeVehicle(data),
            qty: 1,
            kind: KINDS[0],
            condition: '신품',
            note: NOTES[0],
          };
  // A drafted vehicle can disappear when it is removed in another tab.
  if (!vehicleIds.includes(values.vehicle)) values.vehicle = editing?.vehicle ?? activeVehicle(data);

  const radio = (name, value, current) =>
    `<label><input type="radio" name="${name}" value="${esc(String(value))}"${
      current === value ? ' checked' : ''
    }><span>${esc(name === 'qty' ? `${value}개` : value)}</span></label>`;

  // An older request can hold a condition that its kind no longer offers.
  const conditionsFor = (kind) => [
    ...new Set([...CONDITIONS[kind], ...(saved?.kind === kind ? [saved.condition] : [])]),
  ];
  const conditionRadios = (v) =>
    conditionsFor(v.kind)
      .map((c) => radio('condition', c, v.condition))
      .join('');

  const summary = (v) => {
    const part = find(parts, v.part);
    return `
      ${
        part
          ? `<div class="by-item"><img src="${esc(part.image)}" width="640" height="640" alt="">
              <div><h2>${esc(part.name)}</h2><p class="muted">${esc(part.code)}</p><p class="muted">${esc(part.spec)}</p></div></div>`
          : '<p class="by-pick muted">견적을 받을 부품을 선택하세요.</p>'
      }
      <dl class="by-facts">
        <div><dt>차량</dt><dd>${esc(ctx.plate(v.vehicle))}<br>${esc(find(vehicles, v.vehicle).name)}</dd></div>
        <div><dt>구분</dt><dd>${esc(joined(v.kind, conditionText(v.condition)))}</dd></div>
        <div><dt>수량</dt><dd>${v.qty}개</dd></div>
        ${part ? `<div><dt>참고가</dt><dd>${won(part.price * v.qty)}</dd></div>` : ''}
      </dl>`;
  };

  el.innerHTML = `
    ${editing ? `<a class="text-link by-back" href="${esc(url('quotes', { id }))}">받은 견적</a>` : ''}
    <header class="by-head"><h1 tabindex="-1">${editing ? '견적 요청 수정' : '파츠 구매'}</h1>${
      editing ? `<span class="muted">${esc(id)}</span>` : ''
    }</header>
    ${editing ? '' : purchaseTabs(ctx)}
    <form class="by-form" novalidate>
      <div class="by-fields">
        <div class="panel">
          <fieldset>
            <legend>차량</legend>
            <div class="by-plates">${vehicleIds
              .map(
                (
                  v,
                ) => `<label><input type="radio" name="vehicle" value="${esc(v)}"${v === values.vehicle ? ' checked' : ''}>
                ${plateTag(ctx, v)}<span>${esc(find(vehicles, v).name)}${data.garage.includes(v) ? '' : ' (삭제한 차량)'}</span></label>`,
              )
              .join('')}</div>
          </fieldset>
          <a class="text-link by-more" href="${url('garage', { add: 1 })}">내 차량 추가 등록</a>
        </div>
        <div class="panel">
          <fieldset aria-describedby="by-part-error">
            <legend>파츠</legend>
            <div class="by-parts">${parts
              .map(
                (
                  p,
                ) => `<label><input type="radio" name="part" value="${esc(p.id)}"${values.part === p.id ? ' checked' : ''}>
                <img src="${esc(partImage(p.id))}" width="320" height="320" alt=""><span>${esc(p.name)}</span></label>`,
              )
              .join('')}</div>
            <p class="by-error" id="by-part-error" role="alert"></p>
          </fieldset>
        </div>
        <div class="panel by-options">
          <fieldset>
            <legend>파츠 구분</legend>
            <div class="by-choices">${KINDS.map((k) => radio('kind', k, values.kind)).join('')}</div>
          </fieldset>
          <fieldset id="by-condition"${conditionsFor(values.kind).length > 1 ? '' : ' hidden'}>
            <legend>상태</legend>
            <div class="by-choices">${conditionRadios(values)}</div>
          </fieldset>
          <fieldset>
            <legend>수량</legend>
            <div class="by-choices">${QUANTITIES.map((n) => radio('qty', n, values.qty)).join('')}</div>
          </fieldset>
          <div class="field">
            <label for="by-note">요청 사항</label>
            <select id="by-note" name="note">${notes
              .map(
                (n) =>
                  `<option${n === values.note ? ' selected' : ''} value="${esc(n)}">${esc(n || '없음')}</option>`,
              )
              .join('')}</select>
          </div>
        </div>
      </div>
      <aside class="panel by-summary" aria-label="요청 내용">
        <div class="by-summary-body">${summary(values)}</div>
        <button class="btn primary">${editing ? '수정하고 견적 다시 받기' : '견적 요청하기'}</button>
        ${editing?.quotes.length ? `<p class="muted by-hint">조건을 바꾸면 받은 견적 ${editing.quotes.length}건이 새 견적으로 바뀝니다.</p>` : ''}
      </aside>
    </form>`;

  const form = el.querySelector('form');
  const error = el.querySelector('#by-part-error');

  const read = () => {
    const f = new FormData(form);
    return {
      part: f.get('part') ?? '',
      vehicle: f.get('vehicle'),
      qty: Number(f.get('qty')),
      kind: f.get('kind'),
      condition: f.get('condition'),
      note: f.get('note'),
    };
  };

  form.addEventListener('change', ({ target }) => {
    const next = read();
    if (target.name === 'kind') {
      const options = conditionsFor(next.kind);
      if (!options.includes(next.condition)) next.condition = options[0];
      const group = el.querySelector('#by-condition');
      group.hidden = options.length < 2;
      group.querySelector('.by-choices').innerHTML = conditionRadios(next);
    }
    draft = { key, values: next };
    if (draft.values.part) error.textContent = '';
    el.querySelector('.by-summary-body').innerHTML = summary(draft.values);
  });

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (busy) return;
    const next = read();
    if (!next.part) {
      error.textContent = '부품을 선택하세요.';
      form.querySelector('[name="part"]').focus();
      return;
    }

    let target = editing;
    if (editing) {
      if (Object.keys(next).every((k) => next[k] === saved[k])) {
        notify('변경한 내용이 없습니다.');
        return;
      }
      if (editing.quotes.length && !(await ask('조건을 수정할까요? 받은 견적은 삭제되고 새 견적으로 바뀝니다.')))
        return;
      target = openRequest(ctx, id);
      if (!target) return;
      Object.assign(target, next);
    } else {
      target = { id: nextRequestId(data), ...next, created: today(), quotes: [], orderId: null };
      data.requests.unshift(target);
    }
    target.quotes = makeQuotes(target);
    busy = true;
    if (!commit(ctx, `${target.id} 견적 요청 ${editing ? '수정' : '등록'}`)) return;
    draft = null;
    go('quotes', { id: target.id });
  });
}

/* 구매 현황 */

function requests(ctx, el) {
  const { data, params, parts, vehicles, esc, won, url, partImage, orderTotal, kindOf } = ctx;
  const [status, , match] = FILTERS.find(([key]) => key === params.get('status')) ?? FILTERS[0];
  const cars = vehicles.filter((v) => data.requests.some((r) => r.vehicle === v.id));
  const car = find(cars, params.get('vehicle'))?.id ?? '';
  const pool = car ? data.requests.filter((r) => r.vehicle === car) : data.requests;
  const shown = pool.filter(match);

  const card = (r) => {
    const order = r.orderId ? find(data.orders, r.orderId) : null;
    const name = esc(find(parts, r.part).name);
    const lowest = Math.min(...r.quotes.map((q) => quoteTotal(ctx, q, r.qty)));
    const link = esc(url('quotes', { id: r.id }));

    const price = order
      ? `<span class="muted">${esc(order.seller)}</span> <strong>${won(orderTotal(order))}</strong>`
      : r.quotes.length
        ? `<span class="muted">최저 총액</span> <strong>${won(lowest)}</strong>`
        : '<span class="muted">도착한 견적 없음</span>';

    const actions = order
      ? `<a class="by-quiet" href="${esc(url('order', { id: order.id }))}" aria-label="${name} 주문 상세">주문 상세</a>`
      : `<a class="by-quiet" href="${esc(url('request', { id: r.id }))}" aria-label="${name} 요청 수정">수정</a>
         <button type="button" class="by-quiet" data-act="remove" data-value="${esc(r.id)}" aria-label="${name} 요청 삭제">삭제</button>`;

    return `<li class="panel by-request" data-request="${esc(r.id)}">
      <img src="${esc(partImage(r.part))}" width="320" height="320" alt="">
      <div class="by-request-main">
        <div class="by-request-title"><h2><a href="${link}">${name} ${r.qty}개</a></h2>${statusBadge(ctx, r)}</div>
        <p class="by-line">${plateTag(ctx, r.vehicle)}<span>${esc(joined(kindOf(r), conditionText(r.condition)))}</span></p>
        <p class="by-meta"><span class="muted">${esc(r.created)}</span><span>입찰 <b>${r.quotes.length}</b>건</span></p>
      </div>
      <div class="by-request-foot"><p>${price}</p><div>${actions}</div></div>
    </li>`;
  };

  el.innerHTML = `
    <header class="by-head"><h1 tabindex="-1">파츠 구매</h1></header>
    ${purchaseTabs(ctx)}
    ${
      data.requests.length
        ? `${chips(
            FILTERS.map(([key, text, test]) => [key, text, pool.filter(test).length]),
            status,
            'filter',
            '구매 상태',
          )}
          <div class="by-list-head">
            <p>총 <b>${shown.length}</b>건</p>
            <select id="by-vehicle-filter" aria-label="차량별 보기">
              <option value="">전체 차량</option>
              ${cars.map((v) => `<option value="${esc(v.id)}"${v.id === car ? ' selected' : ''}>${esc(`${ctx.plate(v.id)} · ${v.name}`)}</option>`).join('')}
            </select>
          </div>
          ${
            shown.length
              ? `<ul class="by-requests">${shown.map(card).join('')}</ul>`
              : '<div class="panel by-empty"><p>조건에 맞는 구매 요청이 없습니다.</p></div>'
          }`
        : `<div class="panel by-empty"><h2>등록한 구매 요청이 없습니다</h2><p>필요한 파츠를 고르면 판매처 견적을 비교할 수 있습니다.</p><div class="actions"><a class="btn primary" href="${url('request')}">구매 등록</a><a class="btn secondary" href="${url('parts')}">부품 보기</a></div></div>`
    }`;

  el.querySelector('#by-vehicle-filter')?.addEventListener('change', ({ target }) => {
    setParam(ctx, 'vehicle', target.value);
    rerender(ctx, '#by-vehicle-filter');
  });
  onAction(el, {
    filter(value) {
      setParam(ctx, 'status', value);
      rerender(ctx, `[data-act="filter"][data-value="${value}"]`);
    },
    remove: (id) => removeRequest(ctx, id),
  });
}

/* 견적 비교 */

function quotes(ctx, el) {
  const { data, params, parts, vehicles, esc, won, url, go, partImage, kindOf } = ctx;
  const r = find(data.requests, params.get('id'));
  if (!r) {
    el.innerHTML = notFound(ctx);
    return;
  }

  const part = find(parts, r.part);
  const order = r.orderId ? find(data.orders, r.orderId) : null;
  const [sort, , compare] = SORTS.find(([key]) => key === params.get('sort')) ?? SORTS[0];
  const bids = r.quotes.map((q) => ({ ...q, total: quoteTotal(ctx, q, r.qty) })).sort(compare);
  const lowest = Math.min(...bids.map((b) => b.total));
  const fastest = Math.min(...bids.map((b) => b.days));
  const several = bids.length > 1;

  const bid = (b) => {
    const chosen = order?.quoteId === b.id;
    const seller = esc(b.seller);
    const tags = [
      chosen && '<span class="badge by-ordered">주문한 견적</span>',
      several && b.total === lowest && '<span class="badge">최저 총액</span>',
      several && b.days === fastest && '<span class="badge">가장 빠른 배송</span>',
    ]
      .filter(Boolean)
      .join('');
    return `<li class="panel by-bid${chosen ? ' is-chosen' : ''}" data-seller="${seller}">
      <div class="by-bid-head">
        <div>
          <h3>${seller}</h3>
          <p class="by-meta"><span><span class="by-star" aria-hidden="true">★</span> 평점 ${esc(Number(b.rating).toFixed(1))}</span><span>${esc(joined(b.brand, b.condition))}</span></p>
        </div>
        <p class="by-offer"><span class="muted">총 제안금액</span><strong>${won(b.total)}</strong>${
          b.total > lowest ? `<small class="muted">최저가보다 ${won(b.total - lowest)} 높음</small>` : ''
        }</p>
      </div>
      <p class="by-delivery"><span class="badge by-courier">택배</span><span><b>${esc(String(b.days))}일 이내</b> 배송</span>${tags}</p>
      <table class="by-breakdown">
        <caption>${seller} 견적 내역</caption>
        <thead><tr><th scope="col">파츠명</th><th scope="col">수량</th><th scope="col">단가</th><th scope="col">합계</th></tr></thead>
        <tbody>
          <tr><th scope="row">${esc(part.name)}</th><td>${r.qty}개</td><td>${won(b.price)}</td><td>${won(b.price * r.qty)}</td></tr>
          <tr><th scope="row" colspan="3">배송비</th><td>${b.shipping ? won(b.shipping) : '무료'}</td></tr>
        </tbody>
        <tfoot><tr><th scope="row" colspan="3">총 합계</th><td>${won(b.total)}</td></tr></tfoot>
      </table>
      <div class="by-bid-actions">
        <a class="btn secondary by-chat" href="${esc(url('chat', { id: r.id, seller: b.seller }))}" aria-label="${seller} 채팅 문의">채팅 문의</a>
        ${
          order
            ? ''
            : `<button type="button" class="btn primary" data-act="select" data-value="${esc(b.id)}" aria-label="${seller} 견적 선택, ${won(b.total)}">선택하고 결제</button>`
        }
      </div>
    </li>`;
  };

  el.innerHTML = `
    <a class="text-link by-back" href="${url('requests')}">구매 현황</a>
    <header class="by-head"><h1 tabindex="-1">받은 견적 <span class="by-count">${bids.length}</span></h1></header>
    <div class="by-compare">
      <section class="panel by-target" aria-label="요청 내용">
        <div class="by-item">
          <img src="${esc(partImage(r.part))}" width="640" height="640" alt="">
          <div>
            ${statusBadge(ctx, r)}
            <h2>${esc(part.name)}</h2>
            <p class="muted">${esc(part.code)} · ${esc(part.spec)}</p>
            <a class="text-link" href="${esc(url('part', { id: r.part }))}">상품 정보</a>
          </div>
        </div>
        <dl class="by-facts">
          <div><dt>차량</dt><dd>${plateTag(ctx, r.vehicle)}<br>${esc(vehicleText(find(vehicles, r.vehicle)))}</dd></div>
          <div><dt>구분</dt><dd>${esc(joined(kindOf(r), conditionText(r.condition)))}</dd></div>
          <div><dt>수량</dt><dd>${r.qty}개</dd></div>
          <div><dt>요청 사항</dt><dd>${esc(r.note || '없음')}</dd></div>
          <div><dt>등록 일자</dt><dd>${esc(r.created)}</dd></div>
          <div><dt>요청 번호</dt><dd>${esc(r.id)}</dd></div>
        </dl>
        <div class="by-target-actions">${
          order
            ? `<a class="btn primary" href="${esc(url('order', { id: order.id }))}">주문 상세</a>
               <a class="btn secondary" href="${esc(url('request', { part: r.part, vehicle: r.vehicle }))}">새 견적 요청</a>`
            : `<a class="btn secondary" href="${esc(url('request', { id: r.id }))}">조건 수정</a>
               <button type="button" class="by-quiet" data-act="remove" data-value="${esc(r.id)}">요청 삭제</button>`
        }</div>
      </section>
      <section class="by-offers" aria-label="입찰 지원 파트너 정보">
        <h2>입찰 지원 파트너 정보</h2>
        ${
          several
            ? chips(
                SORTS.map(([key, text]) => [key, text]),
                sort,
                'sort',
                '견적 정렬',
              )
            : ''
        }
        ${
          bids.length
            ? `<ol class="by-bids">${bids.map(bid).join('')}</ol>`
            : '<div class="panel by-empty"><p>아직 도착한 견적이 없습니다.</p></div>'
        }
      </section>
    </div>`;

  onAction(el, {
    sort(value) {
      setParam(ctx, 'sort', value);
      rerender(ctx, `[data-act="sort"][data-value="${value}"]`);
    },
    select(quote) {
      if (openRequest(ctx, r.id)) go('checkout', { id: r.id, quote });
    },
    remove: (id) => removeRequest(ctx, id),
  });
}
