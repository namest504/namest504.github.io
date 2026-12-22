const FILTERS = [
  ['all', '전체', null],
  ['active', '진행 중', ['paid', 'shipping', 'delivered']],
  ['confirmed', '구매 확정', ['confirmed']],
  [
    'claim',
    '취소·반품·교환',
    ['canceled', 'returnRequested', 'returned', 'refunded', 'exchangeRequested', 'exchanging'],
  ],
];

const REASONS = {
  return: [
    '차종과 맞지 않습니다',
    '설명과 부품 상태가 다릅니다',
    '파손된 채 도착했습니다',
    '더 이상 필요하지 않습니다',
  ],
  exchange: [
    '다른 부품이 왔습니다',
    '좌우 방향이 다릅니다',
    '파손된 채 도착했습니다',
    '장착했지만 작동하지 않습니다',
  ],
};

const REVIEW_PHRASES = [
  '차에 딱 맞습니다.',
  '설명과 상태가 같습니다.',
  '배송이 빨랐습니다.',
  '포장이 꼼꼼했습니다.',
  '가격이 만족스럽습니다.',
];

const PANEL_STAGES = {
  return: ['delivered'],
  exchange: ['delivered'],
  reason: ['returnRequested', 'exchangeRequested'],
  review: ['confirmed'],
};

const STATUS = {
  paid: ['판매처가 발송을 준비하고 있습니다', '발송 전까지 주문을 취소할 수 있습니다.'],
  shipping: ['부품이 배송 중입니다', '도착하면 구매 확정이나 반품·교환을 고를 수 있습니다.'],
  delivered: ['부품이 도착했습니다', '차에 맞는지 확인한 뒤 구매를 확정하세요.'],
  confirmed: ['구매를 확정했습니다', '받은 부품이 어땠는지 후기를 남겨 주세요.'],
  canceled: ['주문이 취소됐습니다', '결제 금액 전액을 환불 처리했습니다.'],
  returnRequested: [
    '판매처가 반품 요청을 확인하고 있습니다',
    '처리 전까지 사유를 고치거나 요청을 취소할 수 있습니다.',
  ],
  returned: ['판매처가 반품 부품을 받았습니다', '이제 환불만 남았습니다.'],
  refunded: ['환불이 끝났습니다', '결제 금액 전액을 환불 처리했습니다.'],
  exchangeRequested: [
    '판매처가 교환 요청을 확인하고 있습니다',
    '처리 전까지 사유를 고치거나 요청을 취소할 수 있습니다.',
  ],
  exchanging: ['판매처가 새 부품을 준비하고 있습니다', '새 부품을 발송하면 다시 배송 중으로 바뀝니다.'],
};

// 다음 단계를 맡은 쪽의 화면과 탭
const COUNTERPART = {
  paid: ['partner', 'orders', '판매처 화면에서 발송 처리'],
  shipping: ['partner', 'orders', '판매처 화면에서 배송 완료 처리'],
  returnRequested: ['partner', 'claims', '판매처 화면에서 반품 입고 확인'],
  returned: ['partner', 'claims', '판매처 화면에서 환불 처리'],
  exchangeRequested: ['partner', 'claims', '판매처 화면에서 교환 접수'],
  exchanging: ['partner', 'claims', '판매처 화면에서 교환품 발송'],
  confirmed: ['admin', 'payments', '관리자 화면에서 정산 처리'],
};

const TOPICS = {
  견적: ['견적을 더 받을 수 있나요?', '재생품 상태가 궁금합니다.'],
  배송: ['언제 도착하나요?', '받을 정비소를 확인하고 싶습니다.'],
  '취소·환불': ['지금 취소할 수 있나요?', '환불 상태를 알고 싶습니다.'],
  '반품·교환': ['부품이 차에 맞지 않습니다.', '교환은 어떻게 진행되나요?'],
  기타: ['주문 내용을 확인하고 싶습니다.', '서비스 이용 방법이 궁금합니다.'],
};

const FAQ_GROUPS = ['전체', '견적', '주문', '반품·교환'];

// 화면을 다시 그려도 열어 둔 입력창과 작성 중인 내용을 유지한다.
const ui = {
  filter: null,
  query: '',
  panel: undefined,
  draft: null,
  faqGroup: '전체',
  faqOpen: new Set(),
  inquiry: null,
  inquiryOpen: undefined,
};

export function render(ctx) {
  if (ctx.page === 'orders') renderOrders(ctx);
  else if (ctx.page === 'order') renderOrder(ctx);
  else if (ctx.page === 'help') renderHelp(ctx);
}

/* 공통 */

function mount(ctx, html, on) {
  const { root } = ctx;
  const activeId = root.contains(document.activeElement) ? document.activeElement.id : '';
  const view = document.createElement('div');
  view.className = 'ac';
  view.innerHTML = html;
  view.addEventListener('click', (event) => {
    const target = event.target.closest('[data-act]');
    if (target) on.click?.(target.dataset.act, target);
  });
  view.addEventListener('submit', (event) => {
    event.preventDefault();
    on.submit?.(event.target);
  });
  view.addEventListener('input', (event) => on.input?.(event.target));
  root.replaceChildren(view);
  if (activeId) document.getElementById(activeId)?.focus({ preventScroll: true });
  return view;
}

function commit(ctx, log, toast) {
  // 저장에 실패하면 save가 저장된 데이터로 화면을 되돌린다.
  if (!ctx.save(log)) return false;
  render(ctx);
  ctx.root.querySelector('[data-focus]')?.focus({ preventScroll: true });
  ctx.notify(toast);
  return true;
}

const findOrder = (ctx, id) => ctx.data.orders.find((order) => order.id === id);
const partOf = (ctx, order) => ctx.parts.find((part) => part.id === order.part);
const partName = (ctx, order) => partOf(ctx, order)?.name ?? '부품';
const stageLabel = (ctx, stage) => ctx.stageText[stage] ?? stage;
const numberOf = (id) => Number(String(id).replace(/\D/g, '')) || 0;

