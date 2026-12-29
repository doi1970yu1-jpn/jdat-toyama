/* 追加（試験中）：書き終えた記録を本部（Googleスプレッドシート）へ送り、総括表へ自動で取り込む。
   本部から届いた入口を開いた端末だけで働く。つないでいない端末からは何も送らず、画面も変わらない。
   氏名・連絡先は送らない。評価の付け方・数え方・用紙は、元のツールの機能をそのまま使う */
(function () {
  const CONN = 'toyama_plus_conn_v1';
  const OUT = 'toyama_plus_saishi_2_1_outbox_v1'; // まだ届いていない記録。「すべて消す」で一緒に消える名前にしている
  const SENT = 'toyama_plus_saishi_2_1_sent_v1';
  const HIDE = 'toyama_plus_saishi_2_2_2_3_hidden_v1';
  const MARK = 'toyama_plus_saishi_2_2_2_3_mark_v1';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const clock = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const conn = () => read(CONN, {});
  const on = () => !!conn().id; // 入口を開いた端末か
  const ready = () => !!(conn().id && conn().code);
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };

  /* 入口のリンク（#u=…）から、つなぎ先を覚える。つなぎ先は Google の決まった住所だけにする */
  const m = /^#u=(AKfyc[\w-]{20,120})$/.exec(location.hash);
  if (m) {
    if (conn().id !== m[1]) write(CONN, { id: m[1] });
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 残っても動作に影響しない */ }
  }

  async function call(body, code) {
    const c = conn();
    if (!c.id) throw new Error('つなぎ先がありません');
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 30000);
    let r;
    try {
      const res = await fetch(`https://script.google.com/macros/s/${c.id}/exec`, { method: 'POST', body: JSON.stringify({ ...body, code: code || c.code }), signal: stop.signal, credentials: 'omit' });
      r = await res.json();
    } catch (e) { throw new Error('つながりません'); } finally { clearTimeout(t); }
    if (!r || r.error) throw new Error((r && r.error) || '返事を読めません');
    return r;
  }

  /* ===== 入力の側：送る ===== */
  let busy = false;
  let trouble = '';
  const paint = () => document.querySelectorAll('.ok-cloud').forEach(n => n.replaceWith(box()));
  const after = () => { paint(); if (window.okHome && okHome.changed) okHome.changed(); };
  const waiting = () => Object.keys(read(OUT, {})).length;
  const sentOf = id => read(SENT, {})[id]; // [中身の目印, 届いた時刻]

  function put(list) { // list：[{ id, name, hash, cols }]
    const out = read(OUT, {});
    const noName = list.filter(r => !r.name).length;
    list.filter(r => r.name).forEach(r => {
      const s = sentOf(r.id);
      if (s && s[0] === r.hash) delete out[r.id]; else out[r.id] = { hash: r.hash, at: Date.now(), cols: r.cols };
    });
    trouble = noName ? '避難所の名前がない記録は送っていません。名前を書いてから、もう一度報告してください' : '';
    if (!write(OUT, out)) trouble = 'この端末に送る準備を残せませんでした。';
    return flush();
  }

  async function flush() {
    const out = read(OUT, {});
    const ids = Object.keys(out).slice(0, 10);
    if (busy || !ids.length || !ready()) { paint(); return; }
    busy = true;
    paint();
    let more = false;
    try {
      const r = await call({ do: 'send', list: ids.map(id => ({ id, at: out[id].at, cols: out[id].cols })) });
      const now = read(OUT, {});
      const sent = read(SENT, {});
      r.ids.forEach(id => {
        if (!out[id]) return;
        sent[id] = [out[id].hash, `${new Date().getMonth() + 1}/${new Date().getDate()} ${clock(Date.now())}`];
        if (now[id] && now[id].hash === out[id].hash) delete now[id]; // 送っている間に直した分は、次に送る
      });
      write(SENT, sent);
      write(OUT, now);
      if (!trouble.startsWith('避難所の名前')) trouble = '';
      more = r.ids.length > 0 && waiting() > 0;
    } catch (e) { trouble = e.message; }
    busy = false;
    after();
    if (more) flush();
  }

  function box() {
    const n = waiting();
    const b = el('div', '', 'ok-cloud');
    b.setAttribute('role', 'status');
    const last = Object.values(read(SENT, {})).map(v => v[1]).pop();
    if (!ready()) {
      b.classList.add('wait');
      b.append(el('b', '📡 本部にまだつながっていません'), el('div', '本部から届いた入口を開いて、合言葉を入れてください。記録は端末に残っています。'), button('つなぐ画面へ', () => { location.href = '../'; }, 'hm-plain'));
    } else if (busy) {
      b.classList.add('wait');
      b.append(el('b', `📡 本部に送っています…（${n}件）`));
    } else if (n) {
      b.classList.add('wait');
      b.append(el('b', `📡 まだ本部に届いていない記録が${n}件あります`), el('div', `${trouble ? trouble + '。' : ''}この画面を開いていれば、つながったときに自動で送ります。`), button('今すぐ送る', flush, 'hm-main'));
    } else if (trouble) {
      b.classList.add('wait');
      b.append(el('b', '⚠️ 送っていない記録があります'), el('div', trouble));
    } else if (last) b.append(el('b', '✓ 本部に届きました'), el('div', `最後に届いた時刻 ${last}　本部の総括表に、自動で入ります。`));
    else b.append(el('b', '📡 本部につながっています'), el('div', '「この避難所は終わり」を押すと、自動で本部に届きます。'));
    return b;
  }

  /* ===== 総括表の側：受け取る ===== */
  let lastLook = 0;
  let lookError = '';
  let held = null;
  let pulling = false;
  const FROM = '本部に届いた記録';
  const tableMark = () => { const { rows22, rows23 } = collectSummaryState(); return JSON.stringify([rows22, rows23]); };
  const setMark = () => write(MARK, tableMark());

  function merge(fresh) {
    const byId = new Map(fresh.map(r => [r.id, r]));
    const same = importedCsvRecords.filter(r => !String(r.id).startsWith('cloud_') || byId.has(r.id)).map(r => { const f = byId.get(r.id); byId.delete(r.id); return f || r; });
    return [...same, ...byId.values()];
  }

  function take(next) {
    held = null;
    importedCsvRecords = next;
    persistImportedCsvRecords();
    renderImportedCsvList();
    applyImportedCsvToTables(false);
    setMark();
    okHome.imported();
    okHome.changed();
  }

  async function pull() {
    if (pulling || !ready()) { paintHq(); return; }
    pulling = true;
    try {
      const r = await call({ do: 'list' });
      const hide = read(HIDE, []);
      const fresh = r.rows.filter(x => !hide.includes(x.id)).map(x => { const rec = mapCsvRowToRecord(r.head, x.row, FROM); return rec && { ...rec, id: `cloud_${x.id}` }; }).filter(Boolean);
      lastLook = Date.now();
      lookError = '';
      if (!okSum.isPractice()) {
        const next = merge(fresh);
        if (JSON.stringify(next) === JSON.stringify(importedCsvRecords)) held = null;
        else {
          const blank = !computeSummaryStats().totalRowCount;
          const home = document.getElementById('ok-home');
          // 手で直した表は、黙って上書きしない
          const typing = home.hidden && (document.body.classList.contains('ok-edit') || document.getElementById('workspace').contains(document.activeElement));
          if (blank || (!typing && read(MARK, '') === tableMark())) take(next); else held = next;
        }
      }
    } catch (e) { lookError = e.message; }
    pulling = false;
    paintHq();
  }

  function hqBox() {
    const b = el('div', '', 'ok-cloud ok-hq');
    if (!ready()) {
      b.classList.add('wait');
      b.append(el('b', '📡 まだつながっていません'), el('div', '入口を開いて、合言葉を入れてください。'), button('つなぐ画面へ', () => { location.href = '../'; }, 'hm-plain'));
      return b;
    }
    const n = importedCsvRecords.filter(r => String(r.id).startsWith('cloud_')).length;
    if (lookError) b.classList.add('wait');
    b.append(el('b', lookError ? `⚠️ 新しくできませんでした（${lookError}）` : lastLook ? '✓ 自動で集計しています' : '📡 確かめています…'),
      el('div', `${lastLook ? `最後に確かめた時刻 ${clock(lastLook)}　` : ''}届いた記録 ${n}件　20秒ごとに自動で新しくなります。`));
    if (held) {
      b.classList.add('wait');
      b.append(el('div', '新しい記録が届いています。今ある表に加えます。ただし、「表を直す」で手で書いた分は消えます。'), button('新しい記録を取り込む', () => { take(held); paintHq(); }, 'hm-main'));
    }
    return b;
  }

  /* 開いたらすぐ見える集計。数字は、元の集計の機能がそのまま出したもの */
  function hqSummary(open) {
    const st = computeSummaryStats();
    if (!st.rowCount) return el('p', '記録が届くと、ここに集計が出ます。', 'hm-sub');
    const w = el('div', '', 'ok-live');
    const nums = el('div', '', 'ok-nums');
    [['避難所', `${st.rowCount}か所`], ['避難者', `${st.evacueeSum}人`], ['配慮が必要な方', st.hrTotal ? `${st.hrTotal}人${st.hrUnknownCells ? '（ほかに不明あり）' : ''}` : st.hrUnknownCells ? '不明' : '記入なし']].forEach(([k, v]) => { const d = el('div', k); d.append(el('b', v)); nums.append(d); });
    w.append(nums);
    const bad = st.priorityCandidates.filter(c => c.crossItems.length);
    if (bad.length) {
      const ul = el('ul');
      bad.slice(0, 5).forEach(c => { const li = el('li'); li.append(el('b', `× ${c.shelterName}`), `　${c.evacDisplay}　${c.crossItems.join('・')}`); ul.append(li); });
      w.append(el('div', `×の評価がある避難所　${bad.length}か所`, 'ok-bad'), ul);
    } else w.append(el('div', '×の評価がある避難所はありません'));
    w.append(button('📋 集計表を見る', () => okHome.table(), 'hm-main'), button('集計をくわしく見る', () => open('people'), 'hm-plain'), button('できあがった報告文を見る', () => open('report'), 'hm-plain'), button('できあがった総括表を印刷・PDF', () => okHome.show('print'), 'hm-plain'));
    return w;
  }

  const paintHq = () => document.querySelectorAll('.ok-hq').forEach(n => n.replaceWith(hqBox()));

  window.okCloud = {
    on, ready, conn, call, put, flush, box, waiting, sentOf, pull, hqBox, hqSummary, setMark,
    hide(id) { if (String(id).startsWith('cloud_')) write(HIDE, [...new Set([...read(HIDE, []), id.slice(6)])]); },
    hidden: () => read(HIDE, []).length,
    unhide() { write(HIDE, []); return pull(); }
  };

  /* トップページの一番下：ホーム画面のアイコンから開いたときに、入口のURLを貼ってつなぐ。
     iPhoneでは、アイコンとSafariの保存場所が別で、入口のリンクからはアイコン側をつなげないため */
  function join() {
    const at = document.getElementById('cloud-join');
    if (!at) return;
    if (on()) { at.replaceChildren(); return; }
    const d = el('details');
    const f = el('form');
    const l = el('label', '入口のURL');
    const i = el('input');
    i.id = 'cloud-url';
    i.autocomplete = 'off';
    i.setAttribute('autocapitalize', 'off');
    i.placeholder = 'https://script.google.com/…';
    const msg = el('div');
    msg.id = 'cloud-join-msg';
    msg.setAttribute('role', 'alert');
    l.append(i);
    f.append(l, el('button', '次へ：合言葉を入れる'), msg);
    f.onsubmit = e => {
      e.preventDefault();
      const u = /AKfyc[\w-]{20,120}/.exec(i.value.normalize('NFKC'));
      if (!u) { msg.textContent = '入口のURLを、最初から最後まで貼り付けてください'; return; }
      if (!write(CONN, { id: u[0] })) { msg.textContent = 'この端末に保存できませんでした'; return; }
      join();
      top();
      const code = document.getElementById('cloud-code');
      code.scrollIntoView({ block: 'center' });
      code.focus({ preventScroll: true });
    };
    d.append(el('summary', '📡 本部につなぐ（試験中）'), el('p', '本部から届いた入口のURLをコピーして、ここに貼り付けてください。アイコンごとに、最初の1回だけです。'), f);
    at.replaceChildren(d);
  }

  /* トップページ：つなぐ端末だけに出す */
  function top() {
    const at = document.getElementById('cloud-top');
    if (!at || !on()) return;
    const b = el('div', '', `ok-cloud${ready() ? '' : ' wait'}`);
    if (ready()) {
      b.append(el('b', '✓ 本部につながっています（試験中）'), el('div', '「この避難所は終わり」を押すと、記録が本部に届き、総括表に自動で入ります。氏名と連絡先は送りません。患者さんの名前など、個人の情報は書かないでください。'),
        button('つなぐのをやめる', () => { try { localStorage.removeItem(CONN); } catch (e) { /* 消せないときはそのまま */ } at.replaceChildren(); join(); }));
    } else {
      const f = el('form');
      const l = el('label', '合言葉');
      const i = el('input');
      i.id = 'cloud-code';
      i.autocomplete = 'off';
      i.setAttribute('autocapitalize', 'off');
      const go = el('button', 'つなぐ');
      const msg = el('div');
      msg.id = 'cloud-msg';
      msg.setAttribute('role', 'alert');
      l.append(i);
      f.append(l, go, msg);
      f.onsubmit = async e => {
        e.preventDefault();
        const code = i.value.normalize('NFKC').trim();
        if (!code) { msg.textContent = '合言葉を入れてください'; return; }
        go.disabled = true;
        msg.textContent = '確かめています…';
        try { await call({ do: 'check' }, code); write(CONN, { ...conn(), code }); top(); } catch (x) { msg.textContent = x.message; }
        go.disabled = false;
      };
      b.append(el('b', '本部につなぐ（試験中）'), el('div', '合言葉を入れると、書いた記録が自動で本部に届くようになります。最初の1回だけです。'), f, button('やめる', () => { try { localStorage.removeItem(CONN); } catch (e) { /* 消せないときはそのまま */ } at.replaceChildren(); join(); }));
    }
    at.replaceChildren(b);
  }

  const css = el('style', `
    .ok-cloud { margin: 10px 0; padding: 10px 12px; border: 2px solid #15803d; border-radius: 10px; background: #f0fdf4; color: #0f172a; line-height: 1.6; }
    .ok-cloud.wait { border-color: #b45309; background: #fffbeb; }
    #cloud-top button, #cloud-top input, #cloud-join button, #cloud-join input { font: inherit; box-sizing: border-box; min-height: 48px; margin-top: 6px; padding: 6px 12px; border: 2px solid #334155; border-radius: 10px; background: #ffffff; color: #0f172a; }
    #cloud-top input, #cloud-join input { display: block; width: 100%; font-size: 22px; }
    #cloud-join input { font-size: 16px; }
    #cloud-join details { margin: 14px 0; padding: 8px 12px; border: 1px solid #94a3b8; border-radius: 10px; background: #ffffff; }
    #cloud-join summary { min-height: 32px; font-weight: 700; cursor: pointer; }
    #cloud-msg, #cloud-join-msg { color: #b91c1c; font-weight: 700; }
    .ok-live { margin: 10px 0; padding: 12px; border: 2px solid #475569; border-radius: 10px; background: #ffffff; }
    .ok-nums { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
    .ok-nums div { flex: 1 1 90px; padding: 8px 10px; border-radius: 8px; background: #f1f5f9; }
    .ok-nums b { display: block; font-size: 1.5em; line-height: 1.3; }
    .ok-bad { font-weight: 700; color: #b91c1c; }
    .ok-live ul { margin: 4px 0 10px; padding-left: 1.2em; }`);
  document.head.append(css);

  const hq = /\/soukatsu\//.test(location.pathname);
  const input = /\/nyuryoku\//.test(location.pathname);
  top();
  join();
  const tick = () => { if (document.hidden || !ready()) return; if (hq) pull(); else if (input && waiting()) flush(); };
  window.addEventListener('load', () => setTimeout(tick, 300));
  window.addEventListener('online', tick);
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 20000);
})();
