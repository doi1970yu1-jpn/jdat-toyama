/* 本部の準備：使う避難所を決めて本部の表（クラウド）に登録し、アプリのQRコードを各班に配る。
   各班の端末には、パスワードでつないだときに、登録した避難所が自動で入る（cloud.js）。登録できるのは、報告の担当者だけ */
(function () {
  const DRAFT = 'toyama_plus_area_draft_v3';
  const D = window.JDAT_SHELTERS || { munis: [], rows: [] };
  const MUNIS = [...D.munis, ...(D.extra || [])];
  okArea.editing = true; // 前の設定で手で加えた名前を「一覧にある」と数えない
  const $ = id => document.getElementById(id);
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };
  const norm = v => String(v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const ua = navigator.userAgent;
  const iPhone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  /* 作りかけ。登録するまで、この端末に残る。ask は、名簿と合わず、どうするか決めていない名前。saved は、今登録されている避難所 */
  const EMPTY = { list: [], ask: [], teams: '', touched: false };
  let draft = { ...EMPTY };
  let saved = { list: [], name: '', teams: [] };
  try { const d = JSON.parse(localStorage.getItem(DRAFT)); if (d && Array.isArray(d.list) && Array.isArray(d.ask)) draft = { ...EMPTY, ...d }; } catch (e) { /* 初めから作る */ }
  const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch (e) { /* 残せなくても、開いている間は使える */ } };
  const rows = D.rows.map(r => ({ name: r[1], muni: D.munis[r[0]], at: r[2], key: norm(r[1]), search: norm(D.munis[r[0]] + r[1] + r[2]) }));
  const inList = x => draft.list.some(y => okArea.same(x, y));
  const add = (...xs) => { draft.list = okArea.unique([...draft.list, ...xs]); };
  const muniSelect = (label, blank) => {
    const s = el('select');
    s.setAttribute('aria-label', label);
    s.append(new Option(blank, ''), ...MUNIS.map(m => new Option(m, m)));
    return s;
  };

  /* ===== 入口：本部とつなぎ、報告の担当者のパスワードを入れた端末だけで使う ===== */
  function gate() {
    const ready = okCloud.on() && okCloud.boss();
    renderHq();
    $('gate').hidden = ready;
    $('edit').hidden = !ready;
    if (!ready) { $('gate-in').replaceChildren(okCloud.on() ? okCloud.bossJoin(gate) : okCloud.join(gate)); return; }
    if ($('hq-msg').textContent.startsWith('✓')) $('hq-msg').textContent = '';
    load();
  }
  /* ===== 災害を選ぶ・足す・外す ===== */
  $('ev-code').value = okCloud.TRIAL;
  const evCode = () => $('ev-code').value.normalize('NFKC').trim();
  const say = t => { $('hq-msg').textContent = t; };
  function renderHq() {
    const list = okCloud.events();
    const now = okCloud.hq();
    const known = list.some(x => x[1] === now);
    $('hq-now').textContent = known ? `✓ 「${okCloud.nameOf(now)}」を準備しています` : okCloud.isHome() ? (list.length ? '今は、どの災害も選んでいません（試験用の表です）' : '今は、災害が登録されていません（試験用の表です）') : '⚠️ 一覧にないつなぎ先を使っています。QRコードを読んだ方だけがつながります。';
    $('ev-list').replaceChildren(...list.map(([name, id, p]) => {
      const r = el('div', '', 'row');
      const out = button('一覧から外す', async () => {
        if (!evCode()) { say('⚠️ 一覧を直すためのパスワードを入れてください。'); $('ev-code').focus(); return; }
        if (!confirm(`「${name}」を、一覧から外しますか？\n全員のトップページから消えます。表と記録は消えません。`)) return;
        out.disabled = true;
        try { await okCloud.saveEvent('remove', name, id, evCode()); say(`✓ 「${name}」を一覧から外しました。`); } catch (e) { say(`⚠️ 外せませんでした（${e.message}）。`); }
        renderHq();
      }, 'sub');
      r.append(el('span', `${id === now ? '✓ ' : ''}${name}${p && !name.includes(p.split('、')[0]) ? `（${p}）` : ''}`), ...(id === now ? [] : [button('準備する', () => move(id))]), out);
      return r;
    }));
    renderQr();
  }
  $('ev-pref').append(...Object.keys(window.JDAT_PREFS).map(p => { const l = el('label'); const i = el('input'); i.type = 'checkbox'; i.value = p; l.append(i, p); return l; }));
  $('ev-trial').checked = !!okCloud.TRIAL;
  /* 一覧に出す名前。「令和9年○○災害　富山県（試験）」の形に、県と（試験）を自動で付ける */
  const evPref = () => [...document.querySelectorAll('#ev-pref input:checked')].map(i => i.value);
  const evFull = () => {
    const name = okArea.text($('ev-name').value, 40).replace(/[（(]試験[）)]$/, '').trim();
    const add = evPref().filter(p => !name.includes(p));
    return name && `${name}${add.length ? `　${add.join('・')}` : ''}${$('ev-trial').checked ? '（試験）' : ''}`;
  };
  const evShow = () => { $('ev-show').textContent = evFull() || '（名前を書くと、ここに出ます）'; };
  $('hq-edit').oninput = evShow;
  evShow();
  $('pref-now').textContent = `（${okArea.prefs.join('・')}）`;
  const stale = () => okArea.wanted().join() !== okArea.prefs.join(); // 選んだ災害の県と、今読み込んでいる名簿が違うか
  function move(v) {
    const e = okCloud.moveTo(v);
    if (e) { say(`⚠️ ${e}。`); return; }
    draft = { ...EMPTY };
    keep();
    $('hq-url').value = '';
    $('ev-name').value = '';
    $('hq-edit').open = false;
    $('hq-only').hidden = true;
    say(okCloud.on() ? '' : '✓ 下で、この災害のパスワードを入れてください。');
    if (stale()) { location.reload(); return; } // その県の名簿で開き直す
    gate();
  }
  const target = () => $('hq-url').value.trim() || okCloud.HOME;
  $('hq-go').onclick = async () => {
    const name = evFull();
    if (!name) { say('⚠️ 災害の名前を書いてください。'); $('ev-name').focus(); return; }
    if (!evCode()) { say('⚠️ 一覧を直すためのパスワードを入れてください。'); $('ev-code').focus(); return; }
    const pref = evPref().join('、');
    if (!pref) { say('⚠️ 避難所の県を選んでください。'); return; }
    $('hq-go').disabled = true;
    say('確かめています…');
    let e = await okCloud.probe(target());
    let listed = true;
    if (!e) try { await okCloud.saveEvent('add', name, target(), evCode(), pref); } catch (x) { e = `一覧に足せませんでした（${x.message}）`; listed = false; }
    $('hq-go').disabled = false;
    $('hq-only').hidden = listed || target() === okCloud.HOME;
    if (e) say(`⚠️ ${e}。`); else move(target());
  };
  $('hq-only').onclick = () => move(target()); // 一覧の表が止まっているときの予備

  const key = list => list.map(x => `${norm(x[1])}|${norm(x[0])}`).sort().join('\n');

  /* 今登録されている避難所を読む。作りかけがなければ、それを直すところから始める */
  let usable = false;
  async function load() {
    usable = false;
    changed(true);
    $('now').textContent = '確かめています…';
    try {
      const r = await okCloud.call({ do: 'check' });
      if (!Array.isArray(r.area) || !Array.isArray(r.teams)) { $('now').textContent = '⚠️ まだ登録できません。本部の表（Google）のプログラムを、新しいものに替えてください。'; return; }
      usable = true;
      saved = { list: r.area, name: r.name, teams: r.teams };
      if (!draft.touched) draft = { list: [...r.area], ask: [], teams: r.teams.join('\n'), touched: false };
    } catch (e) { $('now').textContent = `⚠️ ${e.message}。電波のある所で、開き直してください。`; }
    changed(true);
  }

  /* ===== 名前を貼って、名簿と照らし合わせる ===== */
  const bulkMuni = muniSelect('貼った避難所の市町村', '市町村も一緒に書いてある・分からない');
  $('bulk-muni').append(bulkMuni);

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
    $('list-n').textContent = n ? `${n}か所` : 'まだ入っていません';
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

  /* ===== 災害と班の名前 ===== */
  const teamsOf = v => [...new Set(v.split(/[\n、,]/).map(x => okArea.text(x, 30)).filter(Boolean))];
  const evName = () => okCloud.title(); // 災害の名前は、一覧のものを使う
  $('teams').oninput = () => { draft.teams = $('teams').value; changed(); };
  function renderNames() {
    if ($('teams').value !== draft.teams) $('teams').value = draft.teams;
  }

  /* ===== 登録する ===== */
  function renderSave() {
    if (!usable) { $('save').disabled = true; return; }
    const n = draft.list.length;
    const now = JSON.stringify([evName(), teamsOf(draft.teams), key(draft.list)]);
    const differs = now !== JSON.stringify([saved.name, saved.teams, key(saved.list)]);
    const any = saved.list.length || saved.name || saved.teams.length;
    $('now').textContent = any ? `✓ 登録されています　${saved.name || '災害の名前なし'}・${saved.teams.length ? `${saved.teams.length}つの班` : '1〜10班'}・${saved.list.length ? `避難所${saved.list.length}か所` : '県内すべての避難所'}` : '今は、何も登録されていません。各班には、県内すべての避難所と、1〜10班が出ます。';
    $('sum').textContent = `災害：${evName() || 'なし（試験用）'}　／　班：${teamsOf(draft.teams).join('、') || '1〜10班'}　／　避難所：${n ? `${n}か所` : '県内すべて'}`;
    $('save').disabled = !differs || !!draft.ask.length;
    if (draft.ask.length) $('save-msg').textContent = `上の「確かめる名前」が、あと${draft.ask.length}か所あります。決めると登録できます。`;
    else if (differs) $('save-msg').textContent = '⚠️ まだ登録していません。下のボタンを押してください。';
    else if (!$('save-msg').textContent.startsWith('✓')) $('save-msg').textContent = '';
  }
  $('save').onclick = async () => {
    $('save').disabled = true;
    $('save-msg').textContent = '登録しています…';
    let error = '';
    try {
      const r = await okCloud.saveSetup({ list: draft.list, name: evName(), pref: okArea.prefs.join('、'), teams: teamsOf(draft.teams) });
      saved = { list: r.area, name: r.name, teams: r.teams };
      draft.touched = false;
    } catch (e) { error = e.message; }
    if (/担当者用/.test(error)) { okCloud.bossOut(); gate(); return; } // 担当者用の番号が変わったので、入れ直してもらう
    changed(true);
    $('save-msg').textContent = error ? `⚠️ 登録できませんでした（${error}）。もう一度押してください。` : '✓ 登録しました。つないだ端末に、自動で入ります。';
  };

  /* ===== 各班に配る：アプリのQRコード。開くと、この災害が選ばれた状態で、パスワードの欄が出る ===== */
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
  }
  $('qr-print').onclick = () => print();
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

  function changed(same) {
    if (same !== true) { draft.touched = true; $('save-msg').textContent = ''; }
    keep();
    $('qr-title').textContent = `JDATアプリ${evName() ? `　${evName()}` : ''}`;
    renderNames();
    renderAsk();
    renderPick();
    renderList();
  }

  gate();
  okCloud.lookEvents(true).then(() => { if (stale()) { location.reload(); return; } renderHq(); if (usable) changed(true); });
})();