function quoteOf(ctx, order) {
  return ctx.data.requests
    .find((request) => request.id === order.requestId)
    ?.quotes.find((quote) => quote.id === order.quoteId);
}

function vehicleText(ctx, id) {
  const vehicle = ctx.vehicles.find((item) => item.id === id);
  return vehicle ? [vehicle.name, vehicle.year, vehicle.trim].filter(Boolean).join(' ') : '차량 정보 없음';
}

function destinationText(ctx, order) {
  const shop = ctx.shops.find((item) => item.id === order.destination || item.name === order.destination);
  return shop ? `${shop.name} · ${shop.area}` : order.destination;
}

function badge(ctx, stage) {
  const tone = ['confirmed', 'canceled', 'refunded'].includes(stage)
    ? 'done'
    : stage === 'delivered'
      ? 'todo'
      : 'going';
  return `<span class="badge ac-badge" data-tone="${tone}">${ctx.esc(stageLabel(ctx, stage))}</span>`;
}

function counterpartLink(ctx, order) {
  if (order.settled || !COUNTERPART[order.stage]) return '';
  const [page, tab, label] = COUNTERPART[order.stage];
  const params = page === 'partner' ? { tab, seller: order.seller, id: order.id } : { tab, id: order.id };
  return `<p class="ac-counterpart"><a class="text-link" href="${ctx.esc(ctx.url(page, params))}">${label}</a></p>`;
}

function reasonText(order) {
  const label = order.stage === 'canceled' ? '취소' : isReturn(order) ? '반품' : '교환';
  return `${label} 사유`;
}

function links(ctx, items) {
  return `<nav class="ac-links" aria-label="관련 화면">${items
    .map(([page, label]) => `<a class="text-link" href="${ctx.esc(ctx.url(page, {}))}">${label}</a>`)
    .join('')}</nav>`;
}

function textProblem(text) {
  if (!text) return '내용을 입력하세요.';
  if (/[\w.+-]+@[\w-]+\.\w+/.test(text) || /https?:\/\/|www\./i.test(text) || /(?:\d[\s.-]*){7,}/.test(text)) {
    return '이메일, 링크, 전화번호처럼 긴 숫자는 빼고 적어 주세요.';
  }
  return '';
}

function showProblem(form, message) {
  const field = form.elements.text;
  form.querySelector('.ac-error').textContent = message;
  field.setAttribute('aria-invalid', 'true');
  field.focus();
}

function clearProblem(form) {
  const error = form?.querySelector('.ac-error');
  if (!error?.textContent) return;
  error.textContent = '';
  form.elements.text.removeAttribute('aria-invalid');
}

function addPhrase(button) {
  const field = button.closest('form').elements.text;
  const phrase = button.textContent;
  if (!field.value.includes(phrase)) {
    const next = `${field.value.trim()} ${phrase}`.trim();
    if (next.length <= field.maxLength) field.value = next;
  }
  field.dispatchEvent(new Event('input', { bubbles: true }));
  field.focus();
}

const phraseButtons = (ctx, phrases) =>
  `<div class="ac-chips">${phrases
    .map((phrase) => `<button type="button" class="ac-chip" data-act="phrase">${ctx.esc(phrase)}</button>`)
    .join('')}</div>`;

/* 주문·배송 */

function renderOrders(ctx) {
  if (ui.filter === null) {
    const wanted = ctx.params.get('filter');
    ui.filter = FILTERS.some(([key]) => key === wanted) ? wanted : 'all';
  }
  const { orders } = ctx.data;
  const head = `<header class="ac-head"><h1 class="page-title">주문·배송</h1>
    ${links(ctx, [
      ['requests', '받은 견적'],
      ['help', '고객센터'],
    ])}</header>`;

  if (!orders.length) {
    mount(
      ctx,
      `${head}<div class="empty ac-empty"><h2>아직 구매한 부품이 없습니다</h2>
      <p class="muted">필요한 부품을 고르면 판매처들이 견적을 보냅니다.</p>
      <div class="actions"><a class="btn primary" href="${ctx.esc(ctx.url('parts', {}))}">부품 찾기</a>
      <a class="btn secondary" href="${ctx.esc(ctx.url('requests', {}))}">받은 견적 보기</a></div></div>`,
      {},
    );
    return;
  }

  const tabs = FILTERS.map(([key, label, stages]) => {
    const count = stages ? orders.filter((order) => stages.includes(order.stage)).length : orders.length;
    return `<button type="button" id="ac-filter-${key}" class="ac-tab" data-act="filter" data-key="${key}" aria-pressed="${ui.filter === key}">${label} <b>${count}</b></button>`;
  }).join('');

  const view = mount(
    ctx,
    `${head}
    <div class="ac-tools">
      <div class="ac-tabs" role="group" aria-label="주문 상태">${tabs}</div>
      <label class="ac-search"><span class="ac-sr">주문·배송 검색</span>
        <input id="ac-query" type="search" name="query" placeholder="부품, 판매처, 주문번호" value="${ctx.esc(ui.query)}" autocomplete="off"></label>
    </div>
    <div class="ac-results"></div>`,
    {
      click(act, target) {
        if (act === 'filter') ui.filter = target.dataset.key;
        else if (act === 'reset') {
          ui.filter = 'all';
          ui.query = '';
          view.querySelector('#ac-query').value = '';
        } else return;
        const next = new URL(location.href);
        if (ui.filter === 'all') next.searchParams.delete('filter');
        else next.searchParams.set('filter', ui.filter);
        history.replaceState(history.state, '', next);
        view
          .querySelectorAll('.ac-tab')
          .forEach((tab) => tab.setAttribute('aria-pressed', tab.dataset.key === ui.filter));
        paint();
        if (act === 'reset') view.querySelector('#ac-query').focus();
      },
      input(field) {
        if (field.name !== 'query') return;
        ui.query = field.value;
        paint();
      },
    },
  );

  const tabsBox = view.querySelector('.ac-tabs');
  tabsBox.scrollLeft = tabsBox.querySelector('[aria-pressed="true"]').offsetLeft;

  const paint = () => {
    view.querySelector('.ac-results').innerHTML = orderResults(ctx);
  };
  paint();
}

