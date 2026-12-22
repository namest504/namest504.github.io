// 팝업, 배너, 약관 화면.
import { editor, esc, go, href, imagePicker, list, missing, options, visibility } from './ui.js';

const AD_TYPES = { POPUP: '팝업', BANNER: '배너' };
const nextId = (rows) => Math.max(0, ...rows.map((row) => row.id)) + 1;
const visibleLabel = (row) => (row.visible ? '공개' : '비공개');

function renderAdForm({ root, data, commit }, type, ad) {
  const label = AD_TYPES[type];
  const popup = type === 'POPUP';
  const form = editor(root, {
    title: `${label} ${ad ? '수정' : '등록'}`,
    back: ['advertise', { type }],
    body: `
      <label class="field wide">제목 *<input class="form-control" name="title" required maxlength="180" value="${esc(ad?.title)}"></label>
      <label class="field wide">내용${popup ? ' *' : ''}<textarea class="form-control" name="contents" rows="8" maxlength="16000"${popup ? ' required' : ''}>${esc(ad?.contents)}</textarea></label>
      <div class="field wide">이미지${popup ? '' : ' *'}<div data-picker></div>
        <span class="muted">${popup ? '이미지가 없으면 팝업에 내용이 보입니다.' : '홈 화면 배너에 보입니다.'}</span></div>
      <label class="field wide">연결할 화면<input class="form-control" name="link" value="${esc(ad?.link)}" placeholder="?view=company/news" autocomplete="off">
        <span class="muted">${popup ? '비워 두면 팝업 공지 상세로 이동합니다.' : '홈페이지 안의 화면만 연결할 수 있습니다.'}</span></label>
      <label class="field">시작일 *<input type="date" class="form-control" name="start" required value="${esc(ad?.start)}"></label>
      <label class="field">종료일 *<input type="date" class="form-control" name="end" required value="${esc(ad?.end)}"></label>
      ${visibility(ad?.visible ?? true)}`,
    check(values) {
      const link = values.get('link').trim();
      if (!values.get('title').trim()) return '제목을 입력하세요.';
      if (popup && !values.get('contents').trim()) return '내용을 입력하세요.';
      if (!popup && !values.get('image')) return '이미지를 선택하세요.';
      if (link && !demoStore.link(link)) return '연결할 화면은 ?view=company/news 형식으로 입력하세요.';
      if (values.get('end') < values.get('start')) return '종료일은 시작일 이후여야 합니다.';
      return '';
    },
    save(values) {
      const item = {
        views: 0,
        ...ad,
        id: ad?.id ?? nextId(data.ads),
        type,
        title: values.get('title').trim(),
        contents: values.get('contents').trim(),
        link: values.get('link').trim(),
        image: values.get('image'),
        start: values.get('start'),
        end: values.get('end'),
        visible: values.get('visible') === 'yes',
      };
      const next = ad ? data.ads.map((row) => (row === ad ? item : row)) : [...data.ads, item];
      return commit('ads', next, `${label} ${ad ? '수정' : '등록'}`);
    },
    remove: ad && (() => commit('ads', data.ads.filter((row) => row !== ad), `${label} 삭제`)),
  });
  imagePicker(form.querySelector('[data-picker]'), 'image', ad?.image);
}

function renderAds(ctx) {
  const { view, params, id, root, data } = ctx;
  const type = params.get('type') === 'BANNER' ? 'BANNER' : 'POPUP';
  if (view === 'advertise/write') return renderAdForm(ctx, type);
  if (id !== null) {
    const ad = data.ads.find((row) => row.id === id);
    if (ad) renderAdForm(ctx, ad.type, ad);
    else missing(root, '팝업이나 배너가 없습니다.', href('advertise', { type }));
    return;
  }
  list(root, {
    rows: () => data.ads.filter((ad) => ad.type === type).sort((a, b) => b.id - a.id),
    columns: [
      ['순번', (_, n) => n, 'seq'],
      ['제목', (ad) => `<a href="${esc(href(`advertise/${ad.id}`, { type }))}">${esc(ad.title)}</a>`, 'main'],
      ['노출', visibleLabel],
      ['시작일', (ad) => esc(ad.start)],
      ['종료일', (ad) => esc(ad.end)],
    ],
    search: [['제목', (ad) => ad.title]],
    actions: `<a class="btn btn-primary" href="${esc(href('advertise/write', { type }))}">${AD_TYPES[type]} 등록</a>`,
    onRow: (ad) => go(`advertise/${ad.id}`, { type }),
  });
}

const termTabs = (names, current) =>
  `<nav class="choice-tabs" aria-label="약관 종류">${Object.entries(names)
    .map(([type, name]) => `<a href="${esc(href('terms', { type }))}"${type === current ? ' aria-current="page"' : ''}>${esc(name)}</a>`)
    .join('')}</nav>`;

