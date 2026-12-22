// 관리자 화면이 함께 쓰는 링크, 알림, 목록, 입력 양식.
export const { esc } = demoStore;
export const $ = (selector) => document.querySelector(selector);

/** 화면 주소. 빈 값은 빼고 view의 /는 그대로 둔다. */
export const href = (view, query = {}) =>
  `?view=${view}${Object.entries(query)
    .filter(([, value]) => value)
    .map(([name, value]) => `&${name}=${encodeURIComponent(value)}`)
    .join('')}`;

/** 저장된 파일 주소는 공개 홈페이지 폴더를 기준으로 한다. */
export const asset = (url) => (!url || url.startsWith('data:') ? url : `../${url}`);

const PENDING = 'field-admin:message';
const toast = $('#feedback-message');
let timer;

export function notify(message) {
  toast.textContent = message;
  // 열려 있는 입력 창보다 위에 보이도록 다시 띄운다.
  toast.hidePopover();
  toast.showPopover();
  clearTimeout(timer);
  timer = setTimeout(() => toast.hidePopover(), 3200);
}

export function go(view, query) {
  if (toast.matches(':popover-open')) sessionStorage.setItem(PENDING, toast.textContent);
  location.assign(href(view, query));
}

const pending = sessionStorage.getItem(PENDING);
if (pending) {
  sessionStorage.removeItem(PENDING);
  notify(pending);
}

export function ask(message) {
  const dialog = $('#confirmation');
  $('#confirm-message').textContent = message;
  dialog.returnValue = 'no';
  dialog.showModal();
  return new Promise((resolve) => {
    dialog.addEventListener('close', () => resolve(dialog.returnValue === 'yes'), { once: true });
  });
}

export const options = (entries, selected) =>
  entries
    .map(([value, label]) => `<option value="${esc(value)}"${value === selected ? ' selected' : ''}>${esc(label)}</option>`)
    .join('');

export const visibility = (visible) =>
  `<label class="field">노출 여부<select class="form-select" name="visible">${options(
    [['yes', '공개'], ['no', '비공개']],
    visible ? 'yes' : 'no',
  )}</select></label>`;

export function missing(root, message, back) {
  root.innerHTML = `<div class="panel empty"><p>${message}</p><a class="btn btn-outline-secondary" href="${esc(back)}">목록으로</a></div>`;
}