function orderResults(ctx) {
  const stages = FILTERS.find(([key]) => key === ui.filter)[2];
  const query = ui.query.trim().toLowerCase();
  const found = ctx.data.orders
    .filter(
      (order) =>
        (!stages || stages.includes(order.stage)) &&
        (!query || `${partName(ctx, order)} ${order.seller} ${order.id}`.toLowerCase().includes(query)),
    )
    .sort((a, b) => b.created.localeCompare(a.created) || numberOf(b.id) - numberOf(a.id));

  const count = `<p class="ac-count muted" role="status">${found.length}건</p>`;
  if (!found.length) {
    return `${count}<div class="empty ac-empty"><h2>조건에 맞는 주문이 없습니다</h2>
      <button type="button" class="btn secondary" data-act="reset">전체 주문 보기</button></div>`;
  }
  return `${count}<ul class="ac-orders">${found.map((order) => orderRow(ctx, order)).join('')}</ul>`;
}

function orderRow(ctx, order) {
  const { esc, url, won } = ctx;
  const detail = esc(url('order', { id: order.id }));
  const reorder = `<a class="btn secondary" href="${esc(url('request', { part: order.part, vehicle: order.vehicle }))}">다시 견적 받기</a>`;
  let action = `<a class="btn secondary" href="${detail}">주문 보기</a>`;
  if (order.stage === 'delivered') action = `<a class="btn primary" href="${detail}">도착 확인하기</a>`;
  else if (order.stage === 'confirmed') {
    action = `<a class="btn ${order.review ? 'secondary' : 'primary'}" href="${esc(url('order', { id: order.id, open: 'review' }))}">${order.review ? '후기 고치기' : '후기 쓰기'}</a>${reorder}`;
  } else if (['canceled', 'refunded'].includes(order.stage)) action = reorder;

  return `<li class="panel ac-order">
    <a class="ac-thumb" href="${detail}" tabindex="-1" aria-hidden="true"><img src="${esc(ctx.partImage(order.part))}" alt="" loading="lazy"></a>
    <div class="ac-order-main">
      <p class="ac-meta">${badge(ctx, order.stage)}<span>${esc(order.created)}</span><span>${esc(order.id)}</span></p>
      <h2><a href="${detail}">${esc(partName(ctx, order))}</a></h2>
      <p class="muted">${esc(vehicleText(ctx, order.vehicle))} · ${esc(order.seller)} · ${esc(order.qty)}개</p>
    </div>
    <div class="ac-order-side"><strong>${won(ctx.orderTotal(order))}</strong><div class="ac-order-actions">${action}</div></div>
  </li>`;
}

/* 주문 상세 */

function renderOrder(ctx) {
  const { esc, url, won } = ctx;
  const order = findOrder(ctx, ctx.params.get('id'));
  if (!order) {
    mount(
      ctx,
      `<header class="ac-head"><h1 class="page-title">주문을 찾을 수 없습니다</h1></header>
      <div class="empty ac-empty"><p class="muted">주문번호를 확인해 주세요. 초기화한 주문은 조회할 수 없습니다.</p>
      <div class="actions"><a class="btn primary" href="${esc(url('orders', {}))}">주문·배송 보기</a>
      <a class="btn secondary" href="${esc(url('', {}))}">홈으로</a></div></div>`,
      {},
    );
    return;
  }

  if (ui.panel === undefined) openPanel(ctx.params.get('open'), order);
  if (ui.panel && !PANEL_STAGES[ui.panel].includes(order.stage)) closePanel();

  const part = partOf(ctx, order);
  const quote = quoteOf(ctx, order);
  const [title, text] = STATUS[order.stage] ?? [stageLabel(ctx, order.stage), ''];
  const refund = {
    canceled: '취소 금액',
    refunded: '환불 금액',
    returnRequested: '환불 예정',
    returned: '환불 예정',
  }[order.stage];
  const mentionsOrder = new RegExp(`${order.id}(?!\\d)`);
  const logs = ctx.data.logs.filter((log) => mentionsOrder.test(log.message));

  mount(
    ctx,
    `
    <a class="text-link ac-back" href="${esc(url('orders', {}))}">주문·배송</a>
    <header class="ac-head"><h1 class="page-title">주문 ${esc(order.id)}</h1>${badge(ctx, order.stage)}</header>
    <div class="ac-layout">
      <div class="ac-column">
        <section class="panel ac-status" aria-labelledby="ac-status-title">
          <h2 id="ac-status-title" tabindex="-1" data-focus>${esc(title)}</h2>
          <p class="muted">${esc(order.stage === 'confirmed' && order.review ? '남긴 후기는 언제든 고칠 수 있습니다.' : text)}</p>
          ${timeline(ctx, order)}
          ${refund ? `<p class="ac-refund"><span>${refund}</span><strong>${won(ctx.orderTotal(order))}</strong></p>` : ''}
          ${order.reason && !ui.panel ? `<p class="ac-reason"><span class="muted">${reasonText(order)}</span> ${esc(order.reason)}</p>` : ''}
          ${ui.panel ? panelForm(ctx, order) : statusActions(ctx, order)}
          ${counterpartLink(ctx, order)}
        </section>
        ${
          order.review && ui.panel !== 'review'
            ? `<section class="panel ac-review"><h2>내 후기</h2>
          <p class="ac-stars-text" role="img" aria-label="별점 5점 중 ${esc(order.review.stars)}점">${stars(order.review.stars)}</p>
          <p class="ac-review-text">${esc(order.review.text)}</p></section>`
            : ''
        }
        <section class="panel ac-item">
          <h2>구매한 부품</h2>
          <div class="ac-item-row">
            <img src="${esc(ctx.partImage(order.part))}" alt="${esc(part?.name ?? '부품')}">
            <div><h3>${part ? `<a href="${esc(url('part', { id: part.id }))}">${esc(part.name)}</a>` : '부품'}</h3>
              ${part ? `<p class="muted">${esc(part.code)} · ${esc(part.spec)}</p>` : ''}
              <dl class="ac-facts">
                ${fact(ctx, '차량', vehicleText(ctx, order.vehicle))}
                ${quote ? fact(ctx, '부품 상태', `${quote.condition} · ${quote.brand}`) : ''}
                ${fact(ctx, '판매처', order.seller)}
                ${fact(ctx, '받는 곳', destinationText(ctx, order))}
                ${fact(ctx, '송장번호', order.tracking || (order.stage === 'canceled' ? '없음' : '발송 전'))}
              </dl>
            </div>
          </div>
          <div class="actions">
            <a class="btn secondary" href="${esc(url('request', { part: order.part, vehicle: order.vehicle }))}">같은 부품 견적 받기</a>
            <a class="btn secondary" href="${esc(url('chat', { id: order.requestId, seller: order.seller }))}">판매처와 채팅</a>
            <a class="btn secondary" href="${esc(url('help', { order: order.id }))}">고객센터 문의</a>
          </div>
        </section>
        ${
          logs.length
            ? `<details class="panel ac-logs"><summary>처리 기록 ${logs.length}건</summary><ul>${logs
                .map((log) => `<li><time>${esc(log.at)}</time><span>${esc(log.message)}</span></li>`)
                .join('')}</ul></details>`
            : ''
        }
      </div>
      ${receipt(ctx, order, quote, refund)}
    </div>`,
    {
      click: (act, target) => orderAction(ctx, order.id, act, target),
      submit: (form) => submitPanel(ctx, order.id, form),
      input(field) {
        if (!ui.draft || !(field.name in ui.draft)) return;
        ui.draft[field.name] = field.name === 'stars' ? Number(field.value) : field.value;
        if (field.name === 'text') clearProblem(field.form);
      },
    },
  );
}

