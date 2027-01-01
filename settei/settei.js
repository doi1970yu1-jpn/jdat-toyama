/* 本部の準備：クラウド集計表 → パスワード → 災害の名前 → 班と避難所 → URLとQRコードを作る → 各班に配る、の順に進む。
   各班の端末には、パスワードでつないだときに、登録した避難所が自動で入る（cloud.js）。登録できるのは、報告の担当者だけ */
(function () {
  const DRAFT = 'toyama_plus_area_draft_v3';
  let MUNIS = []; // 選んだ県の市町村
  let rows = []; // 選んだ県の名簿
  okArea.editing = true; // 前の設定で手で加えた名前を「一覧にある」と数えない
  const $ = id => document.getElementById(id);
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };
  const norm = v => String(v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const ua = navigator.userAgent;
  const iPhone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  /* 作りかけ。登録するまで、この端末に残る。ask は、名簿と合わず、どうするか決めていない名前。saved は、今登録されている避難所 */
  const EMPTY = { list: [], ask: [], teams: '', name: '', prefs: ['富山県'], trial: !!okCloud.TRIAL, touched: false };
  let draft = { ...EMPTY };
  let saved = { list: [], name: '', teams: [], pref: '' };
  try { const d = JSON.parse(localStorage.getItem(DRAFT)); if (d && Array.isArray(d.list) && Array.isArray(d.ask)) draft = { ...EMPTY, ...d }; } catch (e) { /* 初めから作る */ }
  const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch (e) { /* 残せなくても、開いている間は使える */ } };
  const inList = x => draft.list.some(y => okArea.same(x, y));
  const add = (...xs) => { draft.list = okArea.unique([...draft.list, ...xs]); };
  const selects = [];
  const fill = s => { const v = s.value; s.replaceChildren(new Option(s.dataset.blank, ''), ...MUNIS.map(m => new Option(m, m))); s.value = MUNIS.includes(v) ? v : ''; };
  const muniSelect = (label, blank) => {
    const s = el('select');
    s.setAttribute('aria-label', label);
    s.dataset.blank = blank;
    fill(s);
    return s;
  };
  /* 選んだ県の名簿に入れ替える */
  function useList() {
    okArea.use(draft.prefs.length ? draft.prefs : ['富山県']);
    const D = window.JDAT_SHELTERS;
    MUNIS = [...D.munis, ...(D.extra || [])];
    rows = D.rows.map(r => ({ name: r[1], muni: D.munis[r[0]], at: r[2], key: norm(r[1]), search: norm(D.munis[r[0]] + r[1] + r[2]) }));
    selects.forEach(fill);
    $('pref-now').textContent = `（${okArea.prefs.join('・')}）`;
  }
  useList();

  /* ===== 手順。上から順に進み、今する手順だけを開く ===== */
  const FLOW = 'toyama_plus_setup_flow_v1'; // この端末で進めた所 { id：どの表か, trial：試験用の表を選んだ, four：班と避難所を見た, made：QRコードを作った }
  const flow = () => { let v = {}; try { v = JSON.parse(localStorage.getItem(FLOW)) || {}; } catch (e) { /* 初めから */ } return v.id === okCloud.hq() ? v : { id: okCloud.hq() }; };
  const mark = x => { memo = { ...flow(), ...memo, ...x, id: okCloud.hq() }; try { localStorage.setItem(FLOW, JSON.stringify(memo)); } catch (e) { /* 残せなくても、開いている間は進める */ } };
  let memo = flow();
  let open = 0;
  let usable = false; // 本部の表から、今の登録を読めたか
  const real = () => !okCloud.isHome() || /[?&]honban\b/.test(location.search); // 本番の表を登録する欄を出すか。試験中は説明だけにし、settei/?honban で開いたときに出す
  const fine = () => same() || (okCloud.isHome() && !!memo.dry); // 登録が済んでいるか、試験なので登録しないことにしたか
  const ready = () => okCloud.on() && okCloud.boss();
  const st = n => document.querySelector(`.st[data-n="${n}"]`);
  const same = () => JSON.stringify([evName(), draft.prefs.join('、'), teamsOf(draft.teams), key(draft.list)]) === JSON.stringify([saved.name, saved.pref || '富山県', saved.teams, key(saved.list)]);
  function done(n) {
    if (n === 1) return (ready() && usable) || (!real() && !!memo.seen);
    if (!done(1)) return false;
    if (n === 2) return okCloud.isHome() || !okCloud.firstCode();
    if (n === 3) return !!evName() && !!draft.prefs.length;
    if (n === 4) return !draft.ask.length && !!(memo.four || draft.list.length || teamsOf(draft.teams).length);
    return !!memo.made && done(2) && (n === 6 ? false : fine() && !draft.ask.length);
  }
  const can = n => (n === 1 ? true : n < 5 ? done(1) && (n === 2 || done(2)) : n === 5 ? [1, 2, 3, 4].every(done) : done(2) && !!memo.made);
  const first = () => [1, 2, 3, 4, 5, 6].find(n => !done(n));
  const STATE = {
    1: () => (!real() ? '試作では、説明だけです' : done(1) ? okCloud.isHome() ? '試験用の表' : '用意した表を登録しました' : ''),
    2: () => (done(2) ? okCloud.isHome() ? '試験中は 8020 のまま' : '作りました' : ''),
    3: () => (done(3) ? `${evName()}　${draft.prefs.join('・')}` : ''),
    4: () => (draft.ask.length ? `⚠️ 確かめる名前が、あと${draft.ask.length}か所` : done(4) ? `${teamsOf(draft.teams).length ? `${teamsOf(draft.teams).length}つの班` : '1〜10班'}・避難所${draft.list.length ? `${draft.list.length}か所` : 'は県内すべて'}` : '決めなくても進めます'),
    5: () => (memo.made ? same() ? '作りました' : fine() ? '作りました（試験なので、登録はしていません）' : '⚠️ 変えた内容を、まだ登録していません' : ''),
    6: () => (can(6) ? 'URL・QRコード・印刷' : '')
  };
  function paint() {
    /* 試験中は、1と2を「クラウドとパスワードの設定」の説明1つにまとめる */
    st(2).hidden = st(2).previousElementSibling.hidden = !real();
    st(1).querySelector('.hd span').firstChild.data = real() ? 'クラウド集計表を登録' : 'クラウドとパスワードの設定';
    if (open && !can(open)) open = first();
    [1, 2, 3, 4, 5, 6].forEach(n => {
      const s = st(n);
      const hd = s.querySelector('.hd');
      const on = open === n;
      s.classList.toggle('ok1', done(n) && !on);
      s.classList.toggle('now', on);
      s.querySelector('.bd').hidden = !on;
      hd.disabled = !can(n);
      hd.setAttribute('aria-expanded', String(on));
      hd.querySelector('i').textContent = done(n) ? '✓' : n > 2 && !real() ? n - 1 : n;
      hd.querySelector('small').textContent = STATE[n]();
      hd.querySelector('b').textContent = on ? 'ここ' : !can(n) ? '🔒' : done(n) && (n > 1 || real()) ? '直す' : '開く';
      if (s.previousElementSibling) s.previousElementSibling.classList.toggle('ok1', done(n - 1));
    });
    $('next1').hidden = real() && !done(1);
    $('next2').hidden = !done(2);
    $('next4').disabled = !!draft.ask.length;
    $('ask-msg').textContent = draft.ask.length ? `「確かめる名前」が、あと${draft.ask.length}か所あります。決めると進めます。` : '';
  }
  function go(n) {
    open = n;
    renderSave(); // 手順を進めただけでも、「作成」を押せるようにする
    paint();
    const s = st(open);
    if (s) { s.scrollIntoView({ block: 'start' }); s.querySelector('.hd').focus({ preventScroll: true }); }
  }
  [1, 2, 3, 4, 5, 6].forEach(n => { st(n).querySelector('.hd').onclick = () => { if (open === n) { open = 0; paint(); } else go(n); }; });
  $('next1').onclick = () => { if (real()) go(2); else { mark({ seen: 1 }); go(3); } };
  $('next2').onclick = () => go(3);
  $('next3').onclick = () => {
    const e = !evName() ? '災害の名前を書いてください。' : !draft.prefs.length ? '避難所の県を選んでください。' : '';
    $('ev-msg').textContent = e;
    if (e) { if (!evName()) $('ev-name').focus(); } else go(4);
  };
  $('next4').onclick = () => { mark({ four: 1 }); go(5); };

  /* ===== 1. クラウド集計表。本部とつなぎ、報告の担当者のパスワードを入れた端末だけで使う ===== */
  let making = false; // 新しい表のURLを入れる欄を開いているか
  async function gate() {
    if (!real() && !ready()) { usable = false; renderHq(); open = first(); changed(true); return; } // 試験中は、つながなくても最後まで試せる
    if (okCloud.on() && !okCloud.boss()) await okCloud.autoBoss(); // 同じ番号なら、2度は聞かない
    renderHq();
    if (ready()) load(); else { usable = false; open = 1; changed(true); }
  }
  const say = t => { $('hq-msg').textContent = t; };
  const qrTitle = () => { $('qr-title').textContent = `JDATアプリ${evName() ? `　${evName()}` : ''}`; };
  function renderHq() {
    const home = okCloud.isHome();
    const wait = real() && home && !ready() && !okCloud.on() && !memo.trial; // まだ、どちらの表を使うか選んでいない
    $('hq-now').textContent = !real() ? '' : home ? (wait ? '' : '試験用の表を使っています') : '✓ この災害のために用意した表を登録しています';
    $('hq-try').hidden = !wait;
    $('hq-new').hidden = making || !real();
    $('hq-tip').hidden = real();
    $('hq-new').textContent = home ? 'この災害の新しい表を登録する' : '別の表に替える';
    $('hq-form').hidden = !making;
    $('hq-home').hidden = home;
    $('gate').hidden = !real() || ready() || wait || making;
    $('gate-tip').textContent = home ? '' : okCloud.on() ? '' : `担当者用のパスワードを入れてください。新しく作った表なら、初めは ${okCloud.FIRST} です（次の手順で変えます）。`;
    if (!$('gate').hidden) $('gate-in').replaceChildren(okCloud.on() ? okCloud.bossJoin(gate) : okCloud.join(gate));
    renderQr();
  }
  async function move(v) {
    $('hq-go').disabled = true;
    say('確かめています…');
    const e = (await okCloud.probe(v)) || okCloud.moveTo(v);
    $('hq-go').disabled = false;
    if (e) { say(`⚠️ ${e}。`); return; }
    const was = memo.id;
    memo = flow();
    making = false;
    usable = false;
    if (was !== memo.id) { draft = { ...EMPTY, trial: okCloud.isHome() && EMPTY.trial }; keep(); useList(); ['pw-team', 'pw-lead'].forEach(id => { $(id).value = ''; }); $('pw-done').hidden = $('pw-hand').hidden = true; }
    $('hq-url').value = '';
    say(ready() ? '✓ 今と同じ表です。' : '✓ 表を登録しました。続けて、この表のパスワードを入れてください。');
    open = 1;
    gate();
  }
  $('hq-try').onclick = () => { mark({ trial: 1 }); making = false; renderHq(); paint(); };
  $('hq-new').onclick = () => { making = true; renderHq(); $('hq-url').focus(); };
  /* 表に貼る文。iPhoneは、押してから読みに行くとコピーできないことがあるので、作り方を開いたときに読んでおく */
  let program = '';
  const getProgram = async () => { if (!program) try { const r = await fetch('hyou.txt'); if (r.ok) program = await r.text(); } catch (e) { /* 押したときに、もう一度読む */ } return program; };
  $('hq-how').ontoggle = getProgram;
  $('gs-copy').onclick = async () => {
    try {
      if (!program && !await getProgram()) throw new Error();
      await navigator.clipboard.writeText(program);
      $('gs-msg').textContent = '✓ コピーしました。';
    } catch (e) { $('gs-msg').textContent = '⚠️ コピーできませんでした。電波のある所で、もう一度押してください。'; }
  };
  $('hq-go').onclick = () => move($('hq-url').value.trim());
  $('hq-home').onclick = () => move(okCloud.HOME);

  /* ===== 2. パスワードを作る ===== */
  const digits = () => { const a = new Uint32Array(1); do crypto.getRandomValues(a); while (a[0] >= 4200000000); return String(a[0] % 1000000).padStart(6, '0'); };
  const pw = id => $(id).value.normalize('NFKC').trim();
  function renderPass() {
    const home = okCloud.isHome();
    $('pw-trial').hidden = !home;
    $('pw-make').hidden = home || !$('pw-done').hidden; // 決めた後は、書き写す番号だけを見せる
    $('next2').textContent = done(2) && !home && $('pw-done').hidden ? '今のパスワードのまま次へ' : '次へ';
  }
  $('pw-auto').onclick = () => { $('pw-team').value = digits(); do $('pw-lead').value = digits(); while (pw('pw-lead') === pw('pw-team')); $('pw-msg').textContent = '作りました。よければ「このパスワードに決める」を押してください。'; };
  async function setPass(wrote) {
    const [team, lead] = [pw('pw-team'), pw('pw-lead')];
    const bad = ![team, lead].every(x => /^\d{6,12}$/.test(x)) ? '2つとも、6〜12桁の数字にしてください。' : team === lead ? '各班用と担当者用は、違う番号にしてください。' : [team, lead].some(x => /^(\d)\1+$/.test(x) || '0123456789012'.includes(x) || '9876543210'.includes(x)) ? '当てられやすい番号です。ほかの番号にしてください。' : '';
    if (bad) { $('pw-msg').textContent = `⚠️ ${bad}`; return; }
    $('pw-go').disabled = $('pw-wrote').disabled = true;
    $('pw-msg').textContent = '確かめています…';
    let error = '';
    try { await okCloud.savePass(team, lead, wrote); } catch (e) { error = e.message; }
    $('pw-go').disabled = $('pw-wrote').disabled = false;
    $('pw-hand').hidden = !(error && (wrote || /頼みごと/.test(error)));
    $('pw-msg').textContent = error ? (/頼みごと/.test(error) ? '' : `⚠️ 変えられませんでした（${error}）。`) : '✓ パスワードを決めました。';
    if (!error) {
      const b = (t, n) => { const d = el('div', `${t}：`); d.append(el('b', n)); return d; };
      $('pw-done').replaceChildren(b('各班用', team), b('担当者用', lead), el('div', '今、紙などに書き写してください。この画面を閉じると、もう出ません。'));
      $('pw-done').hidden = false;
      $('pw-team').value = $('pw-lead').value = '';
    }
    renderPass();
    paint();
  }
  $('pw-go').onclick = () => setPass(false);
  $('pw-wrote').onclick = () => setPass(true);

  /* ===== 災害の名前。「令和9年○○災害（試験）」の形に、（試験）を自動で付ける ===== */
  const ALL = Object.keys(window.JDAT_PREFS);
  const bare = v => okArea.text(v, 60).replace(/[（(]試験[）)]$/, '').trim();
  function evName() {
    const name = bare(draft.name);
    return name && `${name}${draft.trial ? '（試験）' : ''}`;
  }
  /* 登録されている名前から、（試験）を外して、書き直せる形に戻す */
  const evParts = r => {
    const prefs = ALL.filter(p => String(r.pref || '').split('、').includes(p));
    return { name: bare(r.name), prefs: prefs.length ? prefs : ['富山県'], trial: r.name ? /[（(]試験[）)]$/.test(r.name) : !!okCloud.TRIAL };
  };
  $('ev-pref').append(...ALL.map(p => { const l = el('label'); const i = el('input'); i.type = 'checkbox'; i.value = p; l.append(i, p); return l; }));
  $('ev-name').oninput = () => { draft.name = $('ev-name').value; changed(); };
  $('ev-trial').onchange = () => { draft.trial = $('ev-trial').checked; changed(); };
  $('ev-pref').onchange = () => { draft.prefs = ALL.filter(p => $('ev-pref').querySelector(`[value="${p}"]`).checked); useList(); changed(); };

  const key = list => list.map(x => `${norm(x[1])}|${norm(x[0])}`).sort().join('\n');

  /* 今登録されている避難所を読む。作りかけがなければ、それを直すところから始める */
  async function load() {
    usable = false;
    $('now').textContent = '確かめています…';
    try {
      const r = await okCloud.call({ do: 'check' });
      if (!Array.isArray(r.area) || !Array.isArray(r.teams)) { $('now').textContent = '⚠️ まだ登録できません。本部の表（Google）のプログラムを、新しいものに替えてください。'; open = 1; changed(true); return; }
      usable = true;
      saved = { list: r.area, name: r.name, teams: r.teams, pref: r.pref };
      if (!draft.touched) { draft = { ...evParts(r), list: [...r.area], ask: [], teams: r.teams.join('\n'), touched: false }; useList(); }
    } catch (e) { $('now').textContent = `⚠️ ${e.message}。電波のある所で、開き直してください。`; open = 1; changed(true); return; }
    renderHq();
    open = first();
    changed(true);
  }

  /* ===== 名前を貼って、名簿と照らし合わせる ===== */
  const bulkMuni = muniSelect('貼った避難所の市町村', '市町村も一緒に書いてある・分からない');
  $('bulk-muni').append(bulkMuni);
  selects.push(bulkMuni);

  /* 1行から、避難所の名前と市町村を取り出す。表計算から貼った「名前 市町村 住所」の並びにも合わせる */
  function parse(line, muni) {
    const s = line.normalize('NFKC').replace(/^\s*(?:\d{1,3}\s*[.)、:]\s*|[①-⑳]\s*|[・●○■□◯*]\s*|-\s+)/, '').trim();
    if (!s) return null;
    const cells = s.split(/[\t,、|]+/).map(x => x.trim()).filter(Boolean);
    const found = MUNIS.find(m => cells.includes(m) || s.split(/\s+/).includes(m));
    const m = found || muni;
    const rest = cells.map(c => c.split(/\s+/).filter(w => w !== found).join(' ')).filter(c => c && /[^\d\s-]/.test(c));
    const hit = rest.find(c => rows.some(r => r.key === norm(c)));
    let name = hit || rest[0] || '';
    if (!hit && !found) { // 「富山市興南中学校」のように、市町村名がつながっているとき
      const head = MUNIS.find(x => norm(name).startsWith(norm(x)) && rows.some(r => r.muni === x && r.key === norm(name).slice(norm(x).length)));
      if (head) return { name: norm(name).slice(norm(head).length), muni: head };
    }
    return name ? { name, muni: m || '' } : null;
  }

  function check() {
    const lines = $('bulk').value.split(/\r?\n/).map(l => parse(l, bulkMuni.value)).filter(Boolean);
    const msg = $('bulk-msg');
    if (!lines.length) { msg.textContent = '避難所の名前を、1行に1つずつ書いてください。'; return; }
    let hit = 0;
    let again = 0;
    lines.forEach(x => {
      const full = rows.filter(r => r.key === norm(x.name) && (!x.muni || r.muni === x.muni));
      const munis = [...new Set(full.map(r => r.muni))];
      if (munis.length === 1) {
        const p = [full[0].name, munis[0]];
        if (inList(p)) again++;
        add(p);
        hit++;
      } else if (inList([x.name, x.muni])) { hit++; again++; }
      else if (!draft.ask.some(a => okArea.same([a.name, a.muni], [x.name, x.muni]))) draft.ask.push({ name: okArea.text(x.name, 40), muni: x.muni });
    });
    $('bulk').value = '';
    const left = lines.length - hit;
    msg.textContent = left ? `${lines.length}か所のうち、${hit}か所は名簿にありました。残りの${left}か所を、下で確かめてください。` : `✓ ${lines.length}か所すべて、確かめられました。${again ? `（${again}か所は、もう入っていました）` : ''}`;
    changed();
  }
  $('bulk-go').onclick = check;

  function renderAsk() {
    const box = $('ask');
    box.hidden = !draft.ask.length;
    box.replaceChildren(el('h3', `⚠️ 確かめる名前　あと${draft.ask.length}か所`));
    draft.ask.forEach(a => {
      const d = el('div', '', 'q');
      const out = () => { draft.ask = draft.ask.filter(x => x !== a); };
      const full = rows.filter(r => r.key === norm(a.name) && (!a.muni || r.muni === a.muni));
      const near = full.length ? [...new Map(full.map(r => [r.muni, r])).values()] : okNames.similar(a.name, a.muni);
      d.append(el('b', `「${a.name}」${a.muni ? `（${a.muni}）` : ''}`), el('div', full.length ? '同じ名前の避難所が、いくつかの市町村にあります。どれですか？' : near.length ? '名簿と少し違います。もしかして、これですか？' : '名簿にありません。'));
      near.slice(0, 5).forEach(r => d.append(button(`${r.name}（${r.muni}）`, () => { add([r.name, r.muni]); out(); changed(); }, 'pick')));
      const m = muniSelect('市町村', '市町村を選ぶ');
      m.value = a.muni;
      const err = el('div', '', 'err');
      err.setAttribute('role', 'alert');
      if (!full.length) {
        if (!a.muni) d.append(m);
        d.append(button('名簿にない避難所として、このまま入れる', () => {
          const muni = a.muni || m.value;
          if (!muni) { err.textContent = '市町村を選んでください。'; m.focus(); return; }
          add([a.name, muni]);
          out();
          changed();
        }, 'sub'));
      }
      d.append(button('入れない', () => { out(); changed(); }, 'sub'), err);
      box.append(d);
    });
  }

  /* ===== 一覧から選ぶ ===== */
  const pickMuni = muniSelect('市町村', '市町村を選ぶ');
  $('pick-muni').append(pickMuni);
  selects.push(pickMuni);
  let shown = [];
  function renderPick() {
    const words = $('pick-word').value.normalize('NFKC').toLowerCase().split(/\s+/).filter(Boolean);
    const box = $('pick-list');
    const all = $('pick-all');
    shown = pickMuni.value || words.length ? rows.filter(r => (!pickMuni.value || r.muni === pickMuni.value) && words.every(w => r.search.includes(w))) : [];
    const left = shown.filter(r => !inList([r.name, r.muni])).length;
    all.hidden = !left || left < 2;
    all.textContent = `出ている避難所を、全部入れる（${left}か所）`;
    $('pick-msg').textContent = shown.length ? `${shown.length}か所　押すと入ります。もう一度押すと外れます。` : pickMuni.value || words.length ? '見つかりません。' : '市町村を選ぶか、名前の一部を書くと、出てきます。';
    box.replaceChildren(...shown.map(r => {
      const p = [r.name, r.muni];
      const on = inList(p);
      const b = button(`${on ? '✓ ' : ''}${r.name}`, () => { if (inList(p)) draft.list = draft.list.filter(x => !okArea.same(x, p)); else add(p); const top = box.scrollTop; changed(); box.scrollTop = top; }, on ? 'pick on' : 'pick');
      b.setAttribute('aria-pressed', String(on));
      b.append(el('small', r.muni + r.at));
      return b;
    }));
  }
  pickMuni.onchange = renderPick;
  $('pick-word').oninput = renderPick;
  $('pick-all').onclick = () => { add(...shown.map(r => [r.name, r.muni])); changed(); };

  /* ===== 決めた避難所 ===== */
  let listOpen = null;
  function renderList() {
    const box = $('list');
    const n = draft.list.length;
    $('list-n').textContent = n ? `（${n}か所）` : '（決めなければ、県内すべて）';
    $('list-clear').hidden = !n && !draft.ask.length;
    renderSave();
    box.replaceChildren();
    if (!n) return;
    const d = el('details');
    d.open = listOpen === null ? n <= 20 : listOpen;
    d.ontoggle = () => { listOpen = d.open; };
    d.append(el('summary', '入っている避難所を見る・外す'));
    draft.list.forEach(x => {
      const r = el('div', '', 'row');
      const t = el('span', x[0]);
      t.append(el('small', x[1] + (rows.some(y => okArea.same(x, [y.name, y.muni])) ? '' : '　名簿にない避難所')));
      const b = button('外す', () => { draft.list = draft.list.filter(y => y !== x); changed(); }, 'sub');
      b.setAttribute('aria-label', `${x[0]}を外す`);
      r.append(t, b);
      d.append(r);
    });
    box.append(d);
  }
  $('list-clear').onclick = () => { if (confirm('決めた避難所を、全部外しますか？\n登録を押すまでは、各班には伝わりません。')) { draft.list = []; draft.ask = []; $('bulk-msg').textContent = ''; changed(); } };

  /* ===== 班の名前 ===== */
  const teamsOf = v => [...new Set(v.split(/[\n、,]/).map(x => okArea.text(x, 30)).filter(Boolean))];
  $('teams').oninput = () => { draft.teams = $('teams').value; changed(); };
  function renderNames() {
    if ($('teams').value !== draft.teams) $('teams').value = draft.teams;
    if ($('ev-name').value !== draft.name) $('ev-name').value = draft.name;
    $('ev-trial').checked = draft.trial;
    $('ev-pref').querySelectorAll('input').forEach(i => { i.checked = draft.prefs.includes(i.value); });
    $('team-n').textContent = teamsOf(draft.teams).length ? `（${teamsOf(draft.teams).length}つ）` : '（決めなければ、1〜10班）';
    $('ev-show').textContent = evName() || '（名前を書くと、ここに出ます）';
  }

  /* ===== 登録する ===== */
  function renderSave() {
    const n = draft.list.length;
    const any = saved.list.length || saved.name || saved.teams.length;
    if (usable) $('now').textContent = any ? `✓ 登録されています　${saved.name || '災害の名前なし'}・${saved.teams.length ? `${saved.teams.length}つの班` : '1〜10班'}・${saved.list.length ? `避難所${saved.list.length}か所` : '県内すべての避難所'}` : '';
    $('sum').replaceChildren(...[['災害', evName()], ['班', teamsOf(draft.teams).join('、') || '1〜10班'], ['避難所', `${draft.prefs.join('・')}　${n ? `${n}か所` : 'すべて'}`], ['集計表', okCloud.isHome() ? '試験用の表' : 'この災害の表']].map(([t, v]) => { const d = el('div'); d.append(el('dt', t), el('dd', v)); return d; }));
    const home = okCloud.isHome();
    $('save-tip').textContent = home ? (same() ? '' : '試験中なので、上の内容は、ほかの方の画面には入りません。') : '押すと、上の内容が本部の表に登録されます。つないである端末には、次に電波のある所で開いたとき（開いたままなら5分ほど）に入ります。';
    $('save-all').disabled = false;
    $('save-all').hidden = !home || !ready() || !usable || same() || !can(5);
    $('save').replaceChildren(...(memo.made ? [fine() ? 'URLとQRコードを見る' : '変えた内容を登録する'] : [el('span', '✨ これで'), el('span', 'URLとQRコードを作成')]));
    $('save').disabled = !can(5);
    if (memo.made && !fine()) $('save-msg').textContent = 'URLとQRコードは、前と同じものがそのまま使えます。';
    else if (!/^[✓⚠]/.test($('save-msg').textContent)) $('save-msg').textContent = '';
  }
  const make = async all => {
    const again = !!memo.made;
    const dry = okCloud.isHome() && !all && !same(); // 試験用の表はみんなで使うので、押しただけでは登録しない
    let error = '';
    if (!same() && !dry) {
      $('save').disabled = $('save-all').disabled = true;
      $('save-msg').textContent = '登録しています…';
      try {
        const r = await okCloud.saveSetup({ list: draft.list, name: evName(), pref: draft.prefs.join('、'), teams: teamsOf(draft.teams) });
        saved = { list: r.area, name: r.name, teams: r.teams, pref: r.pref };
        draft.touched = false;
      } catch (e) { error = e.message; }
      if (/担当者用/.test(error)) { okCloud.bossOut(); gate(); return; } // 担当者用の番号が変わったので、入れ直してもらう
    }
    $('save-all').disabled = false;
    if (!error) mark({ made: 1, four: 1, dry: dry ? 1 : 0 });
    changed(true);
    $('save-msg').textContent = error ? `⚠️ 登録できませんでした（${error}）。もう一度押してください。` : dry ? '' : '✓ 登録しました。';
    if (error) return;
    $('qr-msg').textContent = dry ? '✓ URLとQRコードができました。試験用の表のものなので、いつも同じです。本番では、災害ごとに新しくできます。' : again ? '✓ つないだ端末に、自動で入ります。配り直しは要りません。' : '✓ URLとQRコードができました。';
    go(6);
  };
  $('save').onclick = () => make(false);
  $('save-all').onclick = () => make(true);

  /* ===== 各班に配る：アプリのQRコード。開くと、この表につなぐパスワードの欄が出る ===== */
  let link = '';
  let code = null;
  function renderQr() {
    link = `${new URL('../', location.href).href.replace(/[?#].*$/, '')}#u=${okCloud.hq()}`;
    code = qrcode(0, 'M');
    code.addData(link, 'Byte');
    code.make();
    $('qr-pic').innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
    $('qr-pic').firstElementChild.setAttribute('role', 'img');
    $('qr-pic').firstElementChild.setAttribute('aria-label', 'アプリのQRコード');
    $('qr-url').textContent = link;
  }
  /* 配る紙（A4の1枚）を絵にかいて、PDFにする。iPhoneは、開き方によって印刷の画面が出ないので、共有の画面の「プリント」で印刷してもらう */
  function paper() {
    const W = 1654, H = 2339, L = 170; // A4（200dpi）と、左右の余白
    const c = el('canvas');
    c.width = W;
    c.height = H;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#000';
    /* 折り返して書き、次の行の位置を返す。行の初めに、句読点や閉じかっこを置かない */
    const write = (text, x, y, size, bold, center) => {
      g.font = `${bold ? 700 : 400} ${size}px "Hiragino Sans", "Noto Sans JP", "Noto Sans CJK JP", "Yu Gothic", sans-serif`;
      const lines = [''];
      for (const ch of text) {
        const last = lines.length - 1;
        if (lines[last] && g.measureText(lines[last] + ch).width > W - L - x && !'、。）」'.includes(ch)) lines.push(ch);
        else lines[last] += ch;
      }
      lines.forEach((t, i) => g.fillText(t, center ? (W - g.measureText(t).width) / 2 : x, y + size * 1.5 * i));
      return y + size * 1.5 * lines.length;
    };
    let y = write($('qr-title').textContent, L, 210, 66, true, true) - 20;
    const n = code.getModuleCount();
    const u = Math.floor(1020 / n);
    const x0 = Math.round((W - n * u) / 2);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (code.isDark(r, k)) g.fillRect(x0 + k * u, y + r * u, u, u);
    y += n * u + 110;
    document.querySelectorAll('#qr .onlyprint li').forEach((li, i) => {
      write(`${i + 1}.`, L, y, 38, true);
      y = write(li.textContent, L + 60, y, 38) + 12;
    });
    y = write('接続パスワード：', L, y + 60, 46, true);
    g.fillRect(L, y - 30, 900, 3);

    const jpg = atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]);
    const draw = 'q 595.28 0 0 841.89 0 0 cm /I Do Q';
    const parts = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
      '<</Type/Page/Parent 2 0 R/MediaBox[0 0 595.28 841.89]/Resources<</XObject<</I 4 0 R>>>>/Contents 5 0 R>>',
      `<</Type/XObject/Subtype/Image/Width ${W}/Height ${H}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ${jpg.length}>>\nstream\n${jpg}\nendstream`,
      `<</Length ${draw.length}>>\nstream\n${draw}\nendstream`];
    let pdf = '%PDF-1.4\n';
    const at = parts.map((t, i) => { const p = pdf.length; pdf += `${i + 1} 0 obj\n${t}\nendobj\n`; return p; });
    const xref = pdf.length;
    pdf += `xref\n0 6\n0000000000 65535 f \n${at.map(p => `${String(p).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<</Size 6/Root 1 0 R>>\nstartxref\n${xref}\n%%EOF`;
    return new File([Uint8Array.from(pdf, ch => ch.charCodeAt(0))], 'JDAT富山_配る紙_QRコード.pdf', { type: 'application/pdf' });
  }
  const savePaper = file => {
    const a = el('a');
    a.href = URL.createObjectURL(file);
    a.download = file.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  };
  $('qr-print').onclick = () => {
    if (!iPhone) { print(); $('qr-msg').textContent = '印刷の画面が出ないときは、下の「印刷用のPDFを保存」を押してください。'; return; }
    const file = paper(); // 押した流れのまま共有の画面を開く（間があくと、iPhoneが開かせてくれない）
    if (!navigator.canShare || !navigator.canShare({ files: [file] })) { savePaper(file); $('qr-msg').textContent = '印刷用のPDFを作りました。開いて、共有の印（□に↑）から「プリント」を選んでください。'; return; }
    $('qr-msg').textContent = '共有の画面で「プリント」を選んでください（下の方にあります）。プリンターがないときは、「“ファイル”に保存」を選ぶか、メールなどで印刷できる方に送ってください。';
    navigator.share({ files: [file] }).catch(e => { if (e.name !== 'AbortError') { savePaper(file); $('qr-msg').textContent = '共有の画面を開けなかったので、印刷用のPDFを保存しました。'; } });
  };
  $('qr-pdf').hidden = iPhone; // iPhoneは「印刷する」が同じ働きをする
  $('qr-pdf').onclick = () => { savePaper(paper()); $('qr-msg').textContent = '✓ 印刷用のPDFを保存しました。'; };
  $('qr-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link); $('qr-msg').textContent = '✓ コピーしました。LINEやメールに貼って送れます。'; } catch (e) { $('qr-msg').textContent = 'コピーできませんでした。'; }
  };
  $('qr-share').hidden = !navigator.share;
  $('qr-share').onclick = () => navigator.share({ title: 'JDATアプリ', text: 'JDATアプリです。SafariかChromeで開き、接続パスワードを入れてください。', url: link }).catch(() => {});
  $('qr-save').onclick = () => {
    const n = code.getModuleCount();
    const u = Math.max(6, Math.floor(1000 / n));
    const c = document.createElement('canvas');
    c.width = c.height = (n + 8) * u;
    const g = c.getContext('2d');
    g.fillStyle = '#fff';
    g.fillRect(0, 0, c.width, c.height);
    g.fillStyle = '#000';
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (code.isDark(y, x)) g.fillRect((x + 4) * u, (y + 4) * u, u, u);
    c.toBlob(async b => {
      const file = new File([b], 'JDAT富山_アプリのQRコード.png', { type: 'image/png' });
      if (iPhone && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
      const a = el('a');
      a.href = URL.createObjectURL(b);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      $('qr-msg').textContent = '✓ 画像を保存しました。';
    });
  };

  function changed(quiet) {
    if (quiet !== true) { draft.touched = true; $('save-msg').textContent = ''; $('ev-msg').textContent = ''; }
    keep();
    qrTitle();
    renderNames();
    renderAsk();
    renderPick();
    renderList();
    renderPass();
    paint();
  }

  open = 1;
  changed(true);
  gate();
})();