function renderTermForm({ root, data, commit }, type, term) {
  editor(root, {
    title: `${esc(data.termNames[type])} ${term ? '수정' : '새 버전'}`,
    back: ['terms', { type }],
    body: `
      <label class="field wide">내용 *<textarea class="form-control" name="contents" required rows="18">${esc(term?.contents)}</textarea></label>
      <label class="field">적용일 *<input type="date" class="form-control" name="applies" required value="${esc(term?.applies)}"></label>
      <label class="field">조회수<input type="number" class="form-control" name="views" min="0" max="99999999" required value="${term?.views ?? 0}"></label>
      ${visibility(term?.visible ?? true)}`,
    check: (values) => (values.get('contents').trim() ? '' : '내용을 입력하세요.'),
    save(values) {
      const item = {
        comparison: '', memo: '', created: demoStore.today(),
        ...term,
        id: term?.id ?? nextId(data.terms),
        type,
        contents: values.get('contents').trim(),
        applies: values.get('applies'),
        views: Number(values.get('views')),
        // 조회수는 표시용이다. 실제 조회수는 고쳐도 그대로 둔다.
        realViews: term ? (term.realViews ?? term.views) : 0,
        visible: values.get('visible') === 'yes',
      };
      const next = term ? data.terms.map((row) => (row === term ? item : row)) : [...data.terms, item];
      return commit('terms', next, term ? '약관 수정' : '약관 새 버전 등록');
    },
  });
}

function renderTermIndex({ root, data, commit }, type) {
  const versions = data.terms
    .filter((term) => term.type === type)
    .sort((a, b) => b.applies.localeCompare(a.applies) || b.id - a.id);
  const add = `<a class="btn btn-primary" href="${esc(href('terms/write', { type }))}">새 버전 추가</a>`;
  if (!versions.length) {
    root.innerHTML = `${termTabs(data.termNames, type)}<div class="panel empty"><p>등록한 약관이 없습니다.</p>${add}</div>`;
    return;
  }
  root.innerHTML = `${termTabs(data.termNames, type)}
    <div class="toolbar">
      <select class="form-select term-version" aria-label="약관 버전">${options(versions.map((term) => [term.id, `적용일 ${term.applies}`]))}</select>
      <div class="actions"><a class="btn btn-outline-secondary" data-edit>수정</a>${add}</div>
    </div>
    <div class="stack">
      <article class="panel">
        <h2>${esc(data.termNames[type])}</h2>
        <dl class="facts"></dl>
        <div class="long-text" data-contents></div>
      </article>
      <section class="panel">
        <h2>신구 대비표</h2>
        <div data-picker></div>
        <div class="actions"><button type="button" class="btn btn-outline-primary" data-comparison>대비표 저장</button></div>
      </section>
      <section class="panel">
        <h2><label for="term-memo">변경 메모</label></h2>
        <textarea id="term-memo" class="form-control" rows="5" maxlength="4000"></textarea>
        <div class="actions"><button type="button" class="btn btn-outline-primary" data-memo>메모 저장</button></div>
      </section>
    </div>`;

  const find = (selector) => root.querySelector(selector);
  const select = find('.term-version');
  const memo = find('#term-memo');
  const picker = find('[data-picker]');
  const current = () => data.terms.find((term) => term.id === Number(select.value));
  const patch = (changes, message) => {
    const term = current();
    commit('terms', data.terms.map((row) => (row === term ? { ...row, ...changes } : row)), message);
  };
  function show() {
    const term = current();
    find('[data-contents]').textContent = term.contents;
    find('[data-edit]').href = href(`terms/${term.id}`, { type });
    find('.facts').innerHTML = [
      ['적용일', term.applies], ['등록일', term.created ?? '-'], ['노출', visibleLabel(term)],
      ['조회수', term.views], ['실 조회수', term.realViews ?? term.views],
    ].map(([name, value]) => `<div><dt>${name}</dt><dd>${esc(value)}</dd></div>`).join('');
    memo.value = term.memo;
    imagePicker(picker, 'comparison', term.comparison);
  }
  select.onchange = show;
  find('[data-memo]').onclick = () => patch({ memo: memo.value.trim() }, '약관 변경 메모 저장');
  find('[data-comparison]').onclick = () =>
    patch({ comparison: picker.querySelector('[name=comparison]').value }, '신구 대비표 저장');
  show();
}

function renderTerms(ctx) {
  const { view, params, id, root, data } = ctx;
  const requested = params.get('type');
  const type = Object.hasOwn(data.termNames, requested) ? requested : Object.keys(data.termNames)[0];
  if (view === 'terms') return renderTermIndex(ctx, type);
  if (view === 'terms/write') return renderTermForm(ctx, type);
  const term = data.terms.find((row) => row.id === id);
  if (term) renderTermForm(ctx, term.type, term);
  else missing(root, '약관이 없습니다.', href('terms', { type }));
}

export function render(ctx) {
  if (ctx.view.startsWith('terms')) renderTerms(ctx);
  else renderAds(ctx);
}