const isReturn = (order) => ['returnRequested', 'returned', 'refunded'].includes(order.stage);
const stars = (count) => '★'.repeat(count) + '☆'.repeat(5 - count);
const fact = (ctx, label, value) => `<div><dt>${label}</dt><dd>${ctx.esc(value)}</dd></div>`;

function timeline(ctx, order) {
  let flow = ['paid', 'shipping', 'delivered', 'confirmed'];
  if (order.stage === 'canceled') flow = ['paid', 'canceled'];
  else if (isReturn(order)) flow = ['paid', 'delivered', 'returnRequested', 'returned', 'refunded'];
  else if (order.reason || ['exchangeRequested', 'exchanging'].includes(order.stage)) {
    flow = ['paid', 'exchangeRequested', 'exchanging', 'shipping', 'delivered', 'confirmed'];
  }
  const current = flow.indexOf(order.stage);
  return `<ol class="ac-timeline" aria-label="주문 진행 상태">${flow
    .map(
      (stage, index) => `
    <li data-state="${index < current ? 'past' : index === current ? 'now' : 'next'}"${index === current ? ' aria-current="step"' : ''}>
      <span>${ctx.esc(stageLabel(ctx, stage))}</span>${stage === 'paid' ? `<small>${ctx.esc(order.created)}</small>` : ''}</li>`,
    )
    .join('')}</ol>`;
}

function statusActions(ctx, order) {
  const button = (act, label, kind = 'secondary') =>
    `<button type="button" class="btn ${kind}" data-act="${act}">${label}</button>`;
  const buttons = {
    paid: button('cancel', '주문 취소'),
    delivered:
      button('confirm', '구매 확정', 'primary') + button('return', '반품 요청') + button('exchange', '교환 요청'),
    returnRequested: button('reason', '사유 고치기') + button('withdraw', '반품 요청 취소'),
    exchangeRequested: button('reason', '사유 고치기') + button('withdraw', '교환 요청 취소'),
    confirmed: button(
      'review',
      order.review ? '후기 고치기' : '후기 쓰기',
      order.review ? 'secondary' : 'primary',
    ),
  }[order.stage];
  return buttons ? `<div class="actions ac-status-actions">${buttons}</div>` : '';
}

function panelForm(ctx, order) {
  const { esc } = ctx;
  if (ui.panel === 'review') {
    return `<form class="ac-form">
      <fieldset class="ac-stars"><legend>별점</legend><div>${[1, 2, 3, 4, 5]
        .map(
          (count) => `
        <label><input type="radio" id="ac-star-${count}" name="stars" value="${count}" required${ui.draft.stars === count ? ' checked' : ''}><span aria-hidden="true">★</span><span class="ac-sr">${count}점</span></label>`,
        )
        .join('')}</div></fieldset>
      <div class="field"><label for="ac-review-text">후기</label>
        <textarea id="ac-review-text" name="text" rows="4" maxlength="200" aria-describedby="ac-review-error" placeholder="이름이나 연락처는 빼고 적어 주세요">${esc(ui.draft.text)}</textarea></div>
      ${phraseButtons(ctx, REVIEW_PHRASES)}
      <p class="ac-error" id="ac-review-error" role="alert"></p>
      <div class="actions"><button class="btn primary">${order.review ? '후기 수정' : '후기 등록'}</button>
        <button type="button" class="btn secondary" data-act="close">닫기</button></div>
    </form>`;
  }

  const kind = ui.panel === 'reason' ? (order.stage === 'returnRequested' ? 'return' : 'exchange') : ui.panel;
  const word = kind === 'return' ? '반품' : '교환';
  const reasons = REASONS[kind];
  const options =
    ui.panel === 'reason' && order.reason && !reasons.includes(order.reason)
      ? [order.reason, ...reasons]
      : reasons;
  return `<form class="ac-form">
    <fieldset class="ac-reasons"><legend>${word} 사유</legend>${options
      .map(
        (reason, index) => `
      <label><input type="radio" id="ac-reason-${index}" name="reason" value="${esc(reason)}" required${ui.draft.reason === reason ? ' checked' : ''}><span>${esc(reason)}</span></label>`,
      )
      .join('')}</fieldset>
    <div class="actions"><button class="btn primary">${ui.panel === 'reason' ? '사유 저장' : `${word} 요청하기`}</button>
      <button type="button" class="btn secondary" data-act="close">닫기</button></div>
  </form>`;
}

