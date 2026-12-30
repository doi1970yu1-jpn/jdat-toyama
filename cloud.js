/* 追加（試験中）：書き終えた記録を本部（Googleスプレッドシート）へ送り、総括表へ自動で取り込む。
   トップページでパスワードを入れた端末だけで働く。つないでいない端末からは何も送らず、画面も変わらない。
   記入者の氏名・連絡先と、避難所の連絡先も送る（本部が問い合わせるため）。聞き取った相手の氏名は送らない。
   評価の付け方・数え方・用紙は、元のツールの機能をそのまま使う */
(function () {
  const HOME_HQ = 'AKfycbwri7aQzz39EOTx76ceIT4qq0mgZ3a_KdIhtX1kBjwkpHiUFdNVTcTfWqPutSmpvwXJdw'; // 試験用のつなぎ先。パスワードと受付の停止は、つなぎ先の表で変える
  const TRIAL = '8020'; // 試験中だけ、パスワードの欄に入れておく番号。本番の前に '' にする（使い方のページの番号も消す）
  const CONN = 'toyama_plus_conn_v1';
  const PLACE = 'toyama_plus_hq_v1'; // 本部が決めたつなぎ先。なければ、試験用のつなぎ先
  const BOSS = 'toyama_plus_boss_v1'; // 報告の担当者の画面を開いた端末
  const OUT = 'toyama_plus_saishi_2_1_outbox_v1'; // まだ届いていない記録。「すべて消す」で一緒に消える名前にしている
  const SENT = 'toyama_plus_saishi_2_1_sent_v1';
  const HIDE = 'toyama_plus_saishi_2_2_2_3_hidden_v1';
  const WHO = 'toyama_plus_saishi_2_2_2_3_people_v1'; // 記録ごとの連絡先。CSVや用紙には出さず、画面で見るだけ
  const MARK = 'toyama_plus_saishi_2_2_2_3_mark_v1';
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  const clock = t => { const d = new Date(t); return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const conn = () => read(CONN, {});
  /* つなぎ先は、Googleのウェブアプリだけ。URLか番号から、番号を取り出す */
  const hqId = v => (String(v || '').trim().match(/^(?:https:\/\/script\.google\.com\/(?:a\/macros\/[\w.-]+|macros)\/s\/)?(AKfy[\w-]{30,120})(?:\/exec)?(?:[?#].*)?$/) || [])[1] || '';
  const place = () => hqId(read(PLACE, {}).id) || HOME_HQ;
  const isHome = () => place() === HOME_HQ;
  const on = () => !!conn().code; // パスワードを入れた端末か。圏外で入れたときは wait、番号が違ったときは bad の印が付く
  const boss = () => !!read(BOSS, {}).code; // 報告の担当者の画面を開いた端末か
  const bossOut = () => { try { localStorage.removeItem(BOSS); } catch (e) { /* 消せないときはそのまま */ } };
  const SHEETS = 'toyama_plus_saishi_2_1_saved_sheets_v1';
  const HOME = 'toyama_plus_saishi_2_1_home_v1';
  const WRONG = 'パスワードが違います';
  const NOSAVE = 'この端末に保存できませんでした';
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };

  /* Google側の入口ページから来たとき（#u=…）は、パスワードの欄を開いておく */
  const invited = /^#(u=|join)/.test(location.hash);
  const guest = hqId((location.hash.match(/^#u=([\w-]+)/) || [])[1]); // 配られたQRコードに入っている、つなぎ先
  if (invited) try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* 残っても動作に影響しない */ }

  async function call(body, code) {
    const c = conn();
    const at = place();
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 30000);
    let r;
    try {
      const res = await fetch(`https://script.google.com/macros/s/${at}/exec`, { method: 'POST', body: JSON.stringify({ ...body, code: code || c.code }), signal: stop.signal, credentials: 'omit' });
      r = await res.json();
    } catch (e) { throw new Error('つながりません'); } finally { clearTimeout(t); }
    if (place() !== at) throw new Error('つながりません'); // 待っている間に、つなぎ先を変えた
    const error = r && r.error ? r.error.replace('合\u8a00葉', 'パスワード') : r ? '' : '返事を読めません';
    if (!code && body.do !== 'voice' && conn().code === c.code) { // 覚えておいた番号が合っていたかを残す
      const now = conn();
      if (!error && (now.wait || now.bad)) { delete now.wait; delete now.bad; write(CONN, now); }
      else if (error === WRONG && !now.bad) write(CONN, { ...now, bad: 1 });
    }
    if (error) throw new Error(error);
    if (window.okArea && Array.isArray(r.area)) okArea.set(r.area); // 本部が決めた避難所
    if (window.okArea && Array.isArray(r.teams)) { okArea.setInfo(r.name, r.teams); if (window.okOrg) okOrg.sync(); }
    return r;
  }

  /* ===== 入力の側：送る ===== */
  let busy = false;
  let trouble = '';
  const paint = () => { if (document.getElementById('cloud-top')) { if (!document.getElementById('cloud-code') && !document.getElementById('cloud-other')) top(); } else document.querySelectorAll('.ok-cloud').forEach(n => n.replaceWith(box())); };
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

  /* 送る前の見直し：消した記録は送らない。送る準備の後に直した記録は、直した後の内容で送る（作り直せるのは入力の画面だけ） */
  function ready() {
    const out = read(OUT, {});
    const sheets = new Map(read(SHEETS, []).map(s => [s.id, s]));
    let changed = false;
    Object.keys(out).forEach(id => { if (!sheets.has(id)) { delete out[id]; changed = true; } });
    if (window.okHome && okHome.forCloud) Object.keys(out).forEach(id => { const r = okHome.forCloud(id); if (r && r.name && r.hash !== out[id].hash) { out[id] = { hash: r.hash, at: Date.now(), cols: r.cols }; changed = true; } });
    if (changed) write(OUT, out);
    const old = id => !(window.okHome && okHome.forCloud) && Date.parse(sheets.get(id).updatedAt) > out[id].at;
    return [out, Object.keys(out).filter(id => !old(id)).slice(0, 10)];
  }

  async function flush() {
    const [out, ids] = ready();
    if (busy || !ids.length || !on()) { paint(); return; }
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
    const { wait, bad } = conn();
    if (bad && !busy) {
      b.classList.add('wait');
      b.append(el('b', `⚠️ パスワードが違うため、${n ? `${n}件をまだ送れていません` : 'つながっていません'}`), el('div', '記録は、この端末に残っています。'));
      const a = el('a', 'パスワードを入れ直す');
      a.href = '../#join';
      b.append(a);
    } else if (wait && !n && !busy) {
      b.classList.add('wait');
      b.append(el('b', '📡 電波を待っています'), el('div', 'パスワードは覚えました。このまま書けます。電波のある所でこのアプリを開くと、自動でつながり、書き終わった記録を送ります。'));
    } else if (busy) {
      b.classList.add('wait');
      b.append(el('b', `📡 本部に送っています…（${n}件）`));
    } else if (n) {
      b.classList.add('wait');
      b.append(el('b', `📡 まだ本部に届いていない記録が${n}件あります`), el('div', `${trouble ? trouble + '。' : ''}電波のある所でこのアプリを開くと、自動で送ります。`), button('今すぐ送る', flush, 'hm-plain'));
    } else if (trouble) {
      b.classList.add('wait');
      b.append(el('b', '⚠️ 送っていない記録があります'), el('div', trouble));
    } else if (last) b.append(el('b', '✓ 本部に届きました'), el('div', `最後に届いた時刻 ${last}　本部の総括表に、自動で入ります。`));
    else b.append(el('b', '📡 本部とつながっています'), el('div', '「この避難所は終わり」を押すと、自動で本部に届きます。'));
    return b;
  }

  /* ===== 総括表の側：受け取る ===== */
  let lastLook = 0;
  let lookError = '';
  let held = null;
  let pulling = false;
  let whoOpen = false;
  const FROM = '本部に届いた記録';
  const tableMark = () => { const { rows22, rows23 } = collectSummaryState(); return JSON.stringify([rows22, rows23]); };
  const setMark = () => write(MARK, tableMark());

  /* 前の版で、届いた記録の記入者が「作成者」の欄に写って残っている分を、1回だけ空にする */
  const TIDY = 'toyama_plus_saishi_2_2_2_3_author_tidy_v1';
  function tidyAuthor() {
    if (read(TIDY, 0) || okSum.isPractice()) return;
    if (read(MARK, '')) {
      document.querySelectorAll('[data-meta="author_name"], [data-meta="author_org"]').forEach(i => { i.value = ''; });
      saveSummaryState();
      okHome.changed();
    }
    write(TIDY, 1);
  }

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
    if (pulling || !on()) { paintHq(); return; }
    pulling = true;
    try {
      tidyAuthor();
      const r = await call(boss() ? { do: 'list', boss: read(BOSS, {}).code } : { do: 'list' });
      if (r.boss === false && boss()) { bossOut(); okHome.changed(); } // 担当者用の番号が変わった
      const hide = read(HIDE, []);
      const fresh = r.rows.filter(x => !hide.includes(x.id)).map(x => { const rec = mapCsvRowToRecord(r.head, x.row, FROM); return rec && { ...rec, id: `cloud_${x.id}` }; }).filter(Boolean);
      const col = Object.fromEntries(r.head.map((h, i) => [h, i]));
      write(WHO, Object.fromEntries(r.rows.map(x => [`cloud_${x.id}`, ['記載者氏名', '記載者所属', '記載者連絡先', '避難所等の連絡先'].map(k => x.row[col[k]] || '')])));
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
    const n = importedCsvRecords.filter(r => String(r.id).startsWith('cloud_')).length;
    if (lookError) b.classList.add('wait');
    if (title()) b.append(el('div', `🏷️ ${title()}`));
    b.append(el('b', lookError ? `⚠️ 新しくできませんでした（${lookError}）` : lastLook ? '✓ 自動で集計しています' : '📡 確かめています…'),
      el('div', `${lastLook ? `最後に確かめた時刻 ${clock(lastLook)}　` : ''}届いた記録 ${n}件　20秒ごとに自動で新しくなります。`));
    const other = okSum.isPractice() ? 0 : importedCsvRecords.length - n;
    if (other) b.append(el('div', `ほかに、この端末で取り込んだ記録が${other}件入っています。`), button('届いた記録だけにする', () => okAsk(`この端末で取り込んだ${other}件と、「表を直す」で手で書いた分を外します。本部に届いた記録は残ります。`, () => {
      held = null;
      okHome.keepOnly(importedCsvRecords.filter(r => String(r.id).startsWith('cloud_')));
      setMark();
      okHome.show('menu');
      pull();
    }, { title: '届いた記録だけにしますか？', yes: '届いた記録だけにする', no: 'やめる' }), 'hm-plain'));
    if (held) {
      b.classList.add('wait');
      b.append(el('div', '新しい記録が届いています。今ある表に加えます。ただし、「表を直す」で手で書いた分は消えます。'), button('新しい記録を取り込む', () => { take(held); paintHq(); }, 'hm-main'));
    }
    return b;
  }

  /* だれが書いたか、どこへ聞けばよいか */
  function who(id) {
    const v = boss() && read(WHO, {})[id]; // 氏名と連絡先は、報告の担当者の画面だけに出す
    if (!v) return null;
    const [name, org, tel, place] = v;
    const line = (label, t) => {
      const d = el('div', label);
      const n = t.normalize('NFKC').replace(/[^\d+]/g, '');
      if (/^\+?\d{9,13}$/.test(n) && /^[\d\s()+-]+$/.test(t.normalize('NFKC').replace(/[‐－ー−]/g, '-').trim())) { const a = el('a', t); a.href = `tel:${n}`; d.append(a); } else d.append(t || '記入なし');
      return d;
    };
    const w = el('div', '', 'ok-who');
    w.append(el('div', `記入者：${name || '記入なし'}${org ? `（${org}）` : ''}`), line('記入者の連絡先：', tel), line('避難所の連絡先：', place));
    return w;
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
    const people = el('details');
    people.open = whoOpen;
    people.addEventListener('toggle', () => { whoOpen = people.open; });
    people.append(el('summary', '📞 記入者と連絡先を見る'));
    importedCsvRecords.forEach(rec => { const x = who(rec.id); if (x) { x.prepend(el('b', `${rec.shelter_name}　${rec.eval_month}/${rec.eval_day}`)); people.append(x); } });
    if (people.children.length > 1) w.append(people);
    w.append(button('📋 集計表を見る', () => okHome.table(), 'hm-main'), button('集計をくわしく見る', () => open('people'), 'hm-plain'));
    if (!boss()) return w;
    w.append(button('できあがった総括表を印刷・PDF', () => okHome.show('print'), 'hm-plain'));
    w.append(el('div', '報告の担当者が、全部の班の分をまとめて出します。', 'ok-only'), button('県などの調整本部に伝える報告文を見る', () => open('report'), 'hm-plain'));
    return w;
  }

  const paintHq = () => document.querySelectorAll('.ok-hq').forEach(n => n.replaceWith(hqBox()));

  const saveSetup = s => call({ do: 'setup', boss: read(BOSS, {}).code, ...s }); // 災害・班の名前と、使う避難所を登録する（本部の準備のページ）

  /* つなぎ先を変える。まだ届いていない記録があるときは、別の本部へ送ってしまわないように変えない */
  function moveTo(v) {
    const id = hqId(v);
    if (!id) return 'つなぎ先のURLではありません';
    if (id === place()) return '';
    if (busy || waiting()) return `まだ今の本部に届いていない記録が${waiting()}件あります。先に、電波のある所で送ってください`;
    if (id === HOME_HQ) { try { localStorage.removeItem(PLACE); } catch (e) { return NOSAVE; } } else if (!write(PLACE, { id })) return NOSAVE;
    [CONN, BOSS, WHO].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* 消せないときはそのまま */ } });
    if (window.okArea) okArea.clear();
    trouble = '';
    return '';
  }

  /* つなぎ先に、このアプリ用のプログラムが入っているか。パスワードはまだ送らない */
  async function probe(v) {
    const id = hqId(v);
    if (!id) return 'つなぎ先のURLではありません。「https://script.google.com/macros/s/」で始まり、「/exec」で終わるURLを貼ってください';
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 30000);
    try {
      const r = await (await fetch(`https://script.google.com/macros/s/${id}/exec`, { method: 'POST', body: JSON.stringify({ do: 'voice', test: 1 }), signal: stop.signal, credentials: 'omit' })).json();
      return r.ready ? '' : r.error || 'このアプリ用のつなぎ先ではありません';
    } catch (e) { return '返事がありません。URLが正しいか、「アクセスできるユーザー」が「全員」になっているか、電波があるかを確かめてください'; } finally { clearTimeout(t); }
  }

  window.okCloud = {
    HOME: HOME_HQ, saveSetup, moveTo, probe, hq: place, isHome, boss, bossJoin, bossOut, on, join, who, call, put, flush, box, waiting, sentOf, pull, hqBox, hqSummary, setMark,
    hide(id) { if (String(id).startsWith('cloud_')) write(HIDE, [...new Set([...read(HIDE, []), id.slice(6)])]); },
    hidden: () => read(HIDE, []).length,
    unhide() { write(HIDE, []); return pull(); }
  };

  /* 書き終わっていて、まだ一度も本部に届いていない記録の数 */
  function unsent() {
    const done = read(HOME, {}).checked || [];
    const sent = read(SENT, {});
    return read(SHEETS, []).filter(s => done.includes(s.id) && !sent[s.id]).length;
  }

  /* 番号を入れる欄。試験中は番号を出して、入れておく。run は番号を確かめ、だめなときの文を返す（よければ空） */
  function codeForm(id, label, verb, go, trial, run) {
    const f = el('form');
    const l = el('label', label);
    const i = el('input');
    i.id = `${id}-code`;
    i.autocomplete = 'off';
    i.inputMode = 'numeric';
    const b = el('button', go);
    const msg = el('div');
    msg.id = `${id}-msg`;
    msg.setAttribute('role', 'alert');
    if (trial) i.value = TRIAL;
    l.append(i);
    f.append(l, b, msg);
    f.onsubmit = async e => {
      e.preventDefault();
      const code = i.value.normalize('NFKC').trim();
      if (!code) { msg.textContent = 'パスワードを入れてください'; return; }
      b.disabled = true;
      msg.textContent = '確かめています…（電波が弱いと、30秒ほどかかります）';
      msg.textContent = await run(code);
      b.disabled = false;
    };
    const head = trial ? [el('p', `今は ${TRIAL} で${verb}`, 'ok-trial'), el('p', '（本番は異なるパスワードとなります）'), el('p', `もう入れてあるので、「${go}」を押すだけです。`)] : [];
    return { head, f, msg };
  }

  /* パスワードを入れてつなぐ欄。トップページ、入力の「本部に報告する」、総括表で使う。done はつないだ後にすること */
  function join(done) {
    const d = el('div', '', 'ok-join');
    const { head, f, msg } = codeForm('cloud', 'パスワード（番号）', 'つながります', 'つなぐ', isHome() && TRIAL && !conn().bad, async code => {
      try {
        await call({ do: 'check' }, code);
        if (!write(CONN, { code })) return NOSAVE;
      } catch (x) {
        if (x.message !== 'つながりません') return x.message;
        if (!write(CONN, { code, wait: 1 })) return NOSAVE; // 圏外でも番号を覚えておき、つながったときに確かめる
      }
      done();
      return '';
    });
    if (conn().bad) msg.textContent = 'パスワードが違います。入れ直してください';
    const left = unsent();
    if (!isHome()) d.append(el('p', '配られたQRコードの本部につなぎます。知らない人からもらったQRコードでは、つながないでください。'));
    d.append(...head,
      ...(left ? [el('p', `⚠️ この端末にある、書き終わった記録${left}件も、つなぐと自動で本部に届きます。本物の氏名や電話番号が入っていないか、先に「書いた記録」で確かめてください。`, 'ok-left')] : []), f,
      el('p', 'つなぐと、本部が決めた避難所が自動で入ります。書いた記録も自動で本部に届き、総括表に入ります。つなぐのは、最初の1回だけです。'), el('p', '記入者の氏名・連絡先と、避難所の連絡先も届き、パスワードを知っている人が見られます。試すときは、架空の電話番号でかまいません。'));
    return d;
  }

  /* 報告の担当者の画面を開く欄。今は、つなぐ番号と同じ番号で開く。
     本番は、つなぎ先の表で担当者用の番号を分ける。つなぎ先が boss:false を返したら、担当者の番号ではない（ここは直さなくてよい） */
  function bossJoin(done) {
    const d = el('div', '', 'ok-join');
    const { head, f } = codeForm('boss', '報告の担当者用のパスワード（番号）', '開きます', '開く', isHome() && TRIAL, async code => {
      try {
        const r = await call({ do: 'check', boss: code }, code);
        if (r.boss === false) return '報告の担当者用の番号ではありません';
      } catch (x) {
        if (x.message !== 'つながりません') return x.message;
        if (!isHome() || !TRIAL || code !== TRIAL) return '電波のある所で、もう一度入れてください';
      }
      if (!write(BOSS, { code })) return NOSAVE;
      done();
      return '';
    });
    d.append(...head, f, el('p', '入れるのは、この端末では最初の1回だけです。'));
    return d;
  }

  const title = () => (window.okArea ? okArea.info().name : '');
  const places = () => { const a = window.okArea && okArea.get(); return a ? a.list.length : 0; };

  /* トップページ：つなぐ前は小さな1行、つないだ後は印を出す */
  function top(open) {
    const at = document.getElementById('cloud-top');
    if (!at) return;
    const tab = document.getElementById('cloud-tab');
    const face = () => { tab.setAttribute('aria-expanded', String(!at.hidden)); tab.replaceChildren('📡 ', el('i', '本部と'), el('i', 'つなぐ'), el('small', conn().bad ? '⚠️ パスワードが違います' : on() && (waiting() || unsent()) ? `まだ送っていない記録 ${waiting() || unsent()}件` : conn().wait ? '電波を待っています' : on() ? '✓ つながっています' : isHome() && TRIAL ? `今は ${TRIAL} でつながります` : 'パスワードを入れて使う')); tab.classList.toggle('on', on() && !conn().bad); };
    if (open !== undefined) at.hidden = !open;
    if (on() && (conn().bad || waiting() || unsent())) at.hidden = false; // 送れていないものがあるときは、開いて見せる
    tab.onclick = () => { at.hidden = !at.hidden; face(); };
    face();
    if (on() && !conn().bad) {
      const b = el('div', '', 'ok-cloud');
      const state = conn().wait || waiting() || busy;
      const left = !state && unsent(); // つなぐ前に書いた記録など。送る形にできるのは入力の画面だけなので、そちらを開く
      if (state || left) b.classList.add('wait');
      b.append(...(state ? box().childNodes : left ? [el('b', `📡 まだ本部に届いていない記録が${left}件あります`), button('今すぐ送る', () => { location.href = 'nyuryoku/?open=send'; })] : [el('b', '✓ 本部とつながっています')]), ...(title() ? [el('div', `🏷️ ${title()}`)] : []), ...(places() ? [el('div', `🏠 本部が決めた避難所${places()}か所が入っています。`)] : []), el('div', '「この避難所は終わり」を押すと、記録が本部に届き、総括表に自動で入ります。記入者の氏名・連絡先と、避難所の連絡先も届き、パスワードを知っている人が見られます。患者さんの名前などは書かないでください。'),
        button('つなぐのをやめる', () => { try { localStorage.removeItem(CONN); } catch (e) { /* 消せないときはそのまま */ } if (window.okArea) okArea.clear(); top(); }));
      at.replaceChildren(b);
      return;
    }
    at.replaceChildren(join(() => { if (unsent() && !conn().wait) location.href = 'nyuryoku/?open=send'; else { top(true); flush(); } })); // 前に書き終えた記録は、送る画面で送る
  }

  const css = el('style', `
    .ok-cloud { margin: 10px 0; padding: 10px 12px; border: 2px solid #15803d; border-radius: 10px; background: #f0fdf4; color: #0f172a; line-height: 1.6; }
    .ok-cloud.wait { border-color: #b45309; background: #fffbeb; }
    #cloud-top button, .ok-join button, .ok-join input { font: inherit; box-sizing: border-box; min-height: 48px; margin-top: 6px; padding: 6px 12px; border: 2px solid #334155; border-radius: 10px; background: #ffffff; color: #0f172a; }
    .ok-join input { display: block; width: 100%; font-size: 22px; }
    #cloud-top .ok-join form button, .ok-join form button { display: block; width: 100%; min-height: 56px; border-color: #0369a1; background: #0369a1; color: #ffffff; font-size: 20px; font-weight: 700; }
    .ok-join .ok-trial { font-size: 20px; font-weight: 700; }
    .ok-join { margin: 14px 0; padding: 8px 12px; border: 1px solid #94a3b8; border-radius: 10px; background: #ffffff; }
    .ok-cloud a { display: inline-block; padding: 8px 0; font-weight: 700; color: #075985; }
    #cloud-top .ok-cloud button { display: block; }
    .ok-join .ok-left { padding: 8px 10px; border-left: 4px solid #b45309; background: #fffbeb; font-weight: 700; }
    #cloud-msg { color: #b91c1c; font-weight: 700; }
    .ok-live { margin: 10px 0; padding: 12px; border: 2px solid #475569; border-radius: 10px; background: #ffffff; }
    .ok-nums { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 8px; }
    .ok-nums div { flex: 1 1 90px; padding: 8px 10px; border-radius: 8px; background: #f1f5f9; }
    .ok-nums b { display: block; font-size: 1.5em; line-height: 1.3; }
    .ok-live details { margin: 8px 0; }
    .ok-live summary { min-height: 32px; font-weight: 700; cursor: pointer; }
    .ok-who { margin: 6px 0; padding: 8px 10px; border-left: 4px solid #0369a1; background: #f1f5f9; overflow-wrap: anywhere; }
    .ok-only { margin-top: 18px; padding-top: 12px; border-top: 1px solid #94a3b8; }
    .ok-bad { font-weight: 700; color: #b91c1c; }
    .ok-live ul { margin: 4px 0 10px; padding-left: 1.2em; }`);
  document.head.append(css);

  const hq = /\/soukatsu\//.test(location.pathname);
  const input = /\/nyuryoku\//.test(location.pathname);
  /* 別の本部のQRコードを読んだとき。つなぐ前ならそのまま替え、つないだ後なら確かめてから替える */
  function invite() {
    const at = document.getElementById('cloud-top');
    if (!at || !guest || guest === place()) return false;
    const error = on() ? '' : moveTo(guest);
    if (!on() && !error) return false;
    const b = el('div', '', 'ok-cloud wait');
    b.id = 'cloud-other';
    const msg = el('div', error && `⚠️ ${error}。`, 'ok-bad');
    msg.setAttribute('role', 'alert');
    b.append(el('b', '⚠️ 別の本部のQRコードです'), el('div', `今は${title() ? `「${title()}」の本部` : isHome() ? '試験用の本部' : '別の本部'}とつながっています。切り替えると、これから書く記録は、新しい本部に届きます。書いた記録は、この端末に残ります。`), msg,
      button('新しい本部に切り替える', () => { const e = moveTo(guest); if (e) msg.textContent = `⚠️ ${e}。`; else top(true); }), button('今のままにする', () => top(true)));
    top(true); // 上のボタンの文字も出しておく
    at.replaceChildren(b);
    return true;
  }
  if (!invite()) top(invited);
  window.addEventListener('hashchange', () => { if (/^#(u=|join)/.test(location.hash) && document.getElementById('cloud-top')) location.reload(); }); // 開いたままQRコードを読んだとき
  /* 開いたときと、その後5分ごとに、本部が決めた避難所が変わっていないか確かめる */
  let areaLook = 0;
  function lookArea() {
    if (!window.okArea || conn().bad || Date.now() - areaLook < 300000) return;
    areaLook = Date.now();
    const state = () => JSON.stringify([places(), title()]);
    const old = state();
    call({ do: 'check' }).then(() => { if (state() !== old) paint(); }, () => { areaLook = conn().bad ? areaLook : Date.now() - 240000; });
  }
  const tick = () => {
    if (document.hidden || !on()) return;
    if (!conn().wait) lookArea();
    if (hq) { pull(); return; }
    if (conn().bad || !(input || document.getElementById('cloud-top'))) return;
    if (waiting()) flush();
    else if (conn().wait) call({ do: 'check' }).then(after, () => { if (conn().bad) after(); });
  };
  window.addEventListener('load', () => setTimeout(tick, 300));
  window.addEventListener('online', tick);
  document.addEventListener('visibilitychange', tick);
  setInterval(tick, 20000);
})();
