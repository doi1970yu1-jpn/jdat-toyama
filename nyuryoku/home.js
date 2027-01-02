/* 追加：アセスメント入力の最初の画面。「次にすること」を1つ大きく出し、ほかの用事も選べるようにする。
   処理はすべて index.html にある元の機能を呼ぶだけで、設問・評価の決まり・用紙・CSVは変えない。
   元のボタンは「くわしい操作」からそのまま使える。見た目の共通部分は ../home.css */
(function () {
  const STATE_KEY = 'toyama_plus_saishi_2_1_home_v1'; // 「データをすべて消去」で一緒に消える名前にしている
  const SAMPLE_NAME = '〇〇市立中央小学校 体育館'; // fillSampleData() の避難所名
  const EVALS = ['eval_s1', 'eval_s2', 'eval_s3', 'eval_s4', 'eval_s5'];
  const STEPS = [ // [手順の名前, 上に小さく並べるときの名前]
    ['行く避難所を選ぶ', '選ぶ'], ['避難所で書く', '書く'], ['書きもれを確かめる', '確認'], ['本部に報告する', '報告']
  ];
  const BEHIND = ['toolbar', 'easy-form-container', 'preview-auto-eval-bar', 'workspace', 'privacy-note'];
  const CSS = `
    #ok-home { z-index: 80; }
    #ok-home .hm-noname { margin-bottom: 12px; }
    #ok-home .hm-list .hm-acts { display: flex; flex-wrap: wrap; justify-content: flex-end; gap: 6px; }
    #ok-home .hm-list li { flex-wrap: wrap; }
    #ok-home .bk { margin: 10px 0; border: 2px solid #475569; border-radius: 10px; background: #ffffff; overflow: hidden; }
    #ok-home .bk-row { display: grid; grid-template-columns: minmax(0, 1fr) 52px 88px; align-items: center; gap: 6px; padding: 5px 8px; }
    #ok-home .bk-head { background: #0b3a5e; color: #ffffff; font-size: 14px; font-weight: 700; }
    #ok-home .bk details { margin: 0; padding: 0; border: 0; border-top: 1px solid #94a3b8; border-radius: 0; }
    #ok-home .bk summary { min-height: 46px; list-style: none; cursor: pointer; font-size: 15px; }
    #ok-home .bk summary::-webkit-details-marker { display: none; }
    #ok-home .bk summary b { overflow-wrap: anywhere; line-height: 1.35; }
    #ok-home .bk summary b::before { content: '▶ '; color: #0369a1; font-size: 12px; }
    #ok-home .bk details[open] summary { background: #e0f2fe; }
    #ok-home .bk details[open] summary b::before { content: '▼ '; }
    #ok-home .bk summary span { font-size: 14px; line-height: 1.3; }
    #ok-home .bk .bk-half, #ok-home .bk .bk-done, #ok-home .bk .bk-sent { padding: 3px 5px; border-radius: 6px; font-weight: 700; }
    #ok-home .bk .bk-half { background: #fef3c7; color: #78350f; }
    #ok-home .bk .bk-done { background: #dcfce7; color: #14532d; }
    #ok-home .bk .bk-sent { background: #dbeafe; color: #1e3a8a; }
    #ok-home .bk .hm-list { margin: 0; padding: 0 10px 8px; }
    #ok-home .bk .hm-list li { border-top: 0; }
    #ok-home .bk .hm-acts button.hm-gray { flex: 1 1 auto; min-width: 0; padding: 6px 8px; }
    html:is([data-ok-size="3"], [data-ok-size="4"]) #ok-home .bk-head { display: none; }
    html:is([data-ok-size="3"], [data-ok-size="4"]) #ok-home .bk-row { grid-template-columns: 50px auto; justify-content: start; }
    html:is([data-ok-size="3"], [data-ok-size="4"]) #ok-home .bk-row b { grid-column: 1 / -1; }
    #ok-home .hm-list li > span { flex: 1 1 9em; min-width: 0; }
    #ok-home .hm-list li small { display: block; color: #334155; font-size: 14px; }
    #ok-home .hm-list button { padding: 6px 12px; }
    #ok-home .hm-list button.hm-gray { border-color: #64748b; color: #0f172a; }
    #ok-home .ok-size { margin-top: 20px; }
    /* 最初の画面：次にすることを1つ大きく */
    #ok-home .hm-now { margin-top: 0; }
    #ok-home .hm-now b { margin: 0; font-size: 22px; }
    #ok-home .hm-now .hm-todo { margin: 6px 0 12px; }
    #ok-home .hm-now .hm-main, #ok-home .hm-first .hm-look { min-height: 68px; font-size: 21px; }
    #ok-home .hm-more .hm-flow { margin-top: 4px; }
    #ok-home .hm-first .hm-acts { flex: 1 1 100%; }
    /* 1問ずつの画面：上の帯を低くして、答えのボタンが最初から見えるようにする（進みぐあいは下の棒で出す） */
    body.ok-easy #ok-home .hm-here { padding-top: 6px; padding-bottom: 6px; }
    body.ok-easy #ok-home .hm-here .hm-bar, body.ok-easy #ok-home .hm-here .hm-title { display: none; }
    body.ok-easy #ok-home .hm-here .hm-name { font-size: 17px; }
    #ok-home h1.ez-q { margin-top: 8px; }
    #ok-home .ez-form { margin-bottom: 8px; line-height: 1.4; }
    #ok-home details.ez-tips { margin: 0 0 10px; }
    #ok-home .ez-tips summary { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 6px 6px 12px; border-radius: 12px; background: #e0f2fe; color: #0f172a; font-size: 14px; list-style: none; }
    #ok-home .ez-tips summary::-webkit-details-marker { display: none; }
    #ok-home .ez-tips summary b { flex: none; padding: 4px 10px; border: 1.5px solid #0369a1; border-radius: 22px; background: #ffffff; color: #075985; font-size: 15px; }
    #ok-home .ez-tips[open] summary b { background: #075985; color: #ffffff; }
    #ok-home .hm-restored { border-color: #15803d; background: #f0fdf4; font-weight: 700; }
    #ok-home .ez-tips .ez-help { margin: 6px 0 0; }
    #ok-home .ez-who { margin: 0 0 10px; font-size: 15px; font-weight: 700; }
    body.ok-easy #ok-home .ez-opts { gap: 8px; }
    #step4-drawer:not(.open), #sheets-drawer:not(.open), #help-drawer:not(.open), #step5-drawer:not(.open) { box-shadow: none; }
    /* 印刷・PDFの画面も、最初の画面に合わせて白い背景と大きな文字にする（元は style 属性で色が付いているため !important） */
    .pdf-guide-modal { background: #f1f5f9; color: #0f172a; border-color: #94a3b8; }
    .pdf-guide-modal .drawer-header { background: #0b4f7d; }
    .pdf-guide-modal .drawer-title { color: #ffffff; font-size: 18px; }
    .pdf-guide-modal .drawer-close { width: 46px; height: 46px; background: #ffffff; color: #0f172a; font-size: 24px; }
    .pdf-guide-modal .pdf-guide-body { background: #f1f5f9; }
    .pdf-guide-modal .pdf-option-card { background: #ffffff; border-color: #cbd5e1; }
    .pdf-guide-modal .pdf-option-title { color: #0b4f7d; font-size: 17px; }
    .pdf-guide-modal .pdf-option-badge { display: none; }
    .pdf-guide-modal .pdf-guide-body div { color: #1e293b !important; }
    .pdf-guide-modal .pdf-guide-body .pdf-option-title { color: #0b4f7d !important; }
    .pdf-guide-modal .pdf-guide-body [style], .pdf-guide-modal .pdf-guide-steps { font-size: 14.5px !important; line-height: 1.6; }
    .pdf-guide-modal .pdf-guide-steps, .pdf-guide-modal .pdf-guide-filename { background: #f8fafc; border-color: #cbd5e1; overflow-wrap: anywhere; }
    .pdf-guide-modal .d-btn { min-height: 50px; font-size: 16px; }
    .pdf-guide-modal .pdf-guide-footer { background: #ffffff; border-color: #cbd5e1; }
    .pdf-guide-modal .pdf-guide-footer .btn-sub { min-height: 46px; padding: 8px 20px; background: #ffffff; border: 1.5px solid #64748b; color: #0f172a; font-size: 16px; }
    #ok-back { flex-shrink: 0; }
    #ok-edit-tip, #ok-done { display: none; }
    body.ok-edit #ok-edit-tip { display: block; margin-bottom: 10px; color: #ffffff; font-size: 14px; line-height: 1.5; }
    .ef-stack > .hm-bar, .hm-go { display: none; }
    body.ok-edit .ef-stack > .hm-bar { display: flex; }
    /* 書く画面：項目の並びに矢印と「済み」を付け、項目の終わりに「次へ」を出す */
    body.ok-edit .ef-jump-chip:not(:last-child)::after { content: ' →'; }
    body.ok-edit .ef-jump-chip.done { border-color: #15803d; background: #dcfce7; color: #14532d; }
    body.ok-edit .ef-jump-chip.done::before { content: '✓ '; }
    body.ok-edit .ef-jump-chip.now { border-color: #0369a1; background: #0369a1; color: #ffffff; }
    body.ok-edit .hm-go { display: block; width: 100%; min-height: 48px; margin-top: 14px; padding: 8px 12px; border: 2px solid #0369a1; border-radius: 10px; background: #eff6ff; color: #075985; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
    @media print { .hm-bar, .hm-go { display: none !important; } }
    body.ok-edit #ok-done { display: inline-flex; }
    body.ok-edit .toolbar-inner { flex-flow: row wrap; align-items: center; justify-content: flex-start; gap: 6px 10px; }
    body.ok-edit .mobile-quick-bar { flex: 1 1 0; width: auto; }
    body.ok-edit .ef-sticky-actions .ef-act-btn { min-height: 48px; }
    body.ok-edit .toolbar-title, body.ok-edit .toolbar-right, body.ok-edit .mobile-brand, body.ok-edit .mobile-quick-actions,
    body.ok-edit #ef-card-plan, body.ok-edit .ef-top-banner, body.ok-edit .ef-stack > .ok-size, body.ok-edit .ef-act-btn.check { display: none !important; }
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

  /* 保存した全シートの目印。渡すファイルを作った後に書き足したら、「次にすること」を戻すために使う */
  function hashOf(text) {
    let hash = 0;
    for (const ch of text) hash = (hash * 31 + ch.codePointAt(0)) | 0;
    return hash;
  }
  /* 本部につないだ端末（cloud.js）で、本部へ送る形。CSVと同じ列。聞き取った相手の氏名だけは入れない */
  const contentMark = s => `n${hashOf(sheetContentKey(s.state))}`; // n：氏名・連絡先も入れて送った印
  const noInformant = state => { const fields = { ...fieldsOf(state) }; delete fields.info_manager; return { ...state, fields }; };
  const forCloud = s => ({ id: s.id, name: fieldsOf(s.state).shelter_name, hash: contentMark(s), cols: buildCsvColumnsFromState(noInformant(s.state)).map(c => [c[0], String(c[1] || '')]) });
  const notSent = () => savedSheets.filter(isDone).filter(s => okCloud.mine(s.id)).filter(s => { const r = okCloud.sentOf(s.id); return !r || r[0] !== contentMark(s); });
  const sendAll = () => { if (!isPractice(collectSheetState())) keepCurrentSheet(); okCloud.put(notSent().map(forCloud)); render(); };
  /* 「この避難所は終わり」を押した記録で、まだ一度も届いていない分を送る。控えや引き継ぎで取り込んだ記録は送らない */
  const sendFinished = () => okCloud.put(savedSheets.filter(s => (readState().checked || []).includes(s.id) && !okCloud.sentOf(s.id)).map(forCloud));
  const byFile = () => { moreOpen.file = true; show('send'); };
  const signature = () => hashOf(savedSheets.map(s => sheetContentKey(s.state)).sort().join('\n'));

  const fieldsOf = state => (state && state.fields) || {};
  const nameOf = state => fieldsOf(state).shelter_name || '（避難所名が未記入）';
  const rated = state => EVALS.filter(k => state && state.groups && state.groups[k]).length;
  const finished = state => rated(state) === EVALS.length && !!fieldsOf(state).shelter_name && !!fieldsOf(state).municipality;

  /* 書き終わり：「書きもれを確かめる」を済ませた記録。別の記録に移った後は、評価が全部付いていれば書き終わりとみなす */
  const isDone = sheet => (readState().checked || []).includes(sheet.id) || (sheet.id !== activeSheetId && finished(sheet.state));
  const progress = sheet => (isDone(sheet) ? '書き終わり' : `途中（評価 ${rated(sheet.state)}/5）`);

  /* 本部に渡すファイルに入れた記録の印（中身の目印と日時）。入れた後に書き直したかも分かる */
  const filedOf = sheet => (okCloud.on() ? okCloud.sentOf(sheet.id) : (readState().filed || {})[sheet.id]);
  const statusOf = sheet => {
    if (okCloud.on() && okCloud.otherOf(sheet.id)) return ['🗂 別の災害', 'sent'];
    const filed = filedOf(sheet);
    if (filed && filed[0] !== (okCloud.on() ? contentMark(sheet) : hashOf(sheetContentKey(sheet.state)))) return ['✏️ 変更あり', 'half'];
    if (!isDone(sheet)) return ['✏️ 途中', 'half'];
    return filed ? [okCloud.on() ? '✓ 本部に届いた' : '📤 作成済み', 'sent'] : okCloud.on() ? ['📡 まだ届いていない', 'half'] : ['✓ 終わり', 'done'];
  };

  /* 書き方：かんたん（1問ずつ。kantan.js）か、元と同じ画面か。初めは「かんたん」 */
  const isEasy = () => readState().mode !== 'normal';

  /* 練習用の見本が入ったままか。本部に渡すファイルに混ざらないよう、自動では保存しない */
  const isPractice = state => !activeSheetId && fieldsOf(state).shelter_name === SAMPLE_NAME;

  const home = el('section');
  home.id = 'ok-home';
  home.setAttribute('aria-label', 'アセスメント入力の最初の画面');
  const head = el('div', '', 'hm-head');
  const topLink = el('a', '← トップページへ');
  topLink.href = '../';
  head.append(el('b', 'アセスメント入力　富山県歯科医師会版【ブラッシュアップ案】'), topLink);
  const body = el('div', '', 'hm-body');
  const here = el('div', '', 'hm-here'); // 今どこにいるか。どの画面でも一番上に出したままにする
  home.append(head, here, body);
  let screen = 'menu';
  let viewId = null; // 「記録を見る」で開いている記録
  let timer = 0;
  let chipTimer = 0;
  let restoredText = ''; // 控えから戻した結果。一覧の上に出す
  let hereTitle = '';
  let moreOpen = {}; // 最初の画面で開いている「ほかにしたいこと」など

  /* 最初の画面が出ている間は、後ろの入力欄とボタンをキーボードでも触れないようにする */
  function setBehind(on) {
    document.body.classList.toggle('ok-home-on', on); // お知らせを、下のボタンに重ならないよう上に出す
    BEHIND.forEach(id => { document.getElementById(id).inert = on; });
  }

  function show(name) {
    if (name !== 'sheets') restoredText = '';
    hideFloatingRichBar();
    closeMobileMenu();
    const wasEasy = !home.hidden && screen === 'easy';
    if ((document.body.classList.contains('ok-edit') || wasEasy) && !isPractice(collectSheetState())) keepCurrentSheet();
    if (wasEasy) okEasy.leave();
    clearTimeout(timer);
    screen = name;
    document.body.classList.remove('ok-edit');
    home.hidden = false;
    setBehind(true);
    render();
    home.scrollTop = 0;
    const title = body.querySelector('h1') || here.querySelector('h1');
    if (title) title.focus({ preventScroll: true });
    if (name === 'easy') okEasy.arrive();
  }

  /* 最初の画面を閉じて、元の画面を出す。edit のときは、書くのに要るボタンだけにする */
  function hide(edit) {
    document.body.classList.toggle('ok-edit', !!edit);
    home.hidden = true;
    setBehind(false);
    if (edit) {
      const now = collectSheetState();
      tip.replaceChildren(el('b', `📍 今ここ：避難所で書く　${isPractice(now) ? '練習中（架空の避難所）' : nameOf(now)}`), el('div', '書いた内容は、この端末に自動で保存されます。'));
      setViewMode('form');
      markChips();
      document.querySelector('.ef-stack > .hm-bar').replaceWith(stepBar(1));
    } else { updateAutoFit(); fitAllFields(); }
    window.scrollTo(0, 0);
    backButton.focus({ preventScroll: true });
  }

  /* 見本が残っていれば片付けてから、書く画面で run を行う */
  function write(run) {
    if (isPractice(collectSheetState())) clearAllFields();
    if (isEasy()) {
      if (run) run();
      okEasy.start();
      show('easy');
      window.scrollTo(0, 0);
      return;
    }
    hide(true);
    if (run) run();
    window.scrollTo(0, 0); // 手順と項目の並びを最初に見せる
  }

  /* 書きもれの所を開く。key は入力欄の名前 */
  function fix(key, selector) {
    if (isEasy()) { okEasy.start(key); show('easy'); } else { hide(true); focusCheckTarget(selector); }
  }

  /* おかしい人数の知らせ。「直す」か、「この数で合っている」（ありえない組み合わせは「あとで確かめる」）を選ぶ */
  const askDialog = document.getElementById('ask-dialog');
  askDialog.addEventListener('close', () => askDialog.classList.remove('ask-num'));
  function askNumbers(list, onFix, onGo) {
    const bad = list.some(i => i.level === 'bad');
    okAsk(`${list.map(i => i.text).join('\n')}\n打ち間違いがないか、確かめてください。`, () => {
      if (!bad) acceptNumbers(list);
      onGo();
    }, { title: '⚠️ 人数を確かめてください', yes: bad ? 'あとで確かめる' : 'この数で合っている', no: '直す', onNo: onFix });
    askDialog.classList.add('ask-num');
  }

  function acceptNumbers(list) {
    const place = okNumbers.placeOf(fieldsOf(collectSheetState()));
    list.forEach(i => okNumbers.accept(place, i));
  }

  /* 元と同じ画面では、人数の欄を離れたときと、単位（人・％）を選んだときに調べる */
  function checkTyped(target, key) {
    if (!home.hidden || !okNumbers.labels[key]) return;
    setTimeout(() => {
      if (document.querySelector('dialog[open]')) return;
      const odd = okNumbers.ofSheet(collectSheetState()).filter(i => key === 'evacuee_total' || i.keys.includes(key));
      if (odd.length) askNumbers(odd, () => target.focus(), () => {});
    }, 0);
  }

  function backToWriting() {
    if (isEasy()) { okEasy.start(); show('easy'); } else hide(true);
  }

  /* 練習。かんたんでは架空の話を読みながら1問ずつ答え、元と同じ画面では記入済みの見本を見る */
  function practiceStart() {
    if (!isPractice(collectSheetState()) && !keepCurrentSheet()) return;
    if (!isEasy()) { hide(true); fillSampleData(); return; }
    activeSheetId = null; // 保存済みシートを練習で上書きしない
    persistActiveSheetId();
    applySheetState({ fields: { shelter_name: SAMPLE_NAME, municipality: '〇〇市', author_name: '歯科 健一', author_org: '〇〇県歯科医師会 JDAT' }, richFields: {}, checks: {}, groups: { author_role: '1' }, multis: {}, manualOverrides: {} });
    fillCurrentDateTime();
    okEasy.start();
    show('easy');
  }

  function endPractice() {
    clearAllFields();
    show('menu');
  }

  function modeSwitch() {
    const box = el('div', '', 'ez-mode');
    box.setAttribute('role', 'group');
    box.setAttribute('aria-label', '書き方');
    [[true, 'かんたん', '1問ずつ案内が出る'], [false, '元と同じ画面', '1枚の表に書く']].forEach(([easy, title, sub]) => {
      const b = button(title, () => { writeState({ mode: easy ? 'easy' : 'normal' }); render(); });
      b.append(el('small', sub));
      b.setAttribute('aria-pressed', String(isEasy() === easy));
      box.append(b);
    });
    return box;
  }

  /* 画面の名前は、上の「今ここ」の帯に出す */
  function heading(text) {
    hereTitle = text;
    return '';
  }

  /* 画面ごとの [手順の番号（なければ null）, 避難所の名前など] */
  function place() {
    const now = collectSheetState();
    const name = isPractice(now) ? '練習中（架空の避難所）' : nameOf(now);
    return { places: [0, ''], easy: [1, name], check: [2, name], saved: [2, name], send: [3, ''] }[screen] || [null, ''];
  }

  function renderHere() {
    const menu = screen === 'menu';
    const [at, name] = place();
    if (screen === 'easy') hereTitle = '避難所で書く';
    const text = el('div', '', 'hm-where');
    const h = el(screen === 'easy' ? 'div' : 'h1', '', 'hm-title');
    if (screen !== 'easy') h.tabIndex = -1;
    h.append(el('span', '📍 今ここ', 'hm-pin'), hereTitle);
    text.append(h);
    if (name) text.append(el('div', name, 'hm-name'));
    const row = el('div', '', 'hm-row');
    if (!menu) row.append(button('← 最初に戻る', () => show('menu'), 'hm-back'));
    row.append(text);
    here.replaceChildren(okCloud.badge(), row, ...(at === null ? [] : [stepBar(at)]));
    head.hidden = !menu;
    here.classList.toggle('menu', menu);
  }

  const pickPlaces = () => { show('places'); openPicker('plan'); };

  function row(title, sub, buttons) {
    const li = el('li');
    const text = el('span');
    text.append(el('b', title), el('small', sub));
    const acts = el('div', '', 'hm-acts');
    acts.append(...buttons);
    li.append(text, acts);
    return li;
  }

  /* 前に書いた記録を、間違えて書き換えないための確認。書き終わった記録や、別の日の記録を開くときに聞く。
     go は、選んだ後に書く画面を出す方法（元と同じ画面の一覧からは、その場で開く） */
  const evalDay = s => { const f = fieldsOf(s.state); return f.eval_month && f.eval_day ? `${f.eval_month}/${f.eval_day}` : ''; };
  const today = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const isToday = s => !evalDay(s) || evalDay(s) === today();
  function writeAnew(s) {
    const before = activeSheetId;
    reevaluateSheet(s.id);
    if (!activeSheetId || activeSheetId === before) return; // 今の記録を残せなかったときは、何も変えない
    fillAuthor(true);
    const plan = readPlan();
    const it = plan.find(x => { const p = planSheet(x); return x.sheetId === s.id || (p && p.id === s.id); });
    if (it) { it.sheetId = activeSheetId; okWrite(PLAN_KEY, plan); renderPlan(); }
    showToast(`「${nameOf(s.state)}」を新しく書き始めました。前の記録は残っています`);
  }
  function askAgain(s, go = write) {
    const done = isDone(s);
    const day = isToday(s) ? '今日' : evalDay(s);
    const d = el('dialog', '', 'ok-dialog');
    d.id = 'again-dialog';
    const title = el('h2', done ? `${day}に書いた記録があります` : `${day}に書きかけた記録があります`);
    title.id = 'again-title';
    d.setAttribute('aria-labelledby', 'again-title');
    const choice = (text, sub, run, className) => {
      const b = button(text, () => { d.close(); if (run) go(run); }, className);
      if (sub) b.append(el('small', sub));
      return b;
    };
    const row = el('div', '', 'ok-row');
    row.append(
      choice('新しく評価を書く', `${day}の記録は、そのまま残ります`, () => writeAnew(s), 'main'),
      choice(done ? '前の記録を直す' : '続きを書く', done ? `${day}の内容が書き換わります。間違いを直すときだけ` : `${day}の評価として書きます`, () => switchToSheet(s.id)),
      choice('やめる'));
    d.append(title, el('p', `「${nameOf(s.state)}」をどうしますか？`), row);
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
  }
  /* 「行く避難所」から開く。まだなら書き始め、今日の途中の記録なら続きを開く */
  function openPlan(id, go = run => run()) {
    const it = readPlan().find(x => x.id === id);
    const s = it && planSheet(it);
    if (s && (isDone(s) || !isToday(s))) askAgain(s, go); else go(() => startPlan(id));
  }
  /* 「直す」。別の日の記録のときだけ聞く */
  const editSheet = s => (isToday(s) ? write(() => switchToSheet(s.id)) : askAgain(s));

  /* 今どの手順か。[手順の番号（0〜3、全部済んだら4）, すること, ボタン, 押したとき, 小さいボタン, 押したとき] */
  function nextStep(cur, saved, plan) {
    const active = savedSheets.find(s => s.id === activeSheetId);
    if (cur && !(active && isDone(active))) {
      return finished(cur) ? [2, `「${nameOf(cur)}」に書きもれがないか見る`, '確かめる', () => show('check'), 'まだ書く', () => write()]
        : [1, `「${nameOf(cur)}」の続きを書く（評価 ${rated(cur)}/5まで済み）`, '続きを書く', () => (active && !isToday(active) ? askAgain(active) : write())];
    }
    const half = plan.find(it => { const s = planSheet(it); return s && !isDone(s); });
    if (half) return [1, `「${half.name}」の続きを書く`, '続きを書く', () => openPlan(half.id, write)];
    const todo = plan.find(it => !planSheet(it));
    if (todo) return [1, `「${todo.name}」に着いたら押す`, '書き始める', () => write(() => startPlan(todo.id))];
    if (!savedSheets.length && !cur) return [0, 'きょう行く所を、一覧から選びます', '避難所を選ぶ', pickPlaces];
    if (okCloud.on()) {
      const rest = notSent().length;
      return rest ? [3, `まだ本部に届いていない記録が${rest}件あります`, '本部に報告する', sendAll, 'ほかの避難所にも行く', pickPlaces] : [4, '', '次の避難所を選ぶ', pickPlaces];
    }
    const sig = signature();
    if (saved.sent !== sig || (cur && !activeSheetId)) return [3, 'パスワードを入れて本部とつなぐと、自動で届きます', '本部とつないで報告する', () => show('send'), 'ほかの避難所にも行く', pickPlaces];
    if (saved.handed !== sig) return [3, `ファイルはできました（${saved.sentAt}）。本部が決めた方法で渡してください`, '本部に渡した', () => { writeState({ handed: sig }); show('menu'); }, '本部とつなぐ・ファイルをもう一度作る', () => show('send')];
    return [4, '', '次の避難所を選ぶ', pickPlaces];
  }

  function stepNo(i, at) {
    const no = el('span', i < at ? '✓' : String(i + 1), `hm-no${i < at ? ' done' : i === at ? ' now' : ''}`);
    no.setAttribute('aria-hidden', 'true');
    return no;
  }

  /* 手順の印を押したときに開く画面。まだ開けない手順は null（灰色で、押せない見た目にする） */
  function stepGo() {
    const cur = hasAnyInput();
    const active = savedSheets.find(s => s.id === activeSheetId);
    const writing = cur && !(active && isDone(active));
    const count = savedSheets.length || (cur && !isPractice(collectSheetState()));
    return [
      () => show('places'),
      writing ? backToWriting : readPlan().length ? () => show('places') : null,
      cur ? () => show('check') : null,
      count ? () => show('send') : null
    ];
  }

  /* 今どの手順かを横に並べた印。押すと、その手順へ移る。at は手順の番号 */
  function stepBar(at) {
    const bar = el('ol', '', 'hm-bar');
    const go = stepGo();
    bar.setAttribute('aria-label', `手順${at + 1}／${STEPS.length}　${STEPS[at][0]}`);
    STEPS.forEach(([, short], i) => {
      if (i) {
        const arrow = el('li', '→', 'hm-arrow');
        arrow.setAttribute('aria-hidden', 'true');
        bar.append(arrow);
      }
      const li = el('li', '', i === at ? 'now' : '');
      if (i === at) li.setAttribute('aria-current', 'step');
      const b = button('', () => go[i] && go[i]());
      b.disabled = !go[i];
      b.append(stepNo(i, at), el('span', short));
      li.append(b);
      bar.append(li);
    });
    return bar;
  }

  function renderMenu() {
    const now = collectSheetState();
    const practice = isPractice(now);
    const cur = hasAnyInput() && !practice ? now : null;
    const saved = readState();
    const plan = readPlan();
    const left = plan.filter(it => !planSheet(it)).length;
    const author = readAuthors();
    const me = author.list.find(a => a.id === author.current);
    const count = savedSheets.length + (cur && !activeSheetId ? 1 : 0);

    const step = nextStep(cur, saved, plan);
    const at = step[0];
    const notes = [
      plan.length ? `行く避難所${plan.length}か所` : '',
      count ? `保存した記録${count}件${left ? `・あと${left}か所` : ''}` : '',
      '',
      at !== 4 ? '' : okCloud.on() ? '本部に届いています' : `報告済み　${saved.sentAt}`
    ];
    const flow = el('ol', '', 'hm-flow');
    const addButtons = box => {
      box.append(button(step[2], step[3], 'hm-main'));
      if (step[4]) box.append(button(step[4], step[5], 'hm-plain'));
    };
    STEPS.forEach(([name], i) => {
      const li = el('li', '', i === at ? 'hm-next' : i < at ? 'done' : '');
      li.append(stepNo(i, at));
      if (i === at) {
        li.setAttribute('aria-current', 'step');
        li.append(el('span', '次にすること'));
      }
      li.append(el('b', name));
      if (notes[i] && i <= at) li.append(el('small', notes[i]));
      flow.append(li);
    });
    const parts = okCloud.on() && !practice ? [el('p', '試験中です。患者さんの名前などは書かないでください。記入者の氏名・連絡先は、本部に届きます。', 'hm-warn'), okCloud.box()] : [el('p', '試験中です。架空のデータだけを入力してください。', 'hm-warn')];
    if (practice) {
      const box = el('div', '練習の途中です。練習の記録は架空で、保存も報告もされません。', 'hm-warn');
      box.append(button('練習を続ける', backToWriting, 'hm-plain'), button('練習を終わる', endPractice, 'hm-plain'));
      parts.push(box);
    }
    if (!me && !practice) { // ふつうはトップページで登録してある。まだの端末だけに出す
      const box = el('div', '', 'hm-warn hm-noname');
      box.append(el('b', '👤 班・名前が、まだ登録されていません'), button('班・名前を登録する', () => openAuthorDialog(), 'hm-plain'));
      parts.push(box);
    }
    if (at === 4) {
      const box = el('div', '', 'hm-next hm-finish');
      box.append(el('b', '✓ 報告まで終わりました'), el('p', '次に行く避難所があれば、選んでください。'));
      addButtons(box);
      parts.push(box);
    } else {
      const box = el('div', '', 'hm-next hm-now');
      box.append(el('span', '次にすること'), el('b', STEPS[at][0]), el('div', step[1], 'hm-todo'));
      addButtons(box);
      parts.push(stepBar(at), box);
    }

    const store = button('', () => show('sheets'), 'hm-saved');
    store.append(el('b', `📁 書いた記録　${savedSheets.length}件`), el('small', savedSheets.length ? `最後の保存 ${savedTime(lastSaved())}　この端末の中` : '避難所のことを書くと、ここに並びます'), el('span', '見る ›'));
    parts.push(store);

    const grid = el('div', '', 'hm-grid');
    const card = (title, sub, onClick, off) => {
      const c = button('', onClick, 'hm-card');
      c.append(el('b', title), el('small', sub));
      if (!off) grid.append(c); // 今は使えない用事は出さない
    };
    const none = !count;
    const noCur = !cur && !practice;
    card('避難所を選ぶ', '行く所を決めて書き始める', () => show('places'));
    card('書きもれを確かめる', nameOf(now), () => show('check'), noCur);
    card('本部に報告する', okCloud.on() ? '届いたか確かめる' : '本部とつないで自動で送る', () => show('send'), none);
    card('印刷・PDF', nameOf(now), () => handlePdfExportClick(), noCur);
    card('D24Hに写す', '見ながら入力する', () => openD24h(), !count && !practice);
    card('次のチームに引き継ぐ', '全部の記録を渡す・受け取る', () => show('handover'));

    const fold = (title, ...inside) => {
      const d = el('details', '', 'hm-more');
      d.open = !!moreOpen[title];
      d.addEventListener('toggle', () => { moreOpen[title] = d.open; });
      d.append(el('summary', title), ...inside);
      return d;
    };
    heading(`最初の画面${at === 4 ? '（報告まで終わり）' : ''}`);
    body.replaceChildren(...parts,
      fold(at === 4 ? '終わった手順' : '報告までの流れ', flow),
      fold('ほかにしたいこと', grid, button('くわしい操作（すべてのボタン）', () => hide(false), 'hm-link')),
      fold('書き方・文字の大きさを変える', modeSwitch(), sizeBox),
      el('p', '富山県歯科医師会様作成のプロトタイプに、カスタマイズを加えた案です（岡山県歯科医師会 調査・情報管理部の委員2名が、GitHub上で作成）', 'hm-sub'));
  }

  function renderPlaces() {
    const plan = readPlan();
    const list = el('ul', '', 'hm-list');
    const first = plan.find(it => { const s = planSheet(it); return s && !isDone(s); }) || plan.find(it => !planSheet(it));
    plan.forEach(it => {
      const s = planSheet(it);
      const go = button(s ? '開く' : '書き始める', () => openPlan(it.id, write), it === first ? 'hm-look' : '');
      const del = button('外す', () => okAsk(`「${it.name}」を、行く避難所から外します。書いた記録は残ります。`, () => {
        if (okWrite(PLAN_KEY, readPlan().filter(x => x.id !== it.id))) renderPlan();
        render();
      }, { title: '外しますか？', yes: '外す', no: 'やめる' }), 'hm-gray');
      const status = s ? progress(s) : 'まだ';
      const li = row(it.name, `${it.muni}　${status}`, [del, go]);
      if (it === first) li.className = 'hm-first';
      list.append(li);
    });
    const about = '行く避難所を選んでおくと、名前・市町村・日時・記入者が自動で入ります。';
    let note = el('p', about);
    if (plan.length) {
      note = el('details');
      note.append(el('summary', '？ 自動で入るもの'), el('p', about));
    }
    const add = button(plan.length ? '避難所を加える' : '避難所の一覧から選ぶ', () => openPicker('plan'), plan.length ? 'hm-plain' : 'hm-main');
    body.replaceChildren(heading('避難所を選ぶ'),
      ...(plan.length ? [] : [note, add]),
      el('h2', `行く避難所（${plan.length}か所）`),
      plan.length ? list : el('p', 'まだありません。', 'hm-sub'),
      ...(plan.length ? [add, note] : []),
      button('避難所を決めずに、白紙から書く', () => {
        if (!isPractice(collectSheetState()) && !keepCurrentSheet()) return;
        write(() => { clearAllFields(); fillCurrentDateTime(); fillAuthor(true); keepCurrentSheet(); });
      }, 'hm-plain'));
  }

  const savedTime = s => {
    const d = new Date(s.updatedAt);
    return isNaN(d) ? '不明' : `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  };
  const lastSaved = () => savedSheets.reduce((a, s) => (s.updatedAt > a.updatedAt ? s : a));

  /* 記録がどこにあるか。開き方が違うと別の保存場所になるので、今の開き方も出す */
  function whereBox() {
    const icon = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone;
    const from = icon ? 'ホーム画面のアイコン' : /\bLine\//i.test(navigator.userAgent) ? 'LINEの中の画面' : 'SafariやChromeなどの画面';
    const box = el('div', '', 'hm-box');
    box.append(el('b', '保存している場所：この端末の中'), el('div', `「書いた記録」から、いつでも見られます。${okCloud.on() ? '「この避難所は終わり」を押すと、本部にも届きます。' : '本部とつなぐと、自動で届きます。'}写真やファイルのアプリには出ません。`));
    const d = el('details');
    const list = el('ul');
    [`今は「${from}」から開いています。次も同じ開き方をしてください。開き方を変えると、保存場所が別になり、記録が見えません。`,
      '別のスマホやタブレットからは見えません。渡すときは「次のチームに引き継ぐ」を使います。',
      'SafariやChromeの「クッキー（Cookie）」や「サイトデータ」、ホーム画面のアイコンを消すと、記録も消えることがあります。'].forEach(t => list.append(el('li', t)));
    d.append(el('summary', '記録が見当たらないとき'), list);
    box.append(d);
    return box;
  }

  /* 本当に端末に書き込まれたかを、読み直して確かめる */
  function isStored(sheet) {
    try { return JSON.parse(localStorage.getItem(SAVED_SHEETS_KEY)).some(s => s.id === sheet.id && s.updatedAt === sheet.updatedAt); } catch (e) { return false; }
  }

  /* 1か所書き終わったとき。保存できたことと、どこにあるかを見せてから次へ進む */
  function renderSaved() {
    const s = savedSheets.find(x => x.id === activeSheetId);
    if (!s) { screen = 'menu'; renderMenu(); return; }
    const box = el('div', '', 'hm-next hm-finish');
    box.classList.add('hm-kept');
    box.append(el('b', '✓ 保存しました'), el('div', `${nameOf(s.state)}　${savedTime(s)}　全部で${savedSheets.length}件`),
      button('この記録を見る', () => view(s.id), 'hm-link'));
    let step = nextStep(collectSheetState(), readState(), readPlan());
    if (okCloud.on() && step[0] === 3 && okCloud.waiting() >= notSent().length) step = [4, '', '次の避難所を選ぶ', pickPlaces]; // 送る準備は済んでいて、自動で届く
    const next = el('div', '', 'hm-next hm-now');
    next.append(el('span', '次にすること'), el('b', step[0] === 3 ? STEPS[3][0] : step[0] === 4 ? '次の避難所へ' : STEPS[step[0]][0]));
    if (step[1]) next.append(el('div', step[1], 'hm-todo'));
    next.append(button(step[2], step[3], 'hm-main'));
    if (step[4]) next.append(button(step[4], step[5], 'hm-plain'));
    body.replaceChildren(heading('書き終わりました'), box, ...(okCloud.on() ? [okCloud.box()] : []), next, backupLater(), whereBox());
  }

  /* ===== 控え：1か所書き終えるたびに、全部の記録をファイルにして、アプリの外に残す =====
     サイトデータを消しても、このファイルから元に戻せる。氏名・連絡先は入れないので、パスワードは要らない */
  const inLine = /\bLine\//i.test(navigator.userAgent);
  const begun = () => { try { return !!readState().backup || !!localStorage.getItem(BACKUP_KEY); } catch (e) { return false; } }; // 一度でも控えを作ったか
  const needBackup = () => { const m = (readState().backup || {}).marks || {}; return savedSheets.filter(s => m[s.id] !== hashOf(sheetContentKey(s.state))); };
  let backing = false;
  let backupError = false;

  async function makeBackup() {
    if (backing || !savedSheets.length) return;
    backing = true;
    backupError = false;
    try {
      const marks = Object.fromEntries(savedSheets.map(s => [s.id, hashOf(sheetContentKey(s.state))]));
      const count = savedSheets.length;
      const name = buildAllSheetsFilename('控え氏名連絡先なし', 'json');
      const done = () => {
        const d = new Date();
        writeState({ backup: { marks, count, name, at: `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}` } });
      };
      /* iPhoneでは、保存の画面を終えてから「控えを作った」ことにする */
      if (downloadBlob(backupText(), 'application/json;charset=utf-8', name)) okShowHandover(name, 'locked', false, () => { done(); if (screen === 'saved' || screen === 'sheets') render(); });
      else done();
    } catch (e) { backupError = true; }
    backing = false;
    if (screen === 'saved' || screen === 'sheets') render();
  }

  /* 控えから元に戻す：ファイルを選ぶだけ。終わったら結果を一覧の上に出す */
  function restoreButton(main) {
    return [button('📂 控えから元に戻す', () => {
      if (isPractice(collectSheetState())) clearAllFields();
      restoredText = '';
      triggerJsonImport(true);
    }, main ? 'hm-main' : 'hm-plain'), el('div', '名前に「控え」と付いた、いちばん新しいファイルを選びます。今ある記録は消えません。', 'hm-sub')];
  }
  function restored(back, same, blank) {
    restoredText = back ? `✓ ${back}件を元に戻しました` : '✓ 戻す記録はありませんでした';
    if (same) restoredText += `（${same}件は、今ある記録をそのまま使います）`;
    if (blank) restoredText += '。記入者の氏名・連絡先は、控えに入っていません。記録を開いて、入れてください';
    show('sheets');
  }

  /* 記入者の登録を変えたら、今書いている途中の記録にも入れる。書き終わった記録と、手で別の人を書いた記録は変えない */
  function authorChanged(before) {
    okCloud.hello(); // 本部の参加者の一覧にも、すぐ出るように
    const now = collectSheetState();
    const f = fieldsOf(now);
    const sheet = savedSheets.find(s => s.id === activeSheetId);
    if (!hasAnyInput() || isPractice(now) || (sheet && isDone(sheet))) return false;
    if (f.author_name && !(before && f.author_name === before.name && (f.author_contact || '') === (before.contact || ''))) return false;
    fillAuthor(true);
    return true;
  }

  /* 書き終わった画面では、控えは「次にすること」の下に置く。まだ始めていない人には、たたんで出す */
  function backupLater() {
    const box = backupBox();
    box.querySelectorAll('.hm-main').forEach(b => { b.className = 'hm-plain'; }); // 青いボタンは、次にすることだけ
    if (inLine || begun()) return box;
    const d = el('details', '', 'hm-more');
    d.open = !!moreOpen.backup;
    d.addEventListener('toggle', () => { moreOpen.backup = d.open; });
    d.append(el('summary', '📥 控えも作っておく（消えたときのため）'), ...box.childNodes);
    return d;
  }

  function backupBox() {
    const left = needBackup().length;
    const last = readState().backup;
    const box = el('div', '', `hm-box hm-backup${left ? '' : ' ok'}`);
    if (inLine) {
      box.append(el('b', '控えのファイルは、この開き方では作れません'), el('div', 'ホーム画面のアイコンか、Safari・Chromeから開くと作れます。ただし、保存場所が別になるので、今の記録は「本部に報告する」で先に渡してください。'));
      return box;
    }
    if (!begun()) {
      box.append(el('b', '控えのファイルは、まだありません'), el('div', '一度作ると、次からは書き終えるたびに、控えも同時に作ります。クッキーやサイトデータを消しても、控えから元に戻せます。'),
        button('📥 控えを作り始める', makeBackup, 'hm-main'), ...restoreButton());
      return box;
    }
    if (backupError) box.append(el('b', '⚠️ 控えを作れませんでした'), el('div', '記録は、この端末の中にあります。もう一度押してください。'));
    else if (backing) box.append(el('b', '控えを作っています…'));
    else if (left) box.append(el('b', `控えがまだの記録が${left}件あります`), el('div', last ? `最後の控え ${last.at}（${last.count}件）` : 'まだ1つも作っていません'));
    else box.append(el('b', '✓ 控えのファイルも作りました'), el('div', `${last.at}　全部で${last.count}件入り`), el('div', '確認の画面が出たら「ダウンロード」や「保存」を押してください（iPhoneは「“ファイル”に保存」）。押さないと残りません。', 'hm-sub'));
    if (!backing) box.append(button(left || backupError ? '📥 今、控えを作る' : '控えをもう一度作る', makeBackup, left || backupError ? 'hm-main' : 'hm-plain'), ...restoreButton());
    const d = el('details');
    const list = el('ul');
    ['場所：スマホの「ダウンロード」です（iPhoneは「ファイル」アプリの中）。名前に「控え」と付いています。',
      '毎回、全部の記録が入ります。いちばん新しい1つがあれば足ります。',
      'パスワードは要りません。どの班が、いつ書いたかは入っています。記入者の氏名・連絡先と、避難所の連絡先は入っていないので、戻した後に入れ直してください。',
      '本部への報告には使わないでください。',
      'スマホの故障や紛失に備えるには、本部が決めた別の場所にも移してください。'].forEach(t => list.append(el('li', t)));
    d.append(el('summary', '控えの場所・中身'), list, button('くわしい説明（消えたときは）', () => { location.href = '../hozon/'; }, 'hm-link'));
    box.append(d);
    return box;
  }

  function view(id) {
    viewId = id;
    show('view');
  }

  /* 保存した記録を、書き換えずに読む */
  function renderView() {
    const s = savedSheets.find(x => x.id === viewId);
    if (!s) { screen = 'sheets'; renderSheets(); return; }
    const parts = [heading(`保存した記録：${nameOf(s.state)}`), el('p', `✓ この端末に保存済み（${savedTime(s)}）　${progress(s)}`, 'hm-box')];
    okEasy.answers(s.state).forEach(([name, rows, mark, meaning]) => {
      parts.push(el('h2', name));
      const list = el('dl', '', 'hm-view');
      rows.forEach(([q, a, free]) => {
        const none = !String(a).trim();
        list.append(el('dt', q), el('dd', none ? (free ? 'なし' : 'まだ書いていません') : a, none && !free ? 'none' : ''));
      });
      if (mark) list.append(el('dt', '評価'), el('dd', `${mark}　${meaning || 'まだ付いていません'}`, meaning ? 'mark' : 'none'));
      parts.push(list);
    });
    parts.push(button('直す', () => editSheet(s), 'hm-main'),
      button('用紙の形で見る・印刷・PDF', () => { if (isPractice(collectSheetState())) clearAllFields(); switchToSheet(s.id); handlePdfExportClick(); }, 'hm-plain'),
      button('書いた記録の一覧へ', () => show('sheets'), 'hm-plain'));
    body.replaceChildren(...parts);
  }

  function renderSheets() {
    if (hasAnyInput() && !activeSheetId && !isPractice(collectSheetState())) keepCurrentSheet();
    const open = [...body.querySelectorAll('.bk details[open]')].map(d => d.dataset.id); // 描き直しても、開いていた行はそのまま
    const table = el('div', '', 'bk');
    const head = el('div', '', 'bk-row bk-head');
    head.append(el('span', '避難所'), el('span', '日付'), el('span', '状態'));
    table.append(head);
    savedSheets.forEach(s => {
      const f = fieldsOf(s.state);
      const [status, look] = statusOf(s);
      const filed = filedOf(s);
      const d = el('details');
      d.dataset.id = s.id;
      d.open = open.includes(s.id);
      const line = el('summary', '', 'bk-row');
      line.append(el('b', nameOf(s.state)), el('span', f.eval_month && f.eval_day ? `${f.eval_month}/${f.eval_day}` : 'なし'), el('span', status, `bk-${look}`));
      const list = el('ul', '', 'hm-list');
      list.append(row('', `${f.municipality || '市町村が未記入'}　${progress(s)}　保存 ${savedTime(s)}　${okCloud.on() && okCloud.otherOf(s.id) ? `「${okCloud.otherOf(s.id)}」の記録です。今の本部には送りません` : okCloud.on() ? (filed ? `本部に届いた時刻 ${filed[1]}` : '本部には、まだ届いていません') : filed ? `渡すファイルを作成 ${filed[1]}` : '渡すファイルは、まだ作っていません'}`, [
        button('消す', () => okAsk(`「${nameOf(s.state)}」の記録を消します。元には戻せません。`, () => { confirmDeleteSheet(s.id); render(); }), 'hm-gray'),
        button('直す', () => editSheet(s), 'hm-gray'),
        ...(okCloud.on() && okCloud.otherOf(s.id) && !filed ? [button('今の災害の記録にする', () => okAsk(`「${nameOf(s.state)}」を、今つないでいる災害の記録にします。書き終わっていれば、本部に送ります。`, () => { okCloud.adopt(s.id); sendFinished(); render(); }, { title: '今の災害の記録にしますか？', yes: 'はい', no: 'やめる' }), 'hm-gray')] : []),
        button('この記録を見る', () => view(s.id), 'hm-look')
      ]));
      d.append(line, list);
      table.append(d);
    });
    const parts = [heading(`書いた記録（${savedSheets.length}件）`)];
    if (restoredText) parts.push(el('p', restoredText, 'hm-box hm-restored'));
    if (savedSheets.length) {
      parts.push(el('p', '行を押すと、見る・直す・消すが出ます。'), table,
        ...(okCloud.on() && notSent().length ? [...(okCloud.waiting() ? [okCloud.box()] : []), button(`まだの${notSent().length}件を本部に送る`, sendAll, 'hm-main')] : []),
        el('p', okCloud.on() ? '「本部に届いた」は自動で届いた印、「変更あり」はその後に書き直した印です。書き直したら、もう一度「この避難所は終わり」を押してください。' : 'まだ本部とつないでいません。つなぐと、書き終わった記録が自動で届きます。「作成済み」はファイルに入れた印、「変更あり」はその後に書き直した印です。', 'hm-sub'),
        el('p', '同じ避難所にまた行ったときは、「避難所を選ぶ」から始めてください。前の記録は残ります。', 'hm-sub'),
        ...(okCloud.on() ? [] : [button('本部とつないで報告する', () => show('send'), 'hm-main')]),
        el('h2', 'どうしてもつながらないとき'),
        button('ファイルで渡す（CSV）', byFile, 'hm-plain'),
        el('h2', '控え'), backupBox());
    } else {
      parts.push(el('p', 'まだありません。避難所のことを書くと、ここに並びます。', 'hm-box'),
        el('p', '記録が消えてしまったときは、控えのファイルから元に戻せます。'), ...restoreButton(true));
    }
    body.replaceChildren(...parts, whereBox());
  }

  function renderCheck() {
    const now = collectSheetState();
    const practice = isPractice(now);
    let issues = analyzeSheetState(now).issues.map(it => ({ ...it, key: (it.selector.match(/data-(?:field|group)="([^"]+)"/) || [])[1] }));
    if (isEasy()) { // かんたんでは、まだ答えていない質問を並べ、同じ内容の知らせは省く
      const open = okEasy.open(now);
      issues = [...open.map(([key, text]) => ({ key, text })), ...issues.filter(it => !okEasy.sectionOpen(it.key, now) && !open.some(([k]) => k === it.key || it.key === 'municipality' || it.key === 'q16_num' && k === 'q15' || it.key === 'q18_num' && k === 'q17' || it.key === 'q20_num' && k === 'q19'))];
    }
    if (isEasy()) issues = issues.filter(it => it.key !== 'author_contact'); // かんたんでは、記入者の登録のときに確かめる
    issues.sort((a, b) => !!b.number - !!a.number); // 人数の知らせを先に出す
    const parts = [heading('書きもれを確かめる')];
    if (issues.length) {
      const list = el('ul', '', 'hm-list');
      const rest = el('ul', '', 'hm-list');
      issues.forEach(it => {
        const li = el('li');
        const buttons = el('div', '', 'hm-acts');
        if (it.number && it.number.level === 'ask') buttons.append(button('合っている', () => { acceptNumbers([it.number]); render(); }, 'hm-gray'));
        if (it.place) buttons.append(button('合っている', () => { okNames.accept(...it.place); render(); }, 'hm-gray'));
        buttons.append(button(it.number || it.contact ? '直す' : '書く', () => fix(it.key, it.selector)));
        li.append(el('span', it.text.replace('の右列「評価」が未選択です', 'の評価が未選択です')), buttons);
        (it.number || it.contact || issues.length <= 3 ? list : rest).append(li);
      });
      parts.push(el('p', `あと${issues.length}か所あります。分からない所は、空けずに「不明」を選んでください。「不明」がない所は、そのままでかまいません。`, 'hm-warn'));
      if (list.children.length) parts.push(list);
      if (rest.children.length) { // 多いときは、まとめておく。人数の知らせは、たたまずに出す
        const d = el('details', '', 'hm-more hm-rest');
        d.open = !!moreOpen.rest;
        d.addEventListener('toggle', () => { moreOpen.rest = d.open; });
        d.append(el('summary', '書いていない所を見る'), rest);
        parts.push(d);
      }
    } else {
      parts.push(el('p', '書きもれはありません。', 'hm-box'));
    }
    const done = practice ? button('練習を終わる', endPractice, 'hm-main') : button('この避難所は終わり', () => {
      if (!keepCurrentSheet() || !activeSheetId || !isStored(savedSheets.find(s => s.id === activeSheetId))) {
        okAsk('この端末に保存できませんでした。記録を消さずに、「本部に報告する」でファイルを作って残してください。', byFile, { title: '⚠️ 保存できていません', yes: 'ファイルを作る', no: 'この画面に戻る' });
        return;
      }
      moreOpen.rest = false;
      writeState({ checked: [...new Set([...(readState().checked || []), activeSheetId])] });
      try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) { /* 空きが減ったときに消されにくくする頼み。断られても使える */ }
      if (okCloud.on()) okCloud.put(savedSheets.filter(s => s.id === activeSheetId).map(forCloud));
      show('saved');
      if (begun() && !inLine && needBackup().length) makeBackup(); // 押した流れのまま、控えも同時に作る
    }, issues.length ? 'hm-plain hm-end' : 'hm-main hm-end');
    if (!practice) done.append(el('small', okCloud.on() ? '→ 本部に報告する' : '→ 次へ'));
    if (practice) parts.push(el('p', '練習の記録は残りません。本番では、最初の画面の「書いた記録」に入ります。', 'hm-sub'));
    if (okCloud.on() && !practice) { // 送る前に、だれの名前と連絡先が届くかを見せる
      const f = fieldsOf(now);
      const { list, current } = readAuthors();
      const me = list.find(a => a.id === current);
      const box = el('div', '', 'hm-box');
      box.append(el('b', '本部に届く記入者'), el('div', `氏名：${f.author_name || '記入なし'}`), el('div', `連絡先：${f.author_contact || '記入なし'}`));
      if (me && (me.name !== f.author_name || (me.contact || '') !== (f.author_contact || ''))) box.append(button(`登録した「${me.name}」に直す`, () => { fillAuthor(true); render(); }, 'hm-main'));
      box.append(button('記入者を変える', () => openAuthorDialog(), 'hm-link'));
      box.classList.add('hm-by2');
      parts.splice(1, 0, box);
    }
    const nav = el('div', '', 'ez-nav hm-endbar'); // 書きもれが多くても、いつも画面の下に見せる
    nav.append(button('← 戻る', backToWriting, 'hm-plain'), done);
    parts.push(nav);
    body.replaceChildren(...parts);
  }

  /* 一覧にまだ入っていない書きかけも、忘れずに入れてから書き出す */
  function exportAll(noContacts) {
    if (!isPractice(collectSheetState()) && !keepCurrentSheet()) return;
    exportAllSheetsCsv(noContacts);
    render();
  }

  function renderSend() {
    const now = collectSheetState();
    const half = savedSheets.filter(s => !isDone(s)).length;
    const parts = [heading('本部に報告する')];
    if (okCloud.on()) {
      const rest = notSent();
      parts.push(el('p', '「この避難所は終わり」を押すと、自動で本部に届きます。電波がないときも、つながったときに自動で届きます。'), okCloud.box());
      if (rest.length) parts.push(el('p', `まだの記録：${rest.map(s => nameOf(s.state)).join('、')}`), button(`まだの${rest.length}件を本部に送る`, sendAll, 'hm-main'));
    } else {
      parts.push(el('p', '本部とつなぐと、書いた記録が自動で本部に届きます。電波がない所でも、先にパスワードを入れておけば、つながったときに自動で届きます。'),
        okCloud.join(() => { sendFinished(); render(); }));
    }
    const odd = savedSheets.filter(s => okNumbers.ofSheet(s.state).length);
    if (odd.length) parts.push(el('p', `⚠️ 人数を確かめたい記録が${odd.length}件あります（${odd.map(s => nameOf(s.state)).join('、')}）。`, 'hm-warn'), button('記録を開いて確かめる', () => show('sheets'), 'hm-plain'));
    if (half) parts.push(el('p', `書きかけの記録が${half}件あります。そのままでも渡せます。`, 'hm-warn'));
    /* 最後の手段：クラウドにつなげないときだけ、ファイルで渡す */
    const last = el('details', '', 'hm-more hm-last');
    last.open = !!moreOpen.file;
    last.addEventListener('toggle', () => { moreOpen.file = last.open; });
    const how = el('ul');
    [['電波がない', '本部の人に会って、AirDropやUSBメモリなどで直接渡す（メールは電波がないと送れません）'], ['電波はあるのに、つながらない', 'メールなどに付けて送る']].forEach(([when, what]) => { const li = el('li'); li.append(el('b', `${when}：`), what); how.append(li); });
    last.append(el('summary', 'どうしてもつながらないとき（ファイルか文で渡す）'),
      el('p', '待てるなら、使わなくて大丈夫です。つながったときに自動で届きます。本部が急いでいて、つながるのを待てないときだけ使います。', 'hm-warn'), how,
      button('ファイルを作る（氏名・連絡先なし）', () => exportAll(true), 'hm-plain'),
      el('p', '特記事項などの文章はそのまま入ります。', 'hm-sub'),
      button('氏名・連絡先も入れて作る', () => exportAll(false), 'hm-plain'),
      el('p', 'ファイルで渡した記録も、後でつながると自動で届きます。避難所の名前が同じなら、二重には数えません。', 'hm-sub'));
    if (hasAnyInput() && !isPractice(now)) {
      const steps = el('ol');
      ['下の「報告文をコピーする」を押す', 'メールなど、本部が決めた方法の画面を開く', '文を書く所を長く押して「ペースト」（貼り付け）を選び、送る'].forEach(t => steps.append(el('li', t)));
      last.append(el('h2', `文で送る（${nameOf(now)}）`), el('p', 'スマホが衛星（スターリンクなど）につながっていて、本部への自動送信も、メールの添付ファイルも使えず、急ぐときに使います。文字だけなら送れることがあります。'), steps,
        el('p', '記入者の氏名・連絡先と、避難所の連絡先が入ります。要らない行は消してから送ってください。長い文なので、ショートメール（SMS）では送りきれないことがあります。', 'hm-warn'),
        button('報告文をコピーする', () => { refreshSummary(false); copySummaryText(); }, 'hm-plain'));
    }
    const why = el('a', '電波がないときの届け方を、くわしく見る');
    why.href = '../tsukaikata/#junban';
    why.className = 'hm-link';
    parts.push(last, why);
    body.replaceChildren(...parts);
  }

  function renderHandover() {
    const make = button('渡すファイルを作る', async () => {
      if (isPractice(collectSheetState())) clearAllFields();
      await exportHandoverFile();
    }, 'hm-main');
    make.disabled = !savedSheets.length && (!hasAnyInput() || isPractice(collectSheetState()));
    body.replaceChildren(heading('次のチームに引き継ぐ'),
      el('h2', '渡す'),
      el('p', '全部の記録を、1つのファイルにします。どの班が、いつ書いたかは入ります。記入者の氏名・連絡先と、避難所の連絡先は入りません。パスワードは要りません。'),
      make,
      el('h2', '受け取る'),
      el('p', '前のチームのファイルを選びます。今ある記録は消えません。'),
      button('ファイルを読み込む', () => {
        if (isPractice(collectSheetState())) clearAllFields();
        triggerJsonImport();
      }, 'hm-plain'),
      el('h2', '活動が終わったら'),
      el('p', '本部が受け取ったことを確かめてから、この端末の記録を消します。'),
      button('この端末の記録をすべて消す', () => openWipeDialog(), 'hm-plain'));
  }

  function render() {
    ({ places: renderPlaces, sheets: renderSheets, saved: renderSaved, view: renderView, check: renderCheck, send: renderSend, handover: renderHandover, easy: okEasy.render }[screen] || renderMenu)();
    renderHere();
  }

  /* 書く画面の項目の並びに、済んだ所と次に書く所の色を付ける */
  function markChips() {
    const { fields: f, groups: g } = buildCurrentStatePayload();
    const done = [f.shelter_name && f.municipality && f.eval_month && f.eval_day, f.evacuee_total, f.author_name, ...EVALS.map(k => g[k]), f.other_issues];
    const at = done.findIndex((v, i) => !v && i < done.length - 1); // 最後の「その他」は書かなくてもよい
    document.querySelectorAll('.ef-jump-chip').forEach((chip, i) => {
      chip.classList.toggle('done', !!done[i]);
      chip.classList.toggle('now', i === at);
    });
  }

  function edited() {
    if (!document.body.classList.contains('ok-edit')) return;
    clearTimeout(chipTimer);
    chipTimer = setTimeout(markChips, 120);
  }

  function changed() {
    if (home.hidden || screen === 'easy') return; // 1問ずつの画面は、打っている途中で作り直さない
    clearTimeout(timer);
    timer = setTimeout(() => { if (!home.hidden) render(); }, 60);
  }

  const backButton = button('← 最初に戻る', () => show('menu'));
  backButton.id = 'ok-back';
  const tip = el('div');
  tip.id = 'ok-edit-tip';
  const doneButton = button('書き終わった', () => show('check'), 'ef-act-btn preview');
  doneButton.id = 'ok-done';

  /* index.html の元の処理から呼ばれる */
  window.okHome = {
    forCloud(id) { const s = savedSheets.find(x => x.id === id); return s && forCloud(s); },
    show, hide, changed, edited, restored, authorChanged, openPlan, begin(id) { openPlan(id, write); },
    sent() { // 本部に渡すファイルを作った
      const d = new Date();
      const sentAt = `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
      const filed = Object.fromEntries(savedSheets.map(s => [s.id, [hashOf(sheetContentKey(s.state)), sentAt]]));
      writeState({ sent: signature(), sentAt, filed });
      changed();
    }
  };

  /* 練習中は避難所の名前を変えられないようにして、練習の記録が本物に混ざらないようにする */
  okPractice.watch(() => isPractice({ fields: { shelter_name: document.querySelector('[data-field="shelter_name"]').textContent.trim() } }), endPractice, '[data-field="shelter_name"], [data-ef-field="shelter_name"]');

  document.head.append(el('style', CSS));
  document.body.append(home);
  const sizeBox = el('div'); // 文字の大きさのボタンは index.html の処理がここに入れる
  sizeBox.className = 'hm-size';
  body.append(sizeBox);
  okEasy.attach({
    body, show, isPractice, sizeBox, askNumbers, renderHere
  });
  const easyButton = button('1問ずつの「かんたん」で書く', () => { writeState({ mode: 'easy' }); okEasy.start(); show('easy'); }, 'hm-go');
  easyButton.id = 'ok-easy';
  document.querySelector('.toolbar-inner').prepend(backButton);
  document.querySelector('.ef-stack').prepend(stepBar(1), tip, easyButton);
  const chips = [...document.querySelectorAll('.ef-jump-chip')];
  const cards = ['basic1', 'basic2', 'basic3', 'sec1', 'sec2', 'sec3', 'sec4', 'sec5', 'other'].map(k => document.getElementById(`ef-card-${k}`));
  cards.forEach((c, i) => c.append(i < cards.length - 1
    ? button(`次へ：${chips[i + 1].textContent.trim()}　▼`, () => scrollToFormCard(cards[i + 1].id), 'hm-go')
    : button('書き終わった　→ 書きもれを確かめる', () => show('check'), 'hm-go')));
  document.querySelector('.ef-sticky-actions').prepend(doneButton);
  ['pick-dialog', 'author-dialog', 'pass-dialog'].forEach(id => document.getElementById(id).addEventListener('close', () => { if (!home.hidden && screen === 'easy') okEasy.render(); else changed(); }));
  /* 元と同じ画面では、連絡先の欄の下に知らせる */
  const contactNotes = ['shelter_contact', 'author_contact'].map(key => {
    const field = document.querySelector(`#easy-form-container [data-ef-field="${key}"]`);
    const note = el('div', '', 'ok-contact-note');
    note.setAttribute('aria-live', 'polite');
    note.hidden = true;
    field.after(note);
    return [key, note];
  });
  function noteContacts() {
    const f = fieldsOf(collectSheetState());
    contactNotes.forEach(([key, note]) => {
      const bad = okContact.check(f[key]);
      note.textContent = bad && `⚠️ ${bad}`;
      note.hidden = !bad;
    });
  }
  document.addEventListener('focusout', e => {
    const key = e.target.dataset && (e.target.dataset.efField || e.target.dataset.field);
    if (key === 'shelter_contact' || key === 'author_contact') setTimeout(noteContacts, 200); // 離れるときに押したボタンが、ずれないように待つ
  });
  document.addEventListener('change', e => { if (e.target.dataset) checkTyped(e.target, e.target.dataset.efField || e.target.dataset.field); });
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-ef-group^="bd_"], [data-group^="bd_"]');
    if (b) checkTyped(b, (b.dataset.efGroup || b.dataset.group).replace('_unit', '_num'));
  });
  /* 所属：都道府県を選ぶ欄（shozoku.js）を、記入者の登録と、元と同じ画面に付ける */
  const auOrg = document.getElementById('au-org');
  auOrg.before(okOrg.picker(() => auOrg.value, v => { auOrg.value = v; }));
  const efOrg = document.getElementById('ef-author-org');
  efOrg.before(okOrg.picker(() => extractPlainFromRich(efOrg), v => { setFieldContent(efOrg, v, ''); handleRichEditorInput(efOrg); }));
  efOrg.addEventListener('input', () => okOrg.sync());

  /* トップページ（jibun.js）で班・名前を登録したり直したりしたときは、書いている途中の記録にも入れる */
  const WAS = 'toyama_plus_saishi_2_1_author_was_v1';
  function takeAuthor() {
    const before = okRead(WAS, null);
    if (!before) return false;
    try { localStorage.removeItem(WAS); } catch (e) { /* 消せなくても、同じ内容をもう一度入れるだけ */ }
    renderAuthors();
    return authorChanged(before);
  }
  const takeAndShow = () => { const old = screen; if (takeAuthor() && !home.hidden && old !== 'easy') render(); };
  window.addEventListener('storage', e => { if (e.key === WAS && e.newValue) takeAndShow(); });
  window.addEventListener('pageshow', e => { if (e.persisted) { renderAuthors(); takeAndShow(); } });

  window.addEventListener('load', () => {
    takeAuthor();
    show('menu');
    if (okCloud.on()) sendFinished();
    // 「使い方・練習」のページから、練習を直接始める（?open=practice）。トップページからは、保存した記録（?open=records）と、本部へ送る画面（?open=send）を開く
    const url = new URL(location.href);
    const open = url.searchParams.get('open');
    if (!['practice', 'records', 'send'].includes(open)) return;
    url.searchParams.delete('open'); // 再読み込みのたびに始まらないよう、印を消しておく
    try { history.replaceState(null, '', url); } catch (e) { /* 消せなくても動作に影響しない */ }
    if (open === 'records') show('sheets'); else if (open === 'send') show('send'); else practiceStart();
  });
})();