function openPanel(name, order) {
  if (!Object.hasOwn(PANEL_STAGES, name ?? '') || !PANEL_STAGES[name].includes(order.stage)) {
    closePanel();
    return;
  }
  ui.panel = name;
  ui.draft =
    name === 'review'
      ? { stars: order.review?.stars ?? 0, text: order.review?.text ?? '' }
      : { reason: name === 'reason' ? order.reason : '' };
}

function closePanel() {
  ui.panel = null;
  ui.draft = null;
}

// 확인창이 떠 있는 동안 상태가 바뀔 수 있어 저장 직전에 다시 확인한다.
function changeOrder(ctx, id, stages, change, log, toast) {
  const order = findOrder(ctx, id);
  if (!order || !stages.includes(order.stage)) {
    closePanel();
    render(ctx);
    ctx.notify('주문 상태가 바뀌었습니다. 현재 상태를 확인하세요.');
    return;
  }
  change(order);
  closePanel();
  commit(ctx, log, toast);
}

async function orderAction(ctx, id, act, target) {
  const order = findOrder(ctx, id);
  if (!order) {
    render(ctx);
    return;
  }

  if (act === 'phrase') addPhrase(target);
  else if (act === 'print') window.print();
  else if (Object.hasOwn(PANEL_STAGES, act)) {
    openPanel(act, order);
    render(ctx);
    (ctx.root.querySelector('.ac-form input:checked') ?? ctx.root.querySelector('.ac-form input'))?.focus();
  } else if (act === 'close') {
    closePanel();
    render(ctx);
    ctx.root.querySelector('[data-focus]')?.focus({ preventScroll: true });
  } else if (act === 'cancel') {
    if (
      !(await ctx.ask(
        `주문을 취소할까요? ${ctx.won(ctx.orderTotal(order))}을 환불 처리합니다. 실제 청구는 없습니다.`,
      ))
    )
      return;
    changeOrder(
      ctx,
      id,
      ['paid'],
      (item) => {
        item.stage = 'canceled';
      },
      `${id} 주문 취소`,
      '주문을 취소했습니다.',
    );
  } else if (act === 'confirm') {
    if (!(await ctx.ask('구매를 확정할까요? 확정하면 반품이나 교환을 요청할 수 없습니다.'))) return;
    changeOrder(
      ctx,
      id,
      ['delivered'],
      (item) => {
        item.stage = 'confirmed';
      },
      `${id} 구매 확정`,
      '구매를 확정했습니다.',
    );
  } else if (act === 'withdraw') {
    const { stage } = order;
    const word = stage === 'returnRequested' ? '반품' : '교환';
    if (!(await ctx.ask(`${word} 요청을 취소할까요? 배송 완료 상태로 돌아갑니다.`))) return;
    changeOrder(
      ctx,
      id,
      stage === 'returnRequested' ? ['returnRequested'] : ['exchangeRequested'],
      (item) => {
        item.stage = 'delivered';
        item.reason = '';
      },
      `${id} ${word} 요청 취소`,
      `${word} 요청을 취소했습니다.`,
    );
  }
}

function submitPanel(ctx, id, form) {
  const { panel } = ui;
  if (!panel) return;
  const values = new FormData(form);

  if (panel === 'review') {
    const text = values.get('text').trim();
    const problem = textProblem(text);
    if (problem) {
      showProblem(form, problem);
      return;
    }
    const edited = Boolean(findOrder(ctx, id)?.review);
    changeOrder(
      ctx,
      id,
      PANEL_STAGES.review,
      (order) => {
        order.review = { stars: Number(values.get('stars')), text };
      },
      `${id} 후기 ${edited ? '수정' : '등록'}`,
      edited ? '후기를 고쳤습니다.' : '후기를 등록했습니다.',
    );
    return;
  }

  const reason = values.get('reason');
  if (panel === 'reason') {
    changeOrder(
      ctx,
      id,
      PANEL_STAGES.reason,
      (order) => {
        order.reason = reason;
      },
      `${id} 요청 사유 수정`,
      '사유를 고쳤습니다.',
    );
    return;
  }
  const word = panel === 'return' ? '반품' : '교환';
  changeOrder(
    ctx,
    id,
    PANEL_STAGES[panel],
    (order) => {
      order.stage = panel === 'return' ? 'returnRequested' : 'exchangeRequested';
      order.reason = reason;
    },
    `${id} ${word} 요청`,
    `${word} 요청을 보냈습니다.`,
  );
}

function receipt(ctx, order, quote, refund) {
  const { esc, won } = ctx;
  const row = (label, value) => `<div><dt>${label}</dt><dd>${value}</dd></div>`;
  return `<aside class="panel ac-receipt" aria-labelledby="ac-receipt-title">
    <header><h2 id="ac-receipt-title">영수증</h2><span>RPM</span></header>
    <dl>
      ${row('주문번호', esc(order.id))}
      ${row('주문일', esc(order.created))}
      ${row('판매처', esc(order.seller))}
      ${row('받는 곳', esc(destinationText(ctx, order)))}
    </dl>
    <dl>
      ${row(`${esc(partName(ctx, order))}${quote ? ` (${esc(quote.condition)})` : ''}`, `${won(order.price)} × ${esc(order.qty)}`)}
      ${row('부품 금액', won(order.price * order.qty))}
      ${row('배송비', order.shipping ? won(order.shipping) : '무료')}
    </dl>
    <dl class="ac-total">
      ${row('결제 금액', won(ctx.orderTotal(order)))}
      ${row('결제 방법', esc(order.method))}
      ${refund ? row(refund, `−${won(ctx.orderTotal(order))}`) : ''}
    </dl>
    <p class="muted">실제 결제나 환불은 발생하지 않습니다.</p>
    <button type="button" class="btn secondary" data-act="print">영수증 인쇄</button>
  </aside>`;
}

