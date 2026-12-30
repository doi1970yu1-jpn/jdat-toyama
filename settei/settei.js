/* 最初の設定：使う避難所を決め、QRコードで配る。配られた方は、QRコードを読んで「この設定を使う」を押す。
   決めた内容はこの端末の中とQRコードの中だけに入り、どこにも送らない */
(function () {
  const DRAFT = 'toyama_plus_area_draft_v1';
  const D = window.JDAT_SHELTERS || { munis: [], rows: [] };
  const MUNIS = [...D.munis, '舟橋村']; // 舟橋村は、国土地理院の一覧にまだない
  okArea.editing = true; // 前の設定で手で加えた名前を「一覧にある」と数えない
  const $ = id => document.getElementById(id);
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };
  const norm = v => String(v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const ua = navigator.userAgent;
  const iPhone = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  const asApp = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const inLine = /\bLine\//.test(ua);

  /* 作りかけの設定。閉じても残る。ask は、名簿と合わず、どうするか決めていない名前 */
  let draft = { name: '', list: [], ask: [] };
  try { const d = JSON.parse(localStorage.getItem(DRAFT)); if (d && Array.isArray(d.list) && Array.isArray(d.ask)) draft = d; } catch (e) { /* 初めから作る */ }
  const keep = () => { try { localStorage.setItem(DRAFT, JSON.stringify(draft)); } catch (e) { /* 残せなくても、開いている間は使える */ } };
  const rows = D.rows.map(r => ({ name: r[1], muni: D.munis[r[0]], at: r[2], key: norm(r[1]), search: norm(D.munis[r[0]] + r[1] + r[2]) }));
  const inList = x => draft.list.some(y => okArea.same(x, y));
  const add = (...xs) => { draft.list = okArea.unique([...draft.list, ...xs]); };
  const title = a => a.name || '名前なし';
  const muniSelect = (label, blank) => {
    const s = el('select');
    s.setAttribute('aria-label', label);
    s.append(new Option(blank, ''), ...MUNIS.map(m => new Option(m, m)));
    return s;
  };
  const places = list => {
    const ul = el('ul', '', 'pl');
    list.forEach(([n, m]) => { const li = el('li', n); li.append(el('small', `　${m}`)); ul.append(li); });
    return ul;
  };

  /* ===== 今の設定 ===== */
  function renderNow() {
    const a = okArea.get();
    const box = $('now');
    box.replaceChildren(el('h2', 'この端末の、今の設定'));
    if (!a) { box.append(el('p', 'まだ設定していません。避難所を選ぶ画面には、県内すべての避難所が出ます。')); return; }
    box.append(el('p', `✓ ${title(a)}（${a.list.length}か所）`, 'ok'), el('p', '避難所を選ぶ画面には、この避難所だけが出ます。'));
    const d = el('details');
    d.append(el('summary', '入っている避難所を見る'), places(a.list));
    box.append(d, button('設定をやめて、県内すべてに戻す', () => { if (confirm('この端末の設定をやめて、県内すべての避難所を出しますか？\n書いた記録は消えません。')) { okArea.clear(); renderNow(); } }, 'sub'));
  }

  /* ===== 受け取る ===== */
  function receive(s) {
    let a;
    const box = $('got');
    box.hidden = false;
    try { a = okArea.decode(s); } catch (e) { box.replaceChildren(el('h2', '⚠️ 設定を読めませんでした'), el('p', e.message)); box.scrollIntoView({ block: 'start' }); return; }
    document.body.classList.add('getting');
    const old = okArea.get();
    const d = el('details');
    d.open = a.list.length <= 12;
    d.append(el('summary', '入っている避難所を見る'), places(a.list));
    box.replaceChildren(el('h2', '📩 設定が届きました'), el('p', `${title(a)}（${a.list.length}か所）`, 'big'), d);
    if (a.missing) box.append(el('p', '⚠️ この端末の避難所の一覧が古いため、見つからない避難所があります。電波のある所で、このページを開き直してください。', 'warn'));
    if (old) box.append(el('p', `今の設定「${title(old)}」（${old.list.length}か所）は、入れ替わります。書いた記録は消えません。`));
    if (inLine) box.append(el('p', '⚠️ LINEの中で開いています。いつも使っているSafariやChromeで開き直してから、押してください。ここで押しても、いつもの画面には入りません。', 'warn'));
    box.append(button('この設定を使う', () => {
      if (!okArea.set(a)) { box.append(el('p', 'この端末に保存できませんでした。', 'warn')); return; }
      box.replaceChildren(el('h2', '✓ 設定しました'), el('p', `${title(a)}（${a.list.length}か所）`, 'big'), el('p', '避難所を選ぶ画面に、この避難所だけが出ます。'));
      if (iPhone && !asApp) box.append(el('p', '⚠️ iPhoneで、ホーム画面のアイコンから使う方へ：アイコンで開いた方には、まだ入っていません。アイコンから開き、「最初の設定」の「設定のQRコードを読む」で、もう一度QRコードを読んでください。', 'warn'));
      const go = el('a', 'アセスメント入力を開く', 'go');
      go.href = '../nyuryoku/';
      box.append(go, el('p', '本部とまだつないでいない方は、トップページの「📡 本部とつなぐ」でパスワードを入れてください。パスワードは、この設定には入っていません。'), button('設定のページを見る', done, 'sub'));
      box.scrollIntoView({ block: 'start' });
    }, 'main'), button('やめる', done, 'sub'));
    box.scrollIntoView({ block: 'start' });
  }
  function done() {
    $('got').hidden = true;
    document.body.classList.remove('getting');
    renderNow();
    scrollTo(0, 0);
  }
  const partOf = v => (String(v).match(/#s=([\w.-]+)/) || [])[1];
  function fromHash() {
    const s = partOf(location.hash);
    if (!s) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* 残っても動作に影響しない */ }
    receive(s);
  }

  /* 写真からQRコードを読む。大きさを変えて何度か試す */
  async function readPhoto(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      for (const size of [1000, 1600, 600, 2400]) {
        const k = Math.min(1, size / Math.max(img.naturalWidth, img.naturalHeight));
        const c = document.createElement('canvas');
        c.width = Math.round(img.naturalWidth * k);
        c.height = Math.round(img.naturalHeight * k);
        const g = c.getContext('2d', { willReadFrequently: true });
        g.fillStyle = '#fff';
        g.fillRect(0, 0, c.width, c.height);
        g.drawImage(img, 0, 0, c.width, c.height);
        const hit = jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height);
        if (hit && hit.data) return hit.data;
        if (k === 1) break;
      }
    } finally { URL.revokeObjectURL(url); }
    return '';
  }
  $('photo').onchange = async e => {
    const file = e.target.files[0];
    const msg = $('photo-msg');
    e.target.value = '';
    if (!file) return;
    msg.textContent = '読んでいます…';
    let s = '';
    try { s = await readPhoto(file); } catch (x) { /* 下で知らせる */ }
    const part = partOf(s);
    msg.textContent = part ? '' : s ? 'このツールの設定のQRコードではありません。' : 'QRコードを読めませんでした。明るい所で、QRコードが画面いっぱいに入るように、まっすぐ撮ってください。';
    if (part) receive(part);
  };
  $('paste-go').onclick = () => {
    const part = partOf($('paste').value);
    $('photo-msg').textContent = part ? '' : '設定のリンクではありません。リンクの最後まで、全部貼ってください。';
    if (part) { $('paste').value = ''; receive(part); }
  };

  /* ===== 作る：1. 名前を貼って、名簿と照らし合わせる ===== */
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

  /* ===== 作る：1. 一覧から選ぶ ===== */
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

  /* ===== 作る：2. 決めた避難所 ===== */
  let listOpen = null;
  function renderList() {
    const box = $('list');
    const n = draft.list.length;
    $('list-n').textContent = n ? `${n}か所` : 'まだ入っていません';
    $('list-clear').hidden = !n && !draft.ask.length;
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
  $('list-clear').onclick = () => { if (confirm('作りかけの設定を、最初からやり直しますか？')) { draft = { name: '', list: [], ask: [] }; $('name').value = ''; $('bulk-msg').textContent = ''; changed(); } };
  $('name').value = draft.name;
  $('name').oninput = () => { draft.name = okArea.text($('name').value, 30); keep(); renderQr(); };

  /* ===== 作る：3. QRコード ===== */
  let link = '';
  let code = null;
  function renderQr() {
    const ready = draft.list.length && !draft.ask.length;
    $('qr-wait').hidden = !!ready;
    $('qr-wait').textContent = draft.ask.length ? `上の「確かめる名前」が、あと${draft.ask.length}か所あります。決めると、ここにQRコードが出ます。` : '避難所を入れると、ここにQRコードが出ます。';
    $('qr').hidden = !ready;
    if (!ready) { link = ''; return; }
    link = `${location.origin}${location.pathname.replace(/index\.html$/, '')}#s=${okArea.encode(draft)}`;
    code = null;
    if (link.length <= 1500) { code = qrcode(0, 'L'); code.addData(link, 'Byte'); code.make(); }
    $('qr-pic').innerHTML = code ? code.createSvgTag({ cellSize: 4, margin: 16, scalable: true }) : '';
    if (code) { const s = $('qr-pic').firstElementChild; s.setAttribute('role', 'img'); s.setAttribute('aria-label', '設定のQRコード'); }
    $('qr-title').textContent = `${title(draft)}（${draft.list.length}か所）`;
    $('qr-save').hidden = !code;
    $('qr-print').hidden = !code;
    $('qr-note').textContent = !code ? '避難所が多すぎて、QRコードに入りません。避難所を減らすか、下の「リンクをコピー」で送ってください。' : link.length > 700 ? 'QRコードが細かくなっています。大きく印刷するか、読めないときは「リンクをコピー」で送ってください。' : '';
    $('qr-note').hidden = !$('qr-note').textContent;
    $('qr-print-list').replaceChildren(places(draft.list));
    $('qr-msg').textContent = '';
  }
  $('qr-use').onclick = () => { $('qr-msg').textContent = okArea.set({ name: draft.name, list: draft.list }) ? '✓ この端末にも入れました。' : '保存できませんでした。'; renderNow(); };
  $('qr-print').onclick = () => print();
  $('qr-copy').onclick = async () => {
    try { await navigator.clipboard.writeText(link); $('qr-msg').textContent = '✓ コピーしました。LINEやメールに貼って送れます。'; } catch (e) { $('qr-msg').textContent = 'コピーできませんでした。'; }
  };
  $('qr-share').hidden = !navigator.share;
  $('qr-share').onclick = () => navigator.share({ title: 'JDAT 最初の設定', text: `JDATの最初の設定です。${title(draft)}（${draft.list.length}か所）`, url: link }).catch(() => {});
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
      const file = new File([b], 'JDAT富山_最初の設定QR.png', { type: 'image/png' });
      if (iPhone && navigator.canShare && navigator.canShare({ files: [file] })) { navigator.share({ files: [file] }).catch(() => {}); return; }
      const a = el('a');
      a.href = URL.createObjectURL(b);
      a.download = file.name;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 10000);
      $('qr-msg').textContent = '✓ 画像を保存しました。';
    });
  };

  function changed() { keep(); renderAsk(); renderPick(); renderList(); renderQr(); }

  renderNow();
  changed();
  if (draft.list.length || draft.ask.length) $('make').open = true;
  addEventListener('hashchange', fromHash);
  fromHash();
})();
