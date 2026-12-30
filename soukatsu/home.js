/* 追加：総括表の最初の画面。「次にすること」を1つ大きく出し、ほかの用事も選べるようにする。
   処理はすべて index.html にある元の機能を呼ぶだけで、数え方・用紙・CSVは変えない。
   元のボタンは「くわしい操作」からそのまま使える */
(function () {
  const STATE_KEY = 'toyama_plus_saishi_2_2_2_3_home_v1'; // 「データをすべて消去」で一緒に消える名前にしている
  const SIZE_KEY = 'toyama_plus_saishi_2_2_2_3_text_size_v1';
  const CSS = `
    .ok-size { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 0 0 10px; padding: 8px 10px; border-radius: 10px; background: #ffffff; border: 1px solid #cbd5e1; color: #0f172a; font-size: 14px; font-weight: 700; }
    .ok-size span { width: 100%; }
    .ok-size button { flex: 1; min-width: 40px; min-height: 40px; padding: 4px 6px; border: 1px solid #94a3b8; border-radius: 8px; background: #ffffff; color: #0f172a; font: inherit; cursor: pointer; }
    .ok-size button[aria-pressed="true"] { background: #0369a1; border-color: #0369a1; color: #ffffff; }
    .ok-size button:focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }
    #ok-home .ok-size { margin-top: 20px; }
    #stats-drawer[data-view="stats"] section:nth-of-type(4), #stats-drawer[data-view="report"] section:not(:nth-of-type(4)) { display: none; }
    #stats-drawer:not([data-view]) .hm-foot { display: none; }
    #ok-edit-tip { display: none; color: #ffffff; font-size: 14px; line-height: 1.5; }
    body.ok-edit #ok-edit-tip { display: block; }
    body.ok-edit .toolbar-left .step-badge, body.ok-edit .toolbar-right .tb-sep, body.ok-edit [aria-label="データ連携と集計"], body.ok-edit .ink-color-group,
    body.ok-edit #btn-guide, body.ok-edit #btn-clear-trigger, body.ok-edit .btn-print, body.ok-edit .btn-help { display: none !important; }
    body.ok-table .toolbar-left .step-badge, body.ok-table [aria-label="データ連携と集計"], body.ok-table .ink-color-group, body.ok-table #btn-guide, body.ok-table #btn-clear-trigger, body.ok-table .btn-help { display: none !important; }
    #csv-drawer:not(.open), #sheets-drawer:not(.open), #stats-drawer:not(.open), #help-drawer:not(.open) { box-shadow: none; }
  `;

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, onClick, className) {
    const b = el('button', text, className);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  function readState() {
    try { return JSON.parse(localStorage.getItem(STATE_KEY)) || {}; } catch (e) { return {}; }
  }

  function writeState(change) {
    try { localStorage.setItem(STATE_KEY, JSON.stringify({ ...readState(), ...change })); } catch (e) { /* 保存できなくても使える */ }
  }

  /* 表の中身の目印。集計を見た後や報告した後に記録が変わったら、「次にすること」を戻すために使う */
  function signature() {
    const { rows22, rows23 } = collectSummaryState();
    let hash = 0;
    for (const ch of JSON.stringify([rows22, rows23])) hash = (hash * 31 + ch.codePointAt(0)) | 0;
    return hash;
  }

  const home = el('section');
  home.id = 'ok-home';
  home.setAttribute('aria-label', '総括表の最初の画面');
  const head = el('div', '', 'hm-head');
  const topLink = el('a', '← トップページへ');
  topLink.href = '../';
  head.append(el('b', '総括表　富山県歯科医師会版【ブラッシュアップ案】'), topLink);
  const body = el('div', '', 'hm-body');
  const here = el('div', '', 'hm-here'); // 今どこにいるか。どの画面でも一番上に出したままにする
  home.append(head, here, body);
  let screen = 'menu';
  let timer = 0;
  let hereTitle = '';

  /* 最初の画面が出ている間は、後ろの表とボタンをキーボードでも触れないようにする */
  function setBehind(on) {
    document.body.classList.toggle('ok-home-on', on); // お知らせを、下のボタンに重ならないよう上に出す
    ['toolbar', 'workspace'].forEach(id => { document.getElementById(id).inert = on; });
  }

  /* 見かた：かんたん（1つずつ案内。kantan.js）か、元と同じ画面か。初めは「かんたん」 */
  const isEasy = () => readState().mode !== 'normal';
  const openEasy = key => { okSum.start(key); show('easy'); };

  function show(name) {
    okSum.leave();
    clearTimeout(timer);
    screen = name;
    setBehind(true);
    document.body.classList.remove('ok-edit', 'ok-table');
    home.hidden = false;
    render();
    home.scrollTop = 0;
    const title = body.querySelector('h1') || here.querySelector('h1');
    if (title) title.focus({ preventScroll: true });
    const now = body.querySelector('.hm-flow .hm-next');
    if (now) now.scrollIntoView({ block: 'nearest' });
  }

  /* 最初の画面を閉じて、元の画面（表とボタン）を出す */
  function hide(edit) {
    okSum.leave();
    closeEvalPicker();
    setCsvImportMode('append');
    document.body.classList.remove('ok-table');
    document.body.classList.toggle('ok-edit', !!edit);
    home.hidden = true;
    setBehind(false);
    updateAutoFit();
    fitAllOverlayFields();
    window.scrollTo(0, 0);
    backButton.focus({ preventScroll: true });
  }

  /* 画面の名前は、上の「今ここ」の帯に出す */
  function heading(text) {
    hereTitle = text;
    return '';
  }

  /* 帯を描く。「かんたん」では、手順の名前と、手順を横に並べた印（bar）も受け取る */
  function renderHere(title, name, bar) {
    const menu = screen === 'menu';
    const text = el('div', '', 'hm-where');
    const h = el(title ? 'div' : 'h1', '', 'hm-title');
    if (!title) h.tabIndex = -1;
    h.append(el('span', '📍 今ここ', 'hm-pin'), title || hereTitle);
    text.append(h);
    if (name) text.append(el('div', name, 'hm-name'));
    const row = el('div', '', 'hm-row');
    if (!menu) row.append(button('← 最初に戻る', () => show('menu'), 'hm-back'));
    row.append(text);
    here.replaceChildren(row, ...(bar ? [bar] : []));
    head.hidden = !menu;
    here.classList.toggle('menu', menu);
  }

  function openStats(view) {
    openStatsDrawer();
    const drawer = document.getElementById('stats-drawer');
    drawer.dataset.view = view;
    document.getElementById('stats-drawer-title').textContent = `📍 今ここ：${view !== 'report' ? '集計を見る' : okCloud.on() ? '調整本部に伝える報告文' : '本部に報告する'}`;
    footMain.textContent = view === 'report' ? '' : okCloud.on() ? '調整本部に伝える報告文を見る' : '次へ：本部に報告する';
    document.getElementById('stats-drawer-body').scrollTop = 0;
    drawer.querySelector('.csv-drawer-close').focus({ preventScroll: true });
  }

  function chooseCsv(mode) {
    setCsvImportMode(mode);
    triggerCsvFileInput();
  }

  function filterBox() {
    const box = el('div', `今は${getFilteredCsvRecords().length}件だけに絞り込んでいます（全${importedCsvRecords.length}件）。集計も報告も、絞り込んだ分だけになります。`, 'hm-warn');
    box.id = 'hm-filter';
    box.append(button('絞り込みをやめて、全部にする', () => { clearCsvFilter(); applyImportedCsvToTables(false); render(); }, 'hm-plain'));
    return box;
  }

  /* 前に読み込んだ見本（架空の20件）が残っていれば、自動で外す。ほかの記録はそのまま */
  function dropSamples() {
    const rest = importedCsvRecords.filter(r => !String(r.id).startsWith('sample_'));
    if (rest.length !== importedCsvRecords.length) keepOnly(rest);
  }

  function keepOnly(rest) {
    if (!rest.length) { confirmNewBlankSummarySheet(); writeState({ importedAt: '' }); return; }
    importedCsvRecords = rest;
    persistImportedCsvRecords();
    renderImportedCsvList();
    applyImportedCsvToTables(false);
  }

  /* 練習中は、本物の記録と混ざらないよう、続けるか終わるかだけを出す */
  function renderPractice() {
    const box = el('div', '', 'hm-next');
    box.append(el('b', '練習の途中です'), button('練習を続ける', () => show('easy'), 'hm-main'), button('練習を終わる', () => okSum.endPractice(), 'hm-plain'));
    body.replaceChildren(heading('総括表の練習'), el('p', '練習の記録は架空です。終わると、練習を始める前の内容に戻ります。'), box, sizeBox);
  }

  function renderMenu() {
    if (okSum.isPractice()) { renderPractice(); return; }
    const st = computeSummaryStats();
    const has = st.rowCount > 0;
    const saved = readState();
    const sig = has ? signature() : 0;

    const state = el('div', '', 'hm-box');
    state.append(el('b', '今の状態　'), has ? `記録${st.totalRowCount}件・避難所${st.rowCount}か所` : '記録はまだありません');
    if (has && saved.importedAt) state.append(el('div', `最後に取り込んだ日時　${saved.importedAt}`, 'hm-sub'));
    if (has && isCsvFilterActive()) state.append(filterBox());
    if (st.unsureRows.length) state.append(el('div', `どちらが新しいか決めにくい評価が${st.unsureRows.length}か所あります。集計の黄色い注意を見てください。`, 'hm-warn'));

    /* [手順の番号, すること, ボタン, 押したとき, 小さいボタン, 押したとき]。元と同じ画面では「確かめる」がない */
    const easy = isEasy();
    const names = easy ? ['記録を取り込む', '中身を確かめる', '集計を見る', '本部に報告する', '用紙を出す・名前を付けて残す'] : ['記録を取り込む', '集計を見る', '本部に報告する'];
    let step;
    if (!has && okCloud.on()) step = [0, '各班の記録は、届くと自動で入ります', '今すぐ確かめる', () => okCloud.pull(), 'ファイルから取り込む', () => (easy ? openEasy('import') : show('import'))];
    else if (!has) step = [0, 'パスワードを入れて本部とつなぐと、各班の記録が自動で入ります', '本部とつなぐ', () => { location.href = '../#join'; }, 'ファイルから取り込む', () => (easy ? openEasy('import') : show('import'))];
    else if (saved.reported === sig) step = [names.length, '報告は済んでいます。新しい記録が届いたら、追加してください', '記録を追加する', () => (easy ? openEasy('import') : show('import')), easy && '用紙を出す・名前を付けて残す', () => openEasy('paper')];
    else if (saved.seen === sig) step = [easy ? 3 : 2, '報告文を確かめて、本部に渡します', '報告文を見る', () => (easy ? openEasy('report') : openStats('report'))];
    else if (easy && saved.checked !== sig) step = [1, '避難所がそろっているか、書きもれがないかを見ます', '確かめる', () => openEasy('list'), '記録を追加する', () => openEasy('import')];
    else step = [easy ? 2 : 1, '人数と、困っている避難所を見ます', '集計を見る', () => (easy ? openEasy('people') : openStats('stats'))];
    const cloud = okCloud.on(); // つないだ端末では自動で集計まで済むので、手順は出さない
    const at = step[0];
    const finished = !cloud && at === names.length;
    const fill = box => {
      box.append(button(step[2], step[3], 'hm-main'));
      if (step[4]) box.append(button(step[4], step[5], 'hm-plain'));
    };
    const parts = [el('p', '富山県歯科医師会様のプロトタイプに、使いやすくする改良を加えた案です', 'hm-by'), ...(okCloud.on() ? [okCloud.hqBox(), okCloud.hqSummary(key => (easy ? openEasy(key) : openStats(key === 'report' ? 'report' : 'stats')))] : []), state];
    const odd = has ? okSum.oddPlaces() : [];
    if (odd.length) parts.push(el('p', `⚠️ 人数を確かめたい避難所が${odd.length}か所あります（${odd.slice(0, 5).join('、')}${odd.length > 5 ? 'ほか' : ''}）。`, 'hm-warn'), button('人数を確かめる', () => openEasy('check'), 'hm-plain'));
    if (finished) {
      const next = el('div', '', 'hm-next hm-finish');
      next.append(el('b', '✓ 報告まで終わりました'), el('p', step[1]));
      fill(next);
      parts.push(next);
    }
    const flow = el('ol', '', 'hm-flow');
    names.forEach((name, i) => {
      const optional = i === 4; // 用紙や保存は、いるときだけ
      const done = i < at && !optional;
      const li = el('li', '', i === at ? 'hm-next' : done ? 'done' : '');
      const no = el('span', done ? '✓' : String(i + 1), `hm-no${done ? ' done' : i === at ? ' now' : ''}`);
      no.setAttribute('aria-hidden', 'true');
      li.append(no);
      if (i === at) { li.setAttribute('aria-current', 'step'); li.append(el('span', '次にすること')); }
      li.append(el('b', name));
      if (optional) li.append(el('small', '必要なときだけ'));
      if (i === at) { li.append(el('div', step[1], 'hm-todo')); fill(li); }
      flow.append(li);
    });

    const mode = el('div', '', 'ez-mode');
    mode.setAttribute('role', 'group');
    mode.setAttribute('aria-label', '見かた');
    [[true, 'かんたん', '1つずつ案内が出る'], [false, '元と同じ画面', '集計を1画面で見る']].forEach(([v, title, sub]) => {
      const b = button(title, () => { writeState({ mode: v ? 'easy' : 'normal' }); render(); });
      b.append(el('small', sub));
      b.setAttribute('aria-pressed', String(easy === v));
      mode.append(b);
    });

    const grid = el('div', '', 'hm-grid');
    const card = (title, sub, onClick, needsData) => {
      const c = button('', onClick, 'hm-card');
      c.append(el('b', title), el('small', needsData && !has ? '記録を入れると使えます' : sub));
      c.disabled = !!needsData && !has;
      grid.append(c);
    };
    if (has || cloud) card(cloud ? 'ファイルから取り込む' : '記録を追加する', cloud ? 'クラウドで届かなかった分だけ' : '各班のCSVを取り込む', () => (easy ? openEasy('import') : show('import')));
    if (cloud && easy) card('中身を確かめる', '避難所の数と書きもれ', () => openEasy('list'), true);
    if (!cloud) card('集計表を見る', '総括表2-3・2-2', () => okHome.table(), true);
    card('集計を見る', '人数と、困っている避難所', () => (easy ? openEasy('people') : openStats('stats')), true);
    if (!cloud) card('本部に報告する', '報告文をコピー・保存', () => (easy ? openEasy('report') : openStats('report')), true);
    card('印刷・PDF・Excel', '総括表2-2、2-3', () => show('print'), true);
    if (importedCsvRecords.length) card('D24Hに写す', '見ながら入力する', () => openD24h());
    card('保存する・開く', '名前を付けて残す', () => show('save'));
    card('表を直す', '手で書き足す・直す', () => hide(true));
    card('練習する', '架空の記録で試す', () => okSum.startPractice());

    body.replaceChildren(...parts, heading(`最初の画面${finished ? '（報告まで終わり）' : ''}`), ...(cloud ? [] : [el('h2', finished ? '終わった手順' : '報告までの流れ'), flow]), el('h2', '見かたを選ぶ'), mode, el('h2', 'ほかにしたいこと'), grid,
      button('くわしい操作（すべてのボタン）', () => hide(false), 'hm-link'), sizeBox);
  }

  function renderImport() {
    const n = importedCsvRecords.length;
    const parts = [heading('集まった記録を取り込む'),
      el('p', '各班から届いたCSVファイルを選んでください。いくつでも一度に選べます。'),
      el('p', 'ファイル名の例：JDAT富山_…_災歯2-1まとめ….csv', 'hm-sub'),
      button('ファイルを選ぶ', () => chooseCsv('append'), 'hm-main')];
    if (n) {
      const box = el('div', '', 'hm-box');
      box.style.marginTop = '14px';
      box.append(el('b', `今、${n}件の記録が入っています`), el('div', '同じ記録をもう一度選んでも、二重には入りません。', 'hm-sub'));
      const list = el('ul', '', 'hm-list');
      importedCsvRecords.forEach(rec => {
        const li = el('li');
        li.append(el('span', rec.shelter_name || '（避難所名が未記入）'), el('span', formatRecordEvalDate(rec), 'hm-sub'));
        list.append(li);
      });
      const details = el('details');
      details.append(el('summary', '入っている避難所を見る'), list);
      details.firstChild.style.cssText = 'padding:10px 0;cursor:pointer';
      box.append(details);
      const next = button('次へ：集計を見る', () => { show('menu'); openStats('stats'); }, 'hm-main');
      parts.push(box);
      if (isCsvFilterActive()) parts.push(filterBox());
      parts.push(next, button('今の記録を消して、別のファイルに入れ替える', () => okAsk(
        `今入っている${n}件と総括表の内容が、次に選ぶファイルの記録に入れ替わります。残したいときは、先に「保存する・開く」で保存してください。`,
        () => chooseCsv('replace'), { title: '入れ替えますか？', yes: 'ファイルを選ぶ', no: 'やめる' }), 'hm-plain'));
    }
    body.replaceChildren(...parts);
  }

  function printSheet(tab) {
    if (tab !== 'both') switchSummarySheet(tab);
    openPrintModal(); // ファイル名の用意をしてくれるので、開いてすぐ次へ進む
    if (tab === 'both') executeBothSheetsPrint(); else executeCurrentSheetPrint();
  }

  function renderPrint() {
    body.replaceChildren(heading('総括表を印刷・PDFにする'),
      el('p', '選ぶと、印刷の画面が開きます。PDFにするときは、そこで「PDFに保存」を選んでください。用紙はA4の横です。'),
      button('概観版（災歯2-3）', () => printSheet('2-3'), 'hm-main'),
      button('総括表・くわしい版（災歯2-2）', () => printSheet('2-2'), 'hm-plain'),
      button('両方まとめて', () => printSheet('both'), 'hm-plain'),
      el('h2', 'Excelで使う'),
      button('概観版（災歯2-3）をExcel用に保存', () => exportTable23Csv(), 'hm-plain'),
      button('総括表（災歯2-2）をExcel用に保存', () => exportTable22Csv(), 'hm-plain'));
  }

  function renderSave() {
    const titleInput = document.getElementById('sheet-save-title-input'); // 元の「シート管理」の保存名欄
    const active = savedSummarySheets.find(s => s.id === activeSavedSheetId);
    const has = computeSummaryStats().rowCount > 0;
    const label = el('label', '名前（空欄なら自動で付きます）');
    const name = el('input');
    name.type = 'text';
    name.id = 'hm-save-name';
    name.placeholder = '例：第1回集計';
    label.append(name);

    const box = el('div', '', 'hm-box');
    box.append(label, button('名前を付けて保存する', () => { titleInput.value = name.value; saveCurrentAsNewSheet(); render(); }, 'hm-main'));
    if (active) box.append(button(`「${active.title}」に上書きする`, () => { titleInput.value = name.value; overwriteActiveSavedSheet(); render(); }, 'hm-plain'));
    box.querySelectorAll('button').forEach(b => { if (!has) b.disabled = true; });

    const open = sheet => {
      const go = () => { loadSavedSheetById(sheet.id); writeState({ importedAt: '' }); show('menu'); };
      if (!has) { go(); return; }
      okAsk('今の内容は、保存してあるものに入れ替わります。残したいときは、先に「名前を付けて保存する」を押してください。', go,
        { title: `「${sheet.title}」を開きますか？`, yes: '開く', no: 'やめる' });
    };
    const list = el('ul', '', 'hm-list');
    savedSummarySheets.forEach(sheet => {
      const li = el('li');
      li.append(el('span', sheet.title), button('開く', () => open(sheet)));
      list.append(li);
    });

    const openFile = () => triggerImportSummaryJson();
    const importFile = () => {
      if (!has) { openFile(); return; }
      okAsk('今の内容は、選んだファイルの内容に入れ替わります。', openFile, { title: 'ファイルから開きますか？', yes: 'ファイルを選ぶ', no: 'やめる' });
    };
    const fileButton = button('渡すファイルを作る', () => { titleInput.value = name.value; exportCurrentSummaryJson(); }, 'hm-plain');
    fileButton.disabled = !has;

    body.replaceChildren(heading('保存する・開く'),
      el('p', '今の内容は、この端末に自動で残っています。「第1回」「第2回」のように分けて残したいときに、名前を付けて保存します。'),
      box, el('h2', `保存したもの（${savedSummarySheets.length}件）`),
      savedSummarySheets.length ? list : el('p', 'まだありません。', 'hm-sub'),
      el('h2', '別の端末とやり取りする'),
      el('p', '作ったファイルは暗号化されません。取り扱いに注意してください。', 'hm-warn'),
      fileButton, button('ファイルから開く', importFile, 'hm-plain'));
  }

  function render() {
    if (screen === 'import') renderImport();
    else if (screen === 'print') renderPrint();
    else if (screen === 'save') renderSave();
    else if (screen === 'easy') { okSum.render(); return; } // 帯は「かんたん」の側から描く
    else renderMenu();
    renderHere();
  }

  /* 集計画面の下のボタン。最初の画面から開いたときだけ出る */
  const foot = el('div', '', 'hm-foot');
  const footMain = button('', () => openStats('report'), 'hm-main');
  foot.append(footMain, button('← 最初に戻る', () => { closeStatsDrawer(); show('menu'); }, 'hm-plain'));

  const backButton = button('← 最初に戻る', () => show('menu'));
  backButton.id = 'ok-back';
  const tip = el('div');
  tip.append(el('b', '📍 今ここ：表を直す'), el('div', '直したいマスを押して書き込みます。自動で保存されます。'));
  tip.id = 'ok-edit-tip';

  /* index.html の元の処理から呼ばれる */
  window.okHome = {
    show, hide, dropSamples, keepOnly,
    table() { switchSummarySheet('2-3'); hide(false); document.body.classList.add('ok-table'); }, // 集計表（概観版）をそのまま見る
    statsOpened() { // くわしい操作から開いたときは、元の見出しで全部を出す
      delete document.getElementById('stats-drawer').dataset.view;
      document.getElementById('stats-drawer-title').textContent = '📊 全体集計サマリー ＆ 本部報告文';
      if (computeSummaryStats().rowCount) writeState({ seen: signature() });
    },
    statsClosed() { if (!home.hidden) render(); },
    reported() { writeState({ seen: signature(), reported: signature() }); },
    imported() {
      const d = new Date();
      writeState({ importedAt: `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` });
      setCsvImportMode('append');
      if (!home.hidden && screen === 'easy') okSum.render();
    },
    applied() { okSum.applyFixes(); }, // 取り込んだ記録から表を作り直した
    opened() { // ファイルから開いた
      writeState({ importedAt: '' });
      if (!home.hidden) show('menu');
    },
    changed() { // 表か取り込んだ記録が変わった。名前を書いている途中の「保存」画面は描き直さない
      if (home.hidden || screen === 'save' || screen === 'easy') return;
      clearTimeout(timer);
      timer = setTimeout(render, 60);
    }
  };

  /* 文字の大きさ（最初の画面と「かんたん」）。スマホは「中」から */
  const SIZES = [['1.6', '特大'], ['1.4', '大'], ['1.2', '中'], ['1', '小']];
  const sizeBox = el('div', '', 'ok-size');
  sizeBox.setAttribute('role', 'group');
  sizeBox.setAttribute('aria-label', '文字の大きさ');
  sizeBox.append(el('span', '文字の大きさ'));
  let size = null;
  try { size = localStorage.getItem(SIZE_KEY); } catch (e) { /* 保存できない環境では毎回初期値 */ }
  if (!SIZES.some(([v]) => v === size)) size = window.matchMedia('(max-width: 768px)').matches ? '1.2' : '1';
  const setSize = v => {
    home.style.setProperty('--okz', v);
    sizeBox.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.size === v)));
  };
  SIZES.forEach(([v, t]) => {
    const b = button(t, () => { setSize(v); try { localStorage.setItem(SIZE_KEY, v); } catch (e) { /* 表示は変わる */ } });
    b.dataset.size = v;
    sizeBox.append(b);
  });
  setSize(size);

  okSum.attach({
    body, show, readState, writeState, signature, filterBox, chooseCsv, printSheet, sizeBox, renderHere,
    editTable: () => hide(true)
  });
  okPractice.watch(okSum.isPractice, () => okSum.endPractice());
  document.head.append(el('style', CSS));
  document.body.append(home);
  document.getElementById('stats-drawer').append(foot);
  document.querySelector('.toolbar-left').prepend(backButton, tip);
  window.addEventListener('load', () => {
    if (!okSum.isPractice()) dropSamples();
    show('menu');
    // 「使い方・練習」のページから、練習を直接始める（?open=practice）
    const url = new URL(location.href);
    if (url.searchParams.get('open') !== 'practice') return;
    url.searchParams.delete('open'); // 再読み込みのたびに始まらないよう、印を消しておく
    try { history.replaceState(null, '', url); } catch (e) { /* 消せなくても動作に影響しない */ }
    okSum.startPractice();
  });
})();