/* 고객센터 */

function renderHelp(ctx) {
  const { esc, url, data } = ctx;
  const inquiries = data.inquiries ?? [];
  const fromOrder = findOrder(ctx, ctx.params.get('order'));
  const firstRender = ui.inquiry === null;
  if (firstRender)
    ui.inquiry = { topic: fromOrder ? topicFor(fromOrder) : '배송', order: fromOrder?.id ?? '', text: '' };
  if (ui.inquiry.order && !findOrder(ctx, ui.inquiry.order)) ui.inquiry.order = '';
  if (ui.inquiryOpen === undefined) ui.inquiryOpen = ctx.params.get('inquiry') ?? inquiries.at(-1)?.id ?? null;

  const view = mount(
    ctx,
    `
    <header class="ac-head"><h1 class="page-title">고객센터</h1>
      ${links(ctx, [
        ['', '홈'],
        ['orders', '주문·배송'],
        ['requests', '받은 견적'],
      ])}</header>
    <section class="ac-section" aria-labelledby="ac-flow-title"><h2 id="ac-flow-title">부품을 받기까지</h2>${serviceFlow(ctx)}</section>
    <section class="ac-section" aria-labelledby="ac-faq-title">
      <div class="ac-section-head"><h2 id="ac-faq-title">자주 묻는 질문</h2>
        <div class="ac-tabs" role="group" aria-label="질문 종류">${FAQ_GROUPS.map(
          (group, index) =>
            `<button type="button" id="ac-faq-group-${index}" class="ac-tab" data-act="faq-group" data-key="${group}" aria-pressed="${ui.faqGroup === group}">${group}</button>`,
        ).join('')}</div></div>
      <div class="ac-faq">${faqItems(ctx)
        .map((item, index) =>
          ui.faqGroup !== '전체' && ui.faqGroup !== item.group
            ? ''
            : `
        <details data-faq="${index}"${ui.faqOpen.has(index) ? ' open' : ''}><summary>${item.q}</summary>
          <div><p>${item.a}</p><a class="text-link" href="${esc(item.href)}">${esc(item.link)}</a></div></details>`,
        )
        .join('')}</div>
    </section>
    <section class="ac-section ac-support" id="ac-inquiry" aria-labelledby="ac-inquiry-title">
      <div class="panel">
        <h2 id="ac-inquiry-title">문의하기</h2>
        <form class="ac-form">
          <div class="field"><label for="ac-topic">문의 종류</label>
            <select id="ac-topic" name="topic">${Object.keys(TOPICS)
              .map((topic) => `<option${topic === ui.inquiry.topic ? ' selected' : ''}>${topic}</option>`)
              .join('')}</select></div>
          <div class="field"><label for="ac-order">주문</label>
            <select id="ac-order" name="order"><option value="">선택하지 않음</option>${data.orders
              .map(
                (order) =>
                  `<option value="${esc(order.id)}"${order.id === ui.inquiry.order ? ' selected' : ''}>${esc(order.id)} · ${esc(partName(ctx, order))} · ${esc(stageLabel(ctx, order.stage))}</option>`,
              )
              .join('')}</select></div>
          <div class="field"><label for="ac-inquiry-text">내용</label>
            <textarea id="ac-inquiry-text" name="text" rows="4" maxlength="300" aria-describedby="ac-inquiry-error" placeholder="이름이나 연락처는 빼고 적어 주세요">${esc(ui.inquiry.text)}</textarea></div>
          <div class="ac-topic-phrases">${phraseButtons(ctx, TOPICS[ui.inquiry.topic])}</div>
          <p class="ac-error" id="ac-inquiry-error" role="alert"></p>
          <div class="actions"><button class="btn primary">문의 등록</button></div>
          <p class="muted ac-note">문의는 전송되지 않고 이 브라우저에만 저장됩니다.</p>
        </form>
      </div>
      <div class="panel">
        <h2 tabindex="-1" data-focus>내 문의 <span class="ac-number">${inquiries.length}</span></h2>
        ${
          inquiries.length
            ? `<ul class="ac-inquiries">${[...inquiries]
                .reverse()
                .map((item) => inquiryItem(ctx, item))
                .join('')}</ul>`
            : '<div class="empty ac-empty"><p>아직 남긴 문의가 없습니다.</p></div>'
        }
      </div>
    </section>`,
    {
      click: (act, target) => helpAction(ctx, act, target),
      submit: (form) => submitInquiry(ctx, form),
      input(field) {
        if (!(field.name in ui.inquiry)) return;
        ui.inquiry[field.name] = field.value;
        if (field.name === 'topic')
          field.form.querySelector('.ac-topic-phrases').innerHTML = phraseButtons(ctx, TOPICS[field.value]);
        if (field.name === 'text') clearProblem(field.form);
      },
    },
  );

  // toggle 이벤트는 버블링하지 않으므로 캡처 단계에서 받는다.
  view.addEventListener(
    'toggle',
    (event) => {
      const index = Number(event.target.dataset.faq);
      if (event.target.open) ui.faqOpen.add(index);
      else ui.faqOpen.delete(index);
    },
    true,
  );

  if (firstRender && (fromOrder || ctx.params.has('inquiry'))) {
    requestAnimationFrame(() => document.getElementById('ac-inquiry')?.scrollIntoView({ block: 'start' }));
  }
}