/** 목록. columns는 [이름, 셀 내용, 셀 class], rows는 저장 뒤 다시 읽을 수 있게 함수로 받는다. */
export function list(root, { rows, columns, search = [], filters = [], actions = '', onRow, afterRender }) {
  const section = document.createElement('section');
  section.className = 'records';
  section.innerHTML = `
    ${search.length ? `<form class="panel search-bar" role="search">
      <select class="form-select" aria-label="검색 기준">${options(search.map(([label], i) => [i, label]))}</select>
      <input type="search" class="form-control" aria-label="검색어" placeholder="검색어" autocomplete="off">
      <button class="btn btn-primary">검색</button>
    </form>` : ''}
    <div class="toolbar">
      <div class="filter-group">
        <select class="form-select" aria-label="표시 개수">${options([10, 20, 50, 100].map((n) => [n, `${n}개씩`]))}</select>
        ${filters.map((f) => `<select class="form-select" aria-label="${f.label}">${options([['', f.label], ...f.options])}</select>`).join('')}
        <span class="muted count"></span>
      </div>
      <div class="actions">${actions}</div>
    </div>
    <div class="panel">
      <div class="table-responsive"><table class="table table-hover">
        <thead><tr>${columns.map(([label, , style = '']) => `<th scope="col" class="${style}">${label}</th>`).join('')}</tr></thead>
        <tbody></tbody>
      </table></div>
      <nav class="page-buttons" aria-label="페이지"></nav>
    </div>`;
  root.append(section);

  const tbody = section.querySelector('tbody');
  const form = section.querySelector('form');
  const [size, ...selects] = section.querySelectorAll('.filter-group select');
  const pager = section.querySelector('.page-buttons');
  const compact = (text) => String(text).replace(/\s/g, '').toLowerCase();
  let page = 1;

  function refresh() {
    const keyword = form ? compact(form.querySelector('input').value) : '';
    const text = form && search[form.querySelector('select').value][1];
    const found = rows().filter(
      (row) =>
        (!keyword || compact(text(row)).includes(keyword)) &&
        selects.every((select, i) => !select.value || filters[i].value(row) === select.value),
    );
    const per = Number(size.value);
    const pages = Math.ceil(found.length / per);
    page = Math.max(1, Math.min(pages, page));
    const start = (page - 1) * per;
    section.querySelector('.count').textContent = `총 ${found.length}건`;
    tbody.replaceChildren();
    found.slice(start, start + per).forEach((row, i) => {
      const tr = tbody.insertRow();
      tr.innerHTML = columns
        .map(([label, cell, style = '']) => `<td data-label="${label}" class="${style}">${cell(row, found.length - start - i)}</td>`)
        .join('');
      if (!onRow) return;
      tr.tabIndex = 0;
      tr.className = 'selectable';
      tr.onclick = (event) => {
        if (!event.target.closest('a,input,button,label')) onRow(row);
      };
      tr.onkeydown = (event) => {
        if (event.target === tr && event.key === 'Enter') onRow(row);
      };
    });
    if (!found.length) tbody.innerHTML = `<tr><td class="empty" colspan="${columns.length}">표시할 내역이 없습니다.</td></tr>`;
    pager.replaceChildren(
      ...Array.from({ length: pages > 1 ? pages : 0 }, (_, i) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = i + 1;
        button.ariaLabel = `${i + 1}페이지`;
        if (i + 1 === page) button.setAttribute('aria-current', 'page');
        button.onclick = () => {
          page = i + 1;
          refresh();
          section.scrollIntoView({ block: 'start' });
          pager.querySelector('[aria-current]').focus({ preventScroll: true });
        };
        return button;
      }),
    );
    afterRender?.(tbody);
  }

  const restart = () => {
    page = 1;
    refresh();
  };
  if (form) {
    form.onsubmit = (event) => {
      event.preventDefault();
      restart();
    };
    form.querySelector('input').oninput = restart;
    form.querySelector('select').onchange = restart;
  }
  for (const select of [size, ...selects]) select.onchange = restart;
  refresh();
  return refresh;
}

/** 등록·수정 화면. check는 오류 문구를, save와 remove는 저장 성공 여부를 돌려준다. */
export function editor(root, { title, body, back, check, save, remove }) {
  const buttons = `<div class="actions">
    <button type="button" class="btn btn-outline-secondary" data-cancel>취소</button>
    ${remove ? '<button type="button" class="btn btn-outline-danger" data-delete>삭제</button>' : ''}
    <button type="submit" class="btn btn-primary">저장</button>
  </div>`;
  root.innerHTML = `<form class="editor">
    <div class="toolbar"><h2>${title}</h2>${buttons}</div>
    <div class="panel form-grid">${body}</div>
    ${buttons}
  </form>`;
  const form = root.querySelector('form');
  form.addEventListener('click', async ({ target }) => {
    if (target.closest('[data-cancel]') && (await ask('저장하지 않고 목록으로 돌아갈까요?'))) go(...back);
    if (target.closest('[data-delete]') && (await ask('삭제할까요?')) && remove()) go(...back);
  });
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = new FormData(form);
    const problem = check(values);
    if (problem) return notify(problem);
    if ((await ask('저장할까요?')) && (await save(values))) go(...back);
  });
  return form;
}

