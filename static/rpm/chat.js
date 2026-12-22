// Conversations stay on the request, including after checkout and bid withdrawal.
let draft = '';
export function render(ctx) {
  const { root, partner, params, data, url, esc, plate, parts, won } = ctx;
  const id = params.get('id');
  const role = partner ? 'partner' : 'buyer';
  const seller = params.get('seller');
  const selected = partner && seller && seller !== 'all' ? seller : '';
  const chatUrl = (fields) => esc(url('chat', { role: partner ? 'partner' : '', ...fields }));
  const partOf = (r) => parts.find((p) => p.id === r.part);
  if (!id) {
    const threads = [];
    for (const request of data.requests) {
      const latest = new Map();
      for (const message of request.messages || []) {
        if (!selected || message.seller === selected) latest.set(message.seller, message);
      }
      for (const message of latest.values()) threads.push({ request, message });
    }
    threads.sort((a, b) => b.message.at.localeCompare(a.message.at));
    const list = threads
      .map(
        ({ request: r, message: m }) => `<a class="thread panel" href="${chatUrl({ id: r.id, seller: m.seller })}">
      <img src="${partOf(r).image}" width="62" height="62" alt=""><div>
      <strong>${esc(m.seller)} · ${partOf(r).name}</strong><span>${esc(plate(r.vehicle))} · ${esc(r.id)}</span>
      <p>${esc(m.text)}</p></div><time>${esc(m.at.slice(0, 16))}</time></a>`,
      )
      .join('');
    const start = partner ? url('partner', { tab: 'requests', seller: selected }) : url('requests');
    root.innerHTML = `<section class="inbox"><header><h1>부품 문의</h1><a class="text-link" href="${esc(start)}">${partner ? '입찰 요청' : '구매 현황'} 보기</a></header>
      ${selected ? `<a href="${chatUrl({})}" class="text-link">${esc(selected)} · 전체 판매처 보기</a>` : ''}
      ${list || '<p class="empty panel">아직 대화가 없습니다.</p>'}</section>`;
    return;
  }
  const r = data.requests.find((x) => x.id === id);
  const quote = r?.quotes.find((q) => q.seller === seller);
  const messages = r?.messages?.filter((m) => m.seller === seller) || [];
  const order = data.orders.find((o) => o.requestId === id && o.seller === seller);
  const known = ctx.sellerNames.includes(seller);
  const inbox = chatUrl({});
  if (!r || !seller || (!quote && !messages.length && !order && !known)) {
    root.innerHTML = `<div class="panel empty">대화할 구매 요청이나 판매처를 찾을 수 없습니다.<a class="btn" href="${inbox}">대화 목록</a></div>`;
    return;
  }
  const related = partner
    ? url('partner', order ? { order: order.id, seller } : { tab: 'requests', id, seller })
    : order
      ? url('order', { id: order.id })
      : url('quotes', { id });
  const heading = partner ? `${plate(r.vehicle)} 구매자` : seller;
  const product = partOf(r);
  root.innerHTML = `<section class="conversation panel">
    <header><a href="${inbox}" aria-label="대화 목록"><svg viewBox="0 0 24 24"><path d="m15 5-7 7 7 7"/></svg></a>
    <h1>${esc(heading)}</h1><a class="text-link" href="${chatUrl({ role: partner ? '' : 'partner', id, seller })}">${partner ? '구매자' : '판매처'}로 보기</a></header>
    <a class="chat-item" href="${esc(related)}"><img src="${product.image}" width="52" height="52" alt="">
    <div><strong>${product.name} · ${r.qty}개</strong><p>${esc(partner ? seller : plate(r.vehicle))} · ${esc(id)}</p></div>
    <div>${order ? won(ctx.orderTotal(order)) : quote ? won(quote.price * r.qty + quote.shipping) : ''}<span>${order ? '주문 상세' : partner ? '입찰 보기' : '견적 보기'} 〉</span></div></a>
    <div class="dialogue" role="log" aria-label="대화 내용" tabindex="0"></div>
    <form><input aria-label="메시지" maxlength="500" placeholder="부품이나 배송에 대해 물어보세요" autocomplete="off">
      <button type="submit" aria-label="전송" disabled><svg viewBox="0 0 24 24"><path d="m3 10 18-7-7 18-3-8-8-3Zm8 3L21 3"/></svg></button></form>
  </section>`;
  const log = root.querySelector('.dialogue');
  const input = root.querySelector('form input');
  const button = root.querySelector('form button');
  function append(m) {
    const day = m.at.slice(0, 10);
    if (log.dataset.day !== day) {
      log.insertAdjacentHTML('beforeend', `<div class="chat-date">${esc(day)}</div>`);
      log.dataset.day = day;
    }
    log.insertAdjacentHTML(
      'beforeend',
      `<div class="message ${m.from === role ? 'sent' : 'received'}"><p>${esc(m.text)}</p><time>${esc(m.at.slice(11, 16))}</time></div>`,
    );
  }
  for (const message of messages) append(message);
  log.scrollTop = log.scrollHeight;
  input.value = draft;
  input.oninput = () => {
    draft = input.value;
    button.disabled = !draft.trim();
  };
  input.oninput();
  input.form.onsubmit = (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    const message = { from: role, seller, at: ctx.timestamp(), text };
    (r.messages ??= []).push(message);
    if (!ctx.save()) return;
    append(message);
    input.value = '';
    input.oninput();
    input.focus({ preventScroll: true });
    log.scrollTop = log.scrollHeight;
  };
}