function topicFor(order) {
  if (['paid', 'canceled', 'returned', 'refunded'].includes(order.stage)) return '취소·환불';
  if (['delivered', 'returnRequested', 'exchangeRequested', 'exchanging'].includes(order.stage))
    return '반품·교환';
  return order.stage === 'shipping' ? '배송' : '기타';
}

function serviceFlow(ctx) {
  const { requests, orders } = ctx.data;
  const open = requests.filter((request) => !request.orderId);
  const at = (...stages) => orders.filter((order) => stages.includes(order.stage));
  const steps = [
    ['구매자', '견적 요청', '차량과 부품을 고릅니다', ctx.url('request', { part: 'disc' }), 0],
    [
      '판매처',
      '견적 보내기',
      '가격과 배송일을 제안합니다',
      ctx.url('partner', { tab: 'requests' }),
      open.filter((request) => !request.quotes.length).length,
    ],
    [
      '구매자',
      '비교하고 결제',
      '마음에 드는 견적을 고릅니다',
      ctx.url('requests', {}),
      open.filter((request) => request.quotes.length).length,
    ],
    [
      '판매처',
      '부품 발송',
      '정비소로 부품을 보냅니다',
      ctx.url('partner', { tab: 'orders' }),
      at('paid', 'exchanging').length,
    ],
    [
      '구매자',
      '구매 확정',
      '부품을 확인하고 후기를 씁니다',
      ctx.url('orders', { filter: 'active' }),
      at('delivered').length,
    ],
    [
      '관리자',
      '판매처 정산',
      '확정된 주문을 정산합니다',
      ctx.url('admin', { tab: 'payments' }),
      at('confirmed').filter((order) => !order.settled).length,
    ],
  ];
  return `<ol class="ac-flow">${steps
    .map(
      ([who, title, text, href, count]) => `
    <li data-who="${who}"><a href="${ctx.esc(href)}"><span class="ac-who">${who}</span><strong>${title}</strong><span class="ac-flow-text">${text}</span>
      ${count ? `<span class="ac-flow-count">지금 ${count}건</span>` : ''}</a></li>`,
    )
    .join('')}</ol>`;
}

function faqItems(ctx) {
  const { url, data } = ctx;
  const quoted = data.requests.find((request) => !request.orderId && request.quotes.length);
  const orderLink = (stages, label) => {
    const order = data.orders.find((item) => stages.includes(item.stage));
    return order
      ? { href: url('order', { id: order.id }), link: `${order.id} ${label}` }
      : { href: url('orders', {}), link: '주문·배송 보기' };
  };
  return [
    {
      group: '견적',
      q: '어떤 견적을 골라야 하나요?',
      a: '부품값에 배송비를 더한 금액과 도착일, 부품 상태를 함께 비교하세요.',
      ...(quoted
        ? { href: url('quotes', { id: quoted.id }), link: `${quoted.id} 견적 비교하기` }
        : { href: url('requests', {}), link: '받은 견적 보기' }),
    },
    {
      group: '견적',
      q: '부품 상태를 ‘무관’으로 고르면 어떻게 되나요?',
      a: '신품과 재생품 견적을 모두 받을 수 있습니다.',
      href: url('request', { part: 'disc' }),
      link: '견적 요청하기',
    },
    {
      group: '주문',
      q: '실제로 결제되나요?',
      a: '아니요. 실제로 청구되는 금액은 없습니다.',
      href: url('orders', {}),
      link: '주문·배송 보기',
    },
    {
      group: '주문',
      q: '주문은 언제까지 취소할 수 있나요?',
      a: '판매처가 부품을 발송하기 전까지 취소할 수 있습니다.',
      ...orderLink(['paid'], '취소하러 가기'),
    },
    {
      group: '주문',
      q: '배송 상태는 누가 바꾸나요?',
      a: '판매처의 주문·배송 메뉴에서 발송과 배송 완료를 처리합니다.',
      href: url('partner', { tab: 'orders' }),
      link: '판매처 화면 열기',
    },
    {
      group: '반품·교환',
      q: '반품이나 교환은 언제 요청하나요?',
      a: '부품이 도착한 뒤 구매를 확정하기 전에 요청하세요.',
      ...orderLink(['delivered'], '반품·교환하러 가기'),
    },
    {
      group: '반품·교환',
      q: '요청을 잘못 보냈습니다',
      a: '판매처가 처리하기 전이면 사유를 고치거나 요청을 취소할 수 있습니다.',
      ...orderLink(['returnRequested', 'exchangeRequested'], '요청 고치기'),
    },
    {
      group: '반품·교환',
      q: '환불은 언제 되나요?',
      a: '취소하면 바로, 반품하면 판매처가 부품을 받은 뒤 환불 상태로 바뀝니다.',
      ...orderLink(['returned', 'refunded', 'canceled'], '환불 상태 보기'),
    },
  ];
}

function inquiryItem(ctx, item) {
  const { esc, url } = ctx;
  const open = ui.inquiryOpen === item.id;
  const button = (act, label, kind) =>
    `<button type="button" class="btn ${kind}" data-act="${act}" data-id="${esc(item.id)}">${label}</button>`;
  const actions =
    {
      접수: button('answer', '자동 답변 보기', 'primary') + button('remove', '문의 취소', 'secondary'),
      '답변 완료': button('resolve', '해결됐습니다', 'secondary'),
    }[item.status] ?? '';
  return `<li>
    <button type="button" class="ac-inquiry-head" id="ac-inquiry-${esc(item.id)}" data-act="toggle" data-id="${esc(item.id)}" aria-expanded="${open}">
      <span class="badge ac-badge" data-tone="${{ 접수: 'going', '답변 완료': 'todo' }[item.status] ?? 'done'}">${esc(item.status)}</span>
      <strong>${esc(item.topic)}</strong><span class="muted">${esc(item.created)}</span></button>
    ${
      open
        ? `<div class="ac-inquiry-body">
      <p class="ac-question">${esc(item.text)}</p>
      ${item.orderId ? `<a class="text-link" href="${esc(url('order', { id: item.orderId }))}">주문 ${esc(item.orderId)}</a>` : ''}
      ${item.reply ? `<div class="ac-reply"><strong>자동 답변</strong><p>${esc(item.reply)}</p></div>` : ''}
      ${actions ? `<div class="actions">${actions}</div>` : ''}
    </div>`
        : ''
    }</li>`;
}