/** 목록이나 상세 위에 뜨는 입력 창. */
export function openForm({ title, hint = '', body, submit = '변경', question, check, save }) {
  const dialog = document.createElement('dialog');
  dialog.className = 'edit-dialog';
  dialog.setAttribute('aria-labelledby', 'edit-title');
  dialog.innerHTML = `<form autocomplete="off">
    <h2 id="edit-title">${title}</h2>
    ${hint && `<p class="muted">${hint}</p>`}
    <div class="form-grid">${body}</div>
    <p class="text-danger" role="alert"></p>
    <div class="actions">
      <button type="button" class="btn btn-outline-secondary" data-cancel>취소</button>
      <button type="submit" class="btn btn-primary">${submit}</button>
    </div>
  </form>`;
  const form = dialog.querySelector('form');
  const error = dialog.querySelector('[role=alert]');
  const snapshot = () => JSON.stringify([...new FormData(form)]);
  const initial = snapshot();
  const cancel = async () => {
    if (snapshot() === initial || (await ask('입력한 내용을 버리고 닫을까요?'))) dialog.close();
  };
  dialog.querySelector('[data-cancel]').addEventListener('click', cancel);
  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    cancel();
  });
  dialog.addEventListener('close', () => dialog.remove());
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const values = new FormData(form);
    error.textContent = check?.(values) ?? '';
    if (error.textContent || !(await ask(question))) return;
    if (save(values)) dialog.close();
  });
  document.body.append(dialog);
  dialog.showModal();
  return form;
}

const IMAGES = [
  'office.webp', 'terrace.webp', 'house.webp', 'tower.webp', 'coast.webp', 'facade.webp',
  'banners/banner-1.svg', 'banners/banner-2.svg', 'banners/banner-3.svg',
];

/** 고른 이미지 주소를 name 이름의 숨은 입력에 담는다. */
export function imagePicker(host, name, initial) {
  host.innerHTML = `<div class="image-choice">
    <input type="hidden" name="${name}">
    <img class="image-current" alt="선택한 이미지" hidden>
    <div>
      <div class="swatches">${IMAGES.map((url, i) => `<button type="button" data-image="${url}" aria-label="이미지 ${i + 1}"><img src="${asset(url)}" alt=""></button>`).join('')}</div>
      <div class="actions">
        <label class="btn btn-sm btn-outline-secondary">파일 선택<input class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp"></label>
        <a class="btn btn-sm btn-outline-secondary" hidden>다운로드</a>
        <button type="button" class="btn btn-sm btn-link" data-clear>선택 해제</button>
      </div>
    </div>
  </div>`;
  const value = host.querySelector('[type=hidden]');
  const file = host.querySelector('[type=file]');
  const preview = host.querySelector('.image-current');
  const download = host.querySelector('a');
  const swatches = [...host.querySelectorAll('[data-image]')];

  function set(url) {
    value.value = url;
    preview.hidden = download.hidden = !url;
    if (url) {
      preview.src = download.href = asset(url);
      download.download = url.startsWith('data:') ? `image.${url.slice(11, url.indexOf(';'))}` : url.split('/').at(-1);
    }
    for (const button of swatches) button.ariaPressed = String(button.dataset.image === url);
  }
  for (const button of swatches) button.onclick = () => set(button.dataset.image);
  host.querySelector('[data-clear]').onclick = () => {
    file.value = '';
    set('');
  };
  file.onchange = async () => {
    const [source] = file.files;
    if (!source) return;
    if (!/^image\/(jpeg|png|webp)$/.test(source.type) || source.size > 8_000_000) {
      notify('8MB 이하의 JPG, PNG, WebP 이미지를 선택하세요.');
      return;
    }
    let bitmap;
    try {
      bitmap = await createImageBitmap(source);
    } catch (error) {
      if (error.name !== 'InvalidStateError') throw error;
      notify('이미지를 열 수 없습니다.');
      return;
    }
    const ratio = Math.min(1, 1100 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(bitmap.width * ratio));
    canvas.height = Math.max(1, Math.round(bitmap.height * ratio));
    canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    if (file.files[0] === source) set(canvas.toDataURL('image/webp', 0.81));
  };
  set(demoStore.image(initial));
}
