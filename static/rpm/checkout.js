const terms = ['일시불', '3개월', '6개월'];
const options = ['정비소로 배송', '직접 수령'];
const pickup = '판매처 방문 수령';
const snapshot = (r, q) =>
  [r.part, r.vehicle, r.qty, q.id, q.seller, q.price, q.shipping, q.days, q.brand, q.condition].join('|');

export function render(ctx) {
  const {
    root,
    page,
    data,
    params,
    url,
    go,
    save,
    parts,
    vehicles,
    shops,
    won,
    esc,
    stamp,
    orderTotal,
    stageText,
  } = ctx;
  const id = params.get('id');
  const payment = page === 'payment';
  const request = data.requests.find((r) => r.id === id);
  const pending = request?.pending;
  const quote = request?.quotes.find((q) => q.id === params.get('quote'));
  const back = (message, href, label) => {
    root.innerHTML = `<div class="panel empty"><h1>${message}</h1><a class="btn" href="${esc(href)}">${label}</a></div>`;
  };
  if (!request)
    return back(id ? '요청을 찾을 수 없습니다.' : '주문할 견적을 선택해 주세요.', url('requests'), '받은 견적');
  if (request.orderId) {
    const order = data.orders.find((o) => o.id === request.orderId);
    return back(
      `이미 주문한 견적입니다.`,
      url('order', { id: request.orderId }),
      `${esc(stageText[order.stage])} · 주문 상세`,
    );
  }
  const quotesUrl = url('quotes', { id });
  if (!quote) return back('이 견적은 더 이상 유효하지 않습니다.', quotesUrl, '다른 견적 보기');
  const reference = snapshot(request, quote);
  const valid = pending?.reference === reference;
  const checkoutUrl = url('checkout', { id, quote: quote.id });
  if (payment && (!valid || pending.token !== params.get('token'))) {
    return back('주문 정보를 다시 확인해 주세요.', checkoutUrl, '주문서로 이동');
  }
  const product = parts.find((p) => p.id === request.part);
  const vehicle = vehicles.find((v) => v.id === request.vehicle);
  const quantity = request.qty;
  const subtotal = quote.price * quantity;
  const destination = valid ? pending.destination : shops[0].id;
  const selectedShop = shops.find((s) => s.id === destination);
  const collect = destination === pickup;
  const shipping = collect ? 0 : quote.shipping;
  const total = subtotal + shipping;
  const choices = (items, current) =>
    items.map((item) => `<option ${current === item ? 'selected' : ''}>${esc(item)}</option>`).join('');
  const radio = (name, items, index) =>
    items
      .map(
        (item, i) =>
          `<label><input type="radio" name="${name}" value="${item}" ${index === i ? 'checked' : ''}>${item}</label>`,
      )
      .join('');
  const info = (label, text) => `<div><dt>${label}</dt><dd>${esc(text)}</dd></div>`;
  const shopLabel = selectedShop ? `${selectedShop.name} · ${selectedShop.area}` : pickup;
  root.innerHTML = `<section class="checkout-view">
    <a class="text-link" href="${esc(payment ? checkoutUrl : quotesUrl)}">← ${payment ? '주문서 수정' : '견적 비교'}</a>
    <h1>${payment ? '결제 확인' : '주문서'}</h1>
    <form class="checkout-grid">
      <div class="checkout-details">
        <section class="panel"><h2>주문 상품</h2><div class="checkout-product">
          <img src="${product.image}" alt="${product.name}" width="145" height="145">
          <div><span class="muted">${esc(quote.seller)}</span><h3>${product.name}</h3>
          <p>${vehicle.name} · ${vehicle.plate}</p><p>${product.spec} · ${esc([...new Set([quote.brand, quote.condition])].join(' · '))}</p>
          <strong>${won(quote.price)} × ${quantity}개</strong></div>
        </div></section>
        ${
          payment
            ? `<section class="panel"><h2>배송·결제 정보</h2><dl class="pay-facts">${info('수령 방법', options[collect ? 1 : 0])}${info('받는 곳', shopLabel)}${info('결제 수단', pending.method)}</dl></section>`
            : `<section class="panel"><h2>수령 방법</h2>
          <fieldset class="checkout-choices" aria-label="수령 방법">${radio('delivery', options, collect ? 1 : 0)}</fieldset>
          <label class="field" id="shop-field">받을 정비소<select name="shop">${shops.map((s) => `<option value="${s.id}" ${s.id === destination ? 'selected' : ''}>${s.name} · ${s.area}</option>`).join('')}</select></label>
          <p id="pickup-detail" hidden>${esc(quote.seller)}에서 직접 수령합니다. 배송비는 없습니다.</p>
        </section>
        <section class="panel"><h2>결제 수단</h2><fieldset class="checkout-choices" aria-label="결제 수단">${radio('method', ['카드', '계좌이체'], valid && pending.method === '계좌이체' ? 1 : 0)}</fieldset>
          <label id="installments" class="field">할부 기간<select id="term" name="term">${choices(terms, valid ? pending.method.split(' · ')[1] : terms[0])}</select></label>
        </section>`
        }
      </div>
      <aside class="panel checkout-total"><h2>결제 금액</h2>
        <dl class="pay-facts">${info('부품 금액', won(subtotal))}<div><dt>배송비</dt><dd id="freight">${won(shipping)}</dd></div></dl>
        <div class="order-sum"><span>합계</span><output id="amount">${won(total)}</output></div>
        <p class="muted">실제로 청구되는 금액은 없습니다.</p>
        <button class="btn primary" type="submit">${payment ? '모의 승인' : '결제 확인으로'}</button>
        ${payment ? '<button class="btn secondary" type="button" id="cancel-payment">결제 취소</button>' : ''}
      </aside>
    </form></section>`;
  const form = root.querySelector('form');
  const fields = form.elements;
  if (!payment) {
    function update() {
      const pickupOnly = fields.delivery.value === options[1];
      root.querySelector('#shop-field').hidden = pickupOnly;
      root.querySelector('#pickup-detail').hidden = !pickupOnly;
      root.querySelector('#installments').hidden = fields.method.value !== '카드';
      const freight = pickupOnly ? 0 : quote.shipping;
      root.querySelector('#freight').textContent = won(freight);
      root.querySelector('#amount').textContent = won(subtotal + freight);
    }
    update();
    form.onchange = update;
    form.onsubmit = (event) => {
      event.preventDefault();
      const token = crypto.randomUUID();
      const destination = fields.delivery.value === options[1] ? pickup : fields.shop.value;
      const method = fields.method.value === '카드' ? `카드 · ${fields.term.value}` : '계좌이체';
      request.pending = { reference, destination, method, token };
      if (save()) go('payment', { id, quote: quote.id, token });
    };
    return;
  }
  root.querySelector('#cancel-payment').onclick = () => {
    delete request.pending;
    if (save(`${id} 결제 전 취소`)) {
      sessionStorage.setItem('rpm:notice', '결제를 취소했습니다. 주문은 생성되지 않았습니다.');
      go('checkout', { id, quote: quote.id });
    }
  };
  form.onsubmit = (event) => {
    event.preventDefault();
    if (request.orderId || !request.pending) return;
    const orderId = id.replace(/^R-/, 'P-');
    const order = {
      id: orderId,
      requestId: id,
      quoteId: quote.id,
      part: request.part,
      vehicle: request.vehicle,
      qty: quantity,
      price: quote.price,
      seller: quote.seller,
      shipping,
      destination,
      method: pending.method,
      created: stamp(),
      stage: 'paid',
      tracking: '',
      reason: '',
      review: null,
      settled: false,
    };
    request.orderId = orderId;
    delete request.pending;
    data.orders.unshift(order);
    if (save(`${orderId} ${product.name} 결제 완료 · ${won(orderTotal(order))}`)) {
      sessionStorage.setItem('rpm:notice', '주문을 완료했습니다.');
      go('order', { id: orderId });
    }
  };
}