function replyFor(ctx, item) {
  const order = findOrder(ctx, item.orderId);
  const state = order ? `${order.id} 주문은 지금 ‘${stageLabel(ctx, order.stage)}’ 상태입니다. ` : '';
  if (item.topic === '견적')
    return `${state}받은 견적에서 가격과 배송일을 비교할 수 있습니다. 조건을 바꾸려면 새로 요청하세요.`;
  if (item.topic === '배송') {
    if (!order) return '주문 상세에서 받는 곳과 송장번호를 확인할 수 있습니다.';
    const shipment = order.tracking
      ? `송장번호는 ${order.tracking}입니다.`
      : order.stage === 'paid'
        ? '판매처가 발송하면 송장번호가 표시됩니다.'
        : '등록된 송장번호는 없습니다.';
    return `${state}받는 곳은 ${destinationText(ctx, order)}입니다. ${shipment}`;
  }
  if (item.topic === '취소·환불') {
    if (!order)
      return '발송 전 주문은 주문 상세에서 바로 취소할 수 있습니다. 발송된 뒤에는 도착 후 반품을 요청하세요.';
    if (order.stage === 'paid') return `${state}아직 발송 전이라 주문 상세에서 바로 취소할 수 있습니다.`;
    if (['canceled', 'refunded'].includes(order.stage))
      return `${state}환불 금액은 ${ctx.won(ctx.orderTotal(order))}입니다.`;
    if (order.stage === 'returned') return `${state}판매처가 환불을 처리하면 끝납니다.`;
    if (order.stage === 'confirmed') return `${state}구매를 확정한 주문은 취소할 수 없습니다.`;
    if (order.stage === 'delivered') return `${state}주문 상세에서 반품을 요청하세요.`;
    return order.stage === 'shipping'
      ? `${state}도착한 뒤 반품을 요청할 수 있습니다.`
      : `${state}판매처가 요청을 처리할 때까지 기다려 주세요.`;
  }
  if (item.topic === '반품·교환') {
    if (!order) return '부품이 도착하면 주문 상세에서 반품이나 교환을 요청할 수 있습니다.';
    if (order.stage === 'delivered')
      return `${state}주문 상세에서 반품이나 교환 사유를 고르면 판매처에게 전달됩니다.`;
    if (['returnRequested', 'exchangeRequested'].includes(order.stage))
      return `${state}판매처가 처리하기 전까지 사유를 고치거나 요청을 취소할 수 있습니다.`;
    if (['paid', 'shipping'].includes(order.stage)) return `${state}부품이 도착한 뒤 요청할 수 있습니다.`;
    return `${state}자세한 내용은 주문 상세에서 확인하세요.`;
  }
  return `${state}${order ? '자세한 내용은 주문 상세에서 확인하세요.' : '견적 요청, 결제, 배송, 구매 확정 순서로 진행됩니다. 위의 단계를 누르면 해당 화면이 열립니다.'}`;
}

function submitInquiry(ctx, form) {
  const text = form.elements.text.value.trim();
  const problem = textProblem(text);
  if (problem) {
    showProblem(form, problem);
    return;
  }
  const inquiries = (ctx.data.inquiries ??= []);
  const id = `I-${Math.max(1000, ...inquiries.map((item) => numberOf(item.id))) + 1}`;
  inquiries.push({
    id,
    topic: form.elements.topic.value,
    orderId: form.elements.order.value || null,
    text,
    created: ctx.stamp(),
    status: '접수',
    reply: '',
  });
  ui.inquiryOpen = id;
  ui.inquiry.text = '';
  if (commit(ctx, `${id} 문의 등록`, '문의를 등록했습니다.')) {
    document.getElementById(`ac-inquiry-${id}`)?.scrollIntoView({ block: 'nearest' });
  }
}

async function helpAction(ctx, act, target) {
  const { id, key } = target.dataset;
  if (act === 'phrase') addPhrase(target);
  else if (act === 'faq-group') {
    ui.faqGroup = key;
    render(ctx);
  } else if (act === 'toggle') {
    ui.inquiryOpen = ui.inquiryOpen === id ? null : id;
    render(ctx);
  } else if (act === 'answer') {
    changeInquiry(
      ctx,
      id,
      '접수',
      (item) => {
        item.reply = replyFor(ctx, item);
        item.status = '답변 완료';
      },
      `${id} 자동 답변`,
      '답변이 도착했습니다.',
    );
  } else if (act === 'resolve') {
    changeInquiry(
      ctx,
      id,
      '답변 완료',
      (item) => {
        item.status = '종료';
      },
      `${id} 문의 종료`,
      '문의를 마쳤습니다.',
    );
  } else if (act === 'remove') {
    if (!(await ctx.ask('문의를 취소할까요? 내 문의 목록에서 지워집니다.'))) return;
    changeInquiry(
      ctx,
      id,
      '접수',
      (item) => {
        ctx.data.inquiries = ctx.data.inquiries.filter((other) => other !== item);
      },
      `${id} 문의 취소`,
      '문의를 취소했습니다.',
    );
  }
}

function changeInquiry(ctx, id, status, change, log, toast) {
  const item = ctx.data.inquiries?.find((entry) => entry.id === id);
  if (item?.status !== status) {
    render(ctx);
    ctx.notify('문의 상태가 바뀌었습니다. 다시 확인하세요.');
    return;
  }
  change(item);
  commit(ctx, log, toast);
}
