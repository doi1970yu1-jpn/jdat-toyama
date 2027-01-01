/* 追加：県別・市町村別の集計表。数え方は、元の集計（computeSummaryStats）をそのまま使い、足す行だけを地域で分ける。
   用紙（災歯2-2・2-3）を見る・印刷するときは、総括表をその地域の行だけに入れ替える。
   入れ替えた表は保存せず（only が空でない間、index.html の保存を止める）、閉じると元の表に戻す */
(function () {
  const PREF = /^(北海道|東京都|京都府|大阪府|[^都道府県市町村]{2,3}県)(.*)$/;
  const tight = v => String(v || '').normalize('NFKC').replace(/\s+/g, '');
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text !== undefined && text !== '') n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };
  const NOPREF = '県が分からない所';
  const NOMUNI = '市町村の書いていない記録';
  const prefNames = () => [...new Set([...okArea.prefs, ...Object.keys(window.JDAT_PREFS || {})])];
  const munisOf = p => { const d = window.JDAT_PREFS[p]; return d ? [...d.munis, ...(d.extra || [])] : []; };

  /* 「富山県富山市」「中新川郡上市町」「岡山市北区」「富山」のような書き方を、県と市町村にそろえる。県は、避難所の一覧にある市町村なら分かる */
  function placeOf(raw) {
    let s = tight(raw);
    const head = s.match(PREF);
    let pref = head ? head[1] : '';
    if (head) s = head[2];
    s = s.replace(/^[^市]+?郡(.+[町村])$/, '$1').replace(/^(.+市).+区$/, '$1');
    if (!s) return { pref, muni: '' };
    const near = (pref ? [pref] : prefNames()).map(p => [p, munisOf(p).find(m => m === s) || munisOf(p).find(m => m.slice(0, -1) === s)]).filter(x => x[1]);
    if (near.length === 1 || (near.length && near[0][1] === s)) return { pref: near[0][0], muni: near[0][1], known: true };
    return { pref, muni: s };
  }

  /* 表の行が、どの地域のものか。表には市町村の欄がないので、取り込んだ記録から調べる */
  function located(src) {
    const records = getFilteredCsvRecords();
    return src.filledRows.map(row => {
      const name = tight(row.name);
      let rec = records[row.rowNo - 1];
      if (!rec || tight(rec.shelter_name) !== name) { // 表を手で並べ替えたときは、名前で探す。市町村が1つに決まらなければ、分からないとする
        const same = name ? records.filter(r => tight(r.shelter_name) === name) : [];
        rec = new Set(same.map(r => tight(r.municipality))).size === 1 ? same[0] : null;
      }
      return { no: row.rowNo, rec, ...placeOf(rec && rec.municipality) };
    });
  }

  /* 県ごとにまとめ、その中を市町村に分ける */
  function build() {
    const src = readSummaryRows();
    const rows = located(src);
    const make = (title, pref, muni, list) => ({ title, pref, muni, known: list.every(r => r.known), rows: list, st: computeSummaryStats(src, new Set(list.map(r => r.no))) });
    const order = (names, v) => { const i = names.indexOf(v); return i < 0 ? names.length + (v ? 0 : 1) : i; };
    const sorted = (values, names) => [...new Set(values)].sort((a, b) => order(names, a) - order(names, b) || a.localeCompare(b, 'ja'));
    const prefs = sorted(rows.map(r => r.pref), prefNames()).map(p => {
      const mine = rows.filter(r => r.pref === p);
      const munis = sorted(mine.map(r => r.muni), munisOf(p)).map(m => make(m || NOMUNI, p, m, mine.filter(r => r.muni === m)));
      return { ...make(p || NOPREF, p, null, mine), munis };
    });
    return { src, prefs, all: { title: '合計', st: computeSummaryStats(src) } };
  }

  /* 足していない人数がある所に付ける印 */
  const partial = st => st.evacueeFilledRows < st.rowCount || st.hrUnknownCells || st.hrPercentCells;
  const num = n => n.toLocaleString('ja-JP');
  const evac = st => (st.evacueeFilledRows ? num(st.evacueeSum) + (st.evacueeFilledRows < st.rowCount ? '＊' : '') : '不明');
  const care = st => (st.hrTotal ? num(st.hrTotal) + (st.hrUnknownCells || st.hrPercentCells ? '＊' : '') : st.hrUnknownCells || st.hrPercentCells ? '不明' : '記入なし');
  const bad = st => st.priorityCandidates.filter(c => c.crossItems.length).length;
  const STAR = '＊は、人数の書いていない所や、「不明」「％」と書かれた所があります。その分は足していません。';

  let ctx = null; // home.js から受け取る { show, heading, filterBox, printSheet }
  let group = null; // 開いている地域
  let full = null; // 入れ替える前の表
  let moreOpen = false; // 「印刷・PDF・Excel」を開いているか
  let only = null; // 入れ替えている間だけ入る。 開いている地域の記録。index.html の getFilteredCsvRecords がこれを返す

  /* ===== 全体の表 ===== */
  function renderAll() {
    const title = ctx.heading('県別・市町村別の集計表');
    const t = build();
    if (!t.src.filledRows.length) return [title, el('p', '記録が届くと、ここに集計表が出ます。')];
    const table = el('table', '', 'ch-table');
    const head = el('tr');
    ['地域', '避難\n所', '避難\n者', '配慮が\n必要', '×の\n所'].forEach(x => { const h = el('th', x); h.scope = 'col'; head.append(h); });
    const thead = el('thead');
    thead.append(head);
    const tbody = el('tbody');
    const line = (g, className) => {
      const tr = el('tr', '', className);
      const th = el('th');
      th.scope = 'row';
      if (g.rows) { th.append(button(g.title, () => { open(g); ctx.show('area1'); })); tr.onclick = e => { if (e.target.tagName !== 'BUTTON') th.firstChild.click(); }; } else th.textContent = g.title;
      tr.append(th, ...[num(g.st.rowCount), evac(g.st), care(g.st), num(bad(g.st))].map(x => el('td', x)));
      if (bad(g.st)) tr.lastChild.className = 'x';
      tbody.append(tr);
    };
    t.prefs.forEach(p => { line(p, 'pref'); p.munis.forEach(m => line(m, 'muni')); });
    if (t.prefs.length > 1) line(t.all, 'all');
    table.append(thead, tbody);
    const parts = [title, el('p', '県や市町村の名前を押すと、その分だけの集計表が出ます。')];
    if (isCsvFilterActive()) parts.push(ctx.filterBox());
    parts.push(table);
    if (partial(t.all.st)) parts.push(el('p', STAR, 'hm-sub'));
    if (okCloud.boss()) parts.push(button('この表を印刷・PDFにする', () => printAll(t), 'hm-main'), button('この表をExcel用に保存する', () => saveAll(t), 'hm-plain'));
    return parts;
  }

  /* 印刷とExcelで出す、くわしい列 */
  const COLS = [['避難所', st => num(st.rowCount)], ['避難者', evac], ['乳幼児', st => num(st.hrA)], ['妊産婦', st => num(st.hrB)], ['75歳以上', st => num(st.hrC)], ['障がい・介護', st => num(st.hrD)],
    ['痛み', st => num(st.symPainSum)], ['入れ歯', st => num(st.symDentureSum)], ['食べにくい', st => num(st.symEatSum)], ['×のある避難所', st => num(bad(st))]];
  const flat = t => [...t.prefs.flatMap(p => [[p, 'pref'], ...p.munis.map(m => [m, 'muni'])]), ...(t.prefs.length > 1 ? [[t.all, 'all']] : [])];
  const period = m => { const d = p => (m[`${p}_mm`] && m[`${p}_dd`] ? `${m[`${p}_yy`] ? `20${m[`${p}_yy`]}年` : ''}${m[`${p}_mm`]}月${m[`${p}_dd`]}日` : ''); return d('start') && d('end') && d('end') !== d('start') ? `${d('start')}〜${d('end')}` : d('start') || '記入なし'; };
  const now = () => { const d = new Date(); return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const event = () => (okArea.info().name ? `${okArea.info().name}　` : '');

  const sheet = el('div');
  sheet.id = 'ok-area-print';
  function printAll(t) {
    const table = el('table');
    const thead = el('thead');
    const top = el('tr', '', 'gap');
    top.append(el('td'));
    top.firstChild.colSpan = COLS.length + 6;
    const h = el('tr');
    ['地域', ...COLS.map(c => c[0]), ...t.all.st.evalDefs.map(d => `${d.shortLabel}\n×／△`)].forEach(x => h.append(el('th', x)));
    thead.append(top, h);
    const tbody = el('tbody');
    flat(t).forEach(([g, c]) => {
      const tr = el('tr', '', c);
      tr.append(el('th', g.title), ...COLS.map(x => el('td', x[1](g.st))), ...g.st.evalDefs.map(d => { const n = g.st.evalCounts[d.key]; return el('td', `${n.cross}／${n.tri}`, n.cross ? 'x' : ''); }));
      tbody.append(tr);
    });
    table.append(thead, tbody);
    sheet.replaceChildren(el('h1', '県別・市町村別の集計表'), el('p', `${event()}調べた期間：${period(t.all.st.meta)}　作成：${now()}`), table,
      el('p', `人数は、同じ避難所の最新の評価だけを足しています。同じ方が重なることがあります。(1)〜(5)は、×と△の付いた避難所の数です。${t.all.st.hrUncat ? `配慮が必要な方のうち、内訳の分からない${num(t.all.st.hrUncat)}人は、表に入れていません。` : ''}${partial(t.all.st) ? STAR : ''}`));
    printingName = okExportName('県別市町村別集計表', t.all.st.rowCount);
    const name = printingName;
    document.title = name;
    setTimeout(() => { window.print(); okShowHandover(`${name}.pdf`, 'area', true); }, 60);
  }

  function saveAll(t) {
    const defs = t.all.st.evalDefs;
    const rows = [['県別・市町村別の集計表'], ['災害', okArea.info().name, '調べた期間', period(t.all.st.meta), '作成', now()], [],
      ['県', '市町村', '避難所', '避難者', '人数の書いていない避難所', '乳幼児', '妊産婦', '75歳以上', '障がい・介護', '内訳の分からない方', '「不明」「％」の欄', '痛み', '入れ歯', '食べにくい', '×のある避難所', ...defs.flatMap(d => ['×', '△', '◎○', '不明・空'].map(x => `${d.shortLabel} ${x}`))]];
    flat(t).forEach(([g, c]) => {
      const s = g.st;
      rows.push([c === 'all' ? '合計' : g.pref || NOPREF, c === 'muni' ? g.title : c === 'pref' ? '（計）' : '', s.rowCount, s.evacueeFilledRows ? s.evacueeSum : '', s.rowCount - s.evacueeFilledRows, s.hrA, s.hrB, s.hrC, s.hrD, s.hrUncat, s.hrUnknownCells + s.hrPercentCells,
        s.symPainSum, s.symDentureSum, s.symEatSum, bad(s), ...defs.flatMap(d => { const n = s.evalCounts[d.key]; return [n.cross, n.tri, n.ok, n.unknown]; })]);
    });
    /* 名前の頭が = + - @ だと、Excelが式として動かすので、そのまま文字にする */
    const safe = rows.map(r => r.map(v => (typeof v === 'string' && /^[=+\-@]/.test(v) ? `'${v}` : v)));
    const name = okExportName('県別市町村別集計表', t.all.st.rowCount, 'csv');
    downloadBomUtf8Csv(safe, name);
    okShowHandover(name, 'area');
  }

  /* ===== 1つの地域 ===== */
  function open(g) {
    close();
    moreOpen = false;
    group = g;
  }

  /* 総括表を、開いている地域の行だけに入れ替える。記録が多いと数秒かかるので、用紙を使うときだけ行う */
  function enter() {
    if (only) return;
    const g = group;
    const state = collectSummaryState();
    const pick = key => Object.fromEntries(g.rows.map((r, i) => [String(i + 1), state[key][r.no] || {}]));
    const recs = g.rows.map(r => r.rec).filter(Boolean);
    full = state;
    only = g.rows.map(r => r.rec || {});
    const n = new Set(g.rows.map(r => r.muni).filter(Boolean)).size;
    const meta = { ...buildAutoHeaderMetaFromCsv(recs, state.meta), municipality: g.muni === null ? (g.pref ? `${g.pref}（${n}市町村）` : '') : g.muni };
    applySummaryState({ ...state, pages22: 1, pages23: 1, meta, rows22: pick('rows22'), rows23: pick('rows23') });
  }

  function close() {
    const back = full;
    group = full = only = null;
    if (back) applySummaryState(back);
  }

  function renderOne() {
    const st = group.st;
    const use = run => () => { enter(); run(); };
    const parts = [ctx.heading(`${group.title}の集計`), el('p', `避難所${st.rowCount}か所　記録${st.totalRowCount}件`), button('📋 集計表を見る', use(() => okHome.table(true)), 'hm-main')];
    if (okCloud.boss()) {
      const more = el('details', '', 'ch-more');
      more.open = moreOpen; // 印刷の後に描き直しても、開いたままにする
      more.ontoggle = () => { moreOpen = more.open; };
      more.append(el('summary', '印刷・PDF・Excel'),
        button('概観版（災歯2-3）を印刷・PDF', use(() => ctx.printSheet('2-3')), 'hm-plain'), button('くわしい版（災歯2-2）を印刷・PDF', use(() => ctx.printSheet('2-2')), 'hm-plain'), button('両方まとめて印刷・PDF', use(() => ctx.printSheet('both')), 'hm-plain'),
        button('概観版をExcel用に保存', use(() => exportTable23Csv()), 'hm-plain'), button('くわしい版をExcel用に保存', use(() => exportTable22Csv()), 'hm-plain'));
      parts.push(more);
    }
    const [people, items, priority] = okSum.parts(st);
    parts.push(el('h2', '人数'), ...people, el('h2', '困りごと'), ...items, el('h2', '困りごとの多い避難所'), ...priority, button('← 県別・市町村別に戻る', () => ctx.show('area'), 'hm-plain'));
    return parts;
  }

  document.body.append(sheet);

  window.okChiiki = {
    attach(c) { ctx = c; },
    renderAll, renderOne, enter, close, placeOf, build,
    only: () => only,
    opened: () => !!group, // 地域を開いている間は、新しい記録を取り込まない（cloud.js）
    title: () => (group ? group.title : ''),
    /* ファイルの名前に付ける地域。手で書かれた文字は入れない */
    tag: () => (!group ? '' : `_${group.muni === null ? group.pref || '県不明' : group.known ? group.muni : group.muni ? 'ほかの市町村' : '市町村不明'}`)
  };
})();
