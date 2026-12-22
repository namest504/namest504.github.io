// 매각 물건, 회사소식, 공시의 목록과 편집 화면.
import { asset, editor, esc, go, href, imagePicker, list, missing, options, visibility } from './ui.js';

const FILE_TYPES = ['application/pdf', 'text/plain', 'image/jpeg', 'image/png'];

const readFile = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ name: file.name, url: reader.result });
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });

export function render({ view, params, id, root, data, commit }) {
  const auction = view.startsWith('buy');
  const { DisposalAuctionStatus: statuses, DisposalAuctionCategory: categories, Region: regions, DisclosureType: types } = data.enums;
  const type = !auction && Object.hasOwn(types, params.get('type')) ? params.get('type') : '';
  const store = auction ? 'buy' : type ? 'disclosures' : 'news';
  const label = auction ? '물건' : type ? '공시' : '회사소식';
  const base = auction ? 'buy' : 'gongsi';
  const query = { type };
  const all = data[store];
  const rows = type ? all.filter((row) => row.type === type) : all;

  if (view === base) {
    const title = ['제목', (row) => `<a href="${esc(href(`${base}/${row.id}`, query))}">${esc(row.title)}</a>`, 'main'];
    const number = ['순번', (_, n) => n, 'seq'];
    const author = ['작성자', (row) => esc(row.author)];
    const taxonomy = [['status', '상태', statuses], ['region', '지역', regions], ['category', '유형', categories]];
    list(root, {
      rows: () => rows,
      columns: auction
        ? [
            number,
            ['상태', (row) => `<span class="post-state" data-state="${esc(row.status)}">${esc(statuses[row.status])}</span>`],
            ['지역', (row) => esc(regions[row.region])],
            title,
            ['유형', (row) => esc(categories[row.category] ?? '미설정')],
            author,
            ['공고일', (row) => esc(row.date)],
          ]
        : [
            number, title, author,
            ['노출', (row) => (row.visible ? '공개' : '비공개')],
            ['조회수', (row) => row.views],
            ['실 조회수', (row) => row.actual],
            ['작성일', (row) => esc(row.date)],
          ],
      search: [['제목', (row) => row.title], ['내용', (row) => row.contents]],
      filters: auction
        ? taxonomy.map(([key, name, entries]) => ({ label: `${name} 전체`, options: Object.entries(entries), value: (row) => row[key] }))
        : [],
      actions: `<a class="btn btn-primary" href="${esc(href(`${base}/write`, query))}">${label} 등록</a>`,
      onRow: (row) => go(`${base}/${row.id}`, query),
    });
    return;
  }

  const record = rows.find((row) => row.id === id);
  if (id !== null && !record) return missing(root, '게시물이 없습니다.', href(base, query));

  const row = record ?? {
    title: '', contents: '', image: '', files: [], date: demoStore.today(), views: 0, actual: 0,
    visible: true, status: 'IN_PROGRESS', region: 'SEOUL', category: '',
  };
  const maxFiles = auction ? 5 : 3;
  const publicView = auction ? 'biz-information/auction-properties' : type ? 'company/public-information' : 'company/news';
  const select = (name, title, entries) =>
    `<label class="field">${title}<select class="form-select" name="${name}">${options(entries, row[name])}</select></label>`;
  const files = [...row.files];

  const form = editor(root, {
    title: `${label} ${record ? '수정' : '등록'}`,
    back: [base, query],
    body: `
      ${auction ? `<div class="wide taxonomy">
        ${select('status', '상태', Object.entries(statuses))}
        ${select('region', '지역', Object.entries(regions))}
        ${select('category', '유형', [['', '미설정'], ...Object.entries(categories)])}
      </div>` : ''}
      <label class="field wide">제목 *<input class="form-control" name="title" required maxlength="180" value="${esc(row.title)}"></label>
      <label class="field wide">내용 *<textarea class="form-control" name="contents" required rows="10" maxlength="16000">${esc(row.contents)}</textarea></label>
      ${type ? '' : '<div class="field wide">대표 이미지<div data-picker></div></div>'}
      <section class="field wide">첨부 파일<div data-files></div>
        <label class="field muted">PDF, TXT, JPG, PNG · 최대 ${maxFiles}개, 합계 1MB
          <input class="form-control" type="file" name="files" multiple accept=".pdf,.txt,.jpg,.jpeg,.png"></label></section>
      <label class="field">${auction ? '공고일' : '작성일'} *<input type="date" class="form-control" name="date" required value="${esc(row.date)}"></label>
      <label class="field">조회수<input type="number" class="form-control" name="views" min="0" max="99999999" required value="${row.views}"></label>
      ${auction ? '' : visibility(row.visible)}
      ${record?.visible ? `<a class="wide" href="${esc(`../${href(`${publicView}-detail/${id}`)}`)}" target="_blank" rel="noopener">홈페이지에서 보기</a>` : ''}`,
    check(values) {
      if (!values.get('title').trim() || !values.get('contents').trim()) return '제목과 내용을 입력하세요.';
      const added = values.getAll('files').filter((file) => file.name);
      const size =
        files.reduce((sum, file) => sum + (file.url.startsWith('data:') ? file.url.length * 0.75 : 0), 0) +
        added.reduce((sum, file) => sum + file.size, 0);
      if (files.length + added.length > maxFiles || size > 1_000_000) return `첨부 파일은 ${maxFiles}개, 합계 1MB까지 넣을 수 있습니다.`;
      if (added.some((file) => !FILE_TYPES.includes(file.type) || !file.size)) return 'PDF, TXT, JPG, PNG 파일을 선택하세요. 빈 파일은 넣을 수 없습니다.';
      return '';
    },
    async save(values) {
      const added = await Promise.all(values.getAll('files').filter((file) => file.name).map(readFile));
      const item = {
        ...row,
        id: record?.id ?? Math.max(0, ...all.map((entry) => entry.id)) + 1,
        title: values.get('title').trim(),
        contents: values.get('contents').trim(),
        image: values.get('image') ?? '',
        files: [...files, ...added],
        date: values.get('date'),
        views: Number(values.get('views')),
        author: record?.author ?? 'demo01',
        ...(auction
          ? { status: values.get('status'), region: values.get('region'), category: values.get('category') }
          : { type, visible: values.get('visible') === 'yes' }),
      };
      const next = record ? all.map((entry) => (entry === record ? item : entry)) : [item, ...all];
      return commit(store, next, `${label} ${record ? '수정' : '등록'}`);
    },
    remove: record && (() => commit(store, all.filter((entry) => entry !== record), `${label} 삭제`)),
  });

  if (!type) imagePicker(form.querySelector('[data-picker]'), 'image', row.image);
  const attached = form.querySelector('[data-files]');
  const showFiles = () => {
    attached.innerHTML = files
      .map((file, i) => `<div class="file-row">
        <a href="${esc(asset(demoStore.attachment(file.url)))}" download="${esc(file.name)}">${esc(file.name)}</a>
        <button type="button" class="btn btn-sm btn-link text-danger" data-remove="${i}" aria-label="${esc(file.name)} 삭제">삭제</button>
      </div>`)
      .join('');
  };
  attached.addEventListener('click', ({ target }) => {
    if (!target.dataset.remove) return;
    files.splice(Number(target.dataset.remove), 1);
    showFiles();
  });
  showFiles();
}
