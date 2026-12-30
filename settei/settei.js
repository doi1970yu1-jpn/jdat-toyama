/* 本部の準備：使う避難所を決めて本部の表（クラウド）に登録し、アプリのQRコードを各班に配る。
   各班の端末には、パスワードでつないだときに、登録した避難所が自動で入る（cloud.js）。登録できるのは、報告の担当者だけ */
(function () {
  const DRAFT = 'toyama_plus_area_draft_v2';
  const D = window.JDAT_SHELTERS || { munis: [], rows: [] };
  const MUNIS = [...D.munis, '舟橋村']; // 舟橋村は、国土地理院の一覧にまだない
  okArea.editing = true; // 前の設定で手で加えた名前を「一覧にある」と数えない
  const $ = id => document.getElementById(id);
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };
  const norm = v => String(v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const ua = navigator.userAgent;
  const iPhone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  /* 作りかけ。登録するまで、この端末に残る。ask は、名簿と合わず、どうするか決めていない名前。saved は、今登録されている避難所 */
  let draft = { list: [], ask: [], touched: false };
  let saved = [];
  try { const d = JSON.parse(localStorage.getItem(DRAFT)); if (d && Array.isArray(d.list) && Array.isArray(d.ask)) draft = d; } catch (e) { /* 初めから作る */ }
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
    $('gate').hidden = ready;
    $('edit').hidden = !ready;
    if (!ready) { $('gate-in').replaceChildren(okCloud.on() ? okCloud.bossJoin(gate) : okCloud.join(gate)); return; }
    load();
  }
  const key = list => list.map(x => `${norm(x[1])}|${norm(x[0])}`).sort().join('\n');

  /* 今登録されている避難所を読む。作りかけがなければ、それを直すところから始める */
  let usable = false;
  async function load() {
    usable = false;
    changed(true);
    $('now').textContent = '確かめています…';
    try {
      const r = await okCloud.call({ do: 'check' });
      if (!Array.isArray(r.area)) { $('now').textContent = '⚠️ まだ登録できません。本部の表（Google）のプログラムを、新しいものに替えてください。'; return; }
      usable = true;
      saved = r.area;
      if (!draft.touched) draft = { list: [...saved], ask: [], touched: false };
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

  /* ===== 登録する ===== */
  function renderSave() {
    if (!usable) { $('save').disabled = true; return; }
    const n = draft.list.length;
    const differs = key(draft.list) !== key(saved);
    $('now').textContent = saved.length ? `✓ 今、${saved.length}か所が登録されています` : '今は、何も登録されていません。各班には、県内すべての避難所が出ます。';
    $('save').disabled = !differs || !!draft.ask.length;
    $('save').textContent = n || !saved.length ? `この${n}か所を登録する` : '登録をなくして、県内すべてに戻す';
    if (draft.ask.length) $('save-msg').textContent = `上の「確かめる名前」が、あと${draft.ask.length}か所あります。決めると登録できます。`;
    else if (differs) $('save-msg').textContent = '⚠️ まだ登録していません。下のボタンを押してください。';
    else if (!$('save-msg').textContent.startsWith('✓')) $('save-msg').textContent = '';
  }
  $('save').onclick = async () => {
    const list = draft.list;
    $('save').disabled = true;
    $('save-msg').textContent = '登録しています…';
    let error = '';
    try {
      const r = await okCloud.saveArea(list);
      saved = r.area;
      draft.touched = false;
    } catch (e) { error = e.message; }
    if (/担当者用/.test(error)) { okCloud.bossOut(); gate(); return; } // 担当者用の番号が変わったので、入れ直してもらう
    changed(true);
    $('save-msg').textContent = error ? `⚠️ 登録できませんでした（${error}）。もう一度押してください。` : saved.length ? `✓ ${saved.length}か所を登録しました。つないだ端末に、自動で入ります。` : '✓ 登録をなくしました。県内すべての避難所が出ます。';
  };

  /* ===== 各班に配る：アプリのQRコード。中身は、いつも同じリンク（開くと、パスワードの欄が出る） ===== */
  const link = `${new URL('../', location.href).href.replace(/[?#].*$/, '')}#join`;
  const code = qrcode(0, 'M');
  code.addData(link, 'Byte');
  code.make();
  $('qr-pic').innerHTML = code.createSvgTag({ cellSize: 4, margin: 16, scalable: true });
  $('qr-pic').firstElementChild.setAttribute('role', 'img');
  $('qr-pic').firstElementChild.setAttribute('aria-label', 'アプリのQRコード');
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
    renderAsk();
    renderPick();
    renderList();
  }

  gate();
})();
