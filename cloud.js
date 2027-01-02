/* 追加（試験中）：書き終えた記録を本部（Googleスプレッドシート）へ送り、総括表へ自動で取り込む。
   トップページでパスワードを入れた端末だけで働く。つないでいない端末からは、書いた内容を何も送らない。
   災害ごとに、つなぎ先（表）を分ける。どの災害の表につなぐかは、配られたQRコードで決まる。
   記録には、どの表のものかの印を付け、別の災害の本部へは送らない。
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
  const OF = 'toyama_plus_saishi_2_1_event_of_v1'; // 記録ごとの、どの災害のものか { 記録の番号: [つなぎ先, 災害の名前] }。印がなければ、今の災害のもの
  const FROM_AT = 'toyama_plus_saishi_2_2_2_3_place_v1'; // 総括表に入っている記録が、どのつなぎ先から届いたか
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

  /* ===== 災害の名前と、記録の印 ===== */
  const title = () => (on() && window.okArea ? okArea.info().name : ''); // 今つないでいる災害の名前。本部の表から届く
  const syncPref = () => { if (window.okArea) okArea.setPref(okArea.info().pref || ''); }; // 災害の県の名簿を使う（次に画面を開いたときから）
  const mine = id => { const t = read(OF, {})[id]; return !t || t[0] === place(); };
  const otherOf = id => (mine(id) ? '' : read(OF, {})[id][1] || '前の災害'); // ほかの災害の記録なら、その名前
  /* 印のない記録に、まとめて印を付ける */
  function stamp(ids, tag) {
    const of = read(OF, {});
    ids.forEach(id => { if (!of[id]) of[id] = tag; });
    return write(OF, of);
  }
  const stampAll = () => !on() || stamp(read(SHEETS, []).map(s => s.id), [place(), title()]);

  async function post(id, body) {
    const stop = new AbortController();
    const t = setTimeout(() => stop.abort(), 30000);
    try {
      return await (await fetch(`https://script.google.com/macros/s/${id}/exec`, { method: 'POST', body: JSON.stringify(body), signal: stop.signal, credentials: 'omit' })).json();
    } finally { clearTimeout(t); }
  }

  /* ===== 参加者：トップページで登録した班・氏名と、送った記録の数。連絡先は入れない ===== */
  const AUTHORS = 'toyama_plus_saishi_2_1_authors_v1';
  const LEFT = 'toyama_plus_saishi_2_1_left_v1'; // この端末から登録を消した方の番号。次につながったときに、本部の一覧からも消す
  function meNow(sending) {
    const d = read(AUTHORS, {});
    const list = Array.isArray(d.list) ? d.list : [];
    const a = list.find(x => x.id === d.current) || list[0];
    if (!a || !a.name) return undefined;
    const sent = read(SENT, {});
    const now = (sending || []).map(r => r.id);
    const by = s => String(((s.state || {}).fields || {}).author_name || '').trim();
    const n = read(SHEETS, []).filter(s => mine(s.id) && (sent[s.id] || now.includes(s.id)) && by(s) && !list.some(x => x !== a && x.name === by(s))).length;
    return { id: a.id, org: a.org || '', name: a.name, n, at: a.at || Number(String(a.id).split('_')[1]) || 0 };
  }

  async function call(body, code) {
    const c = conn();
    const at = place();
    let r;
    const told = ['check', 'send'].includes(body.do) ? { me: meNow(body.list), left: read(LEFT, []) } : {}; // だれがつないでいるかを、一緒に知らせる
    try { r = await post(at, { ...body, ...told, code: code || c.code }); } catch (e) { throw new Error('つながりません'); }
    if (place() !== at) throw new Error('つながりません'); // 待っている間に、つなぎ先を変えた
    const error = r && r.error ? r.error.replace('合\u8a00葉', 'パスワード') : r ? '' : '返事を読めません';
    if (!code && body.do !== 'voice' && conn().code === c.code) { // 覚えておいた番号が合っていたかを残す
      const now = conn();
      if (!error && (now.wait || now.bad)) { delete now.wait; delete now.bad; write(CONN, now); }
      else if (error === WRONG && !now.bad) write(CONN, { ...now, bad: 1 });
    }
    if (error) throw new Error(error);
    if (told.left && told.left.length) write(LEFT, read(LEFT, []).filter(x => !told.left.includes(x)));
    if (window.okArea && Array.isArray(r.area)) okArea.set(r.area); // 本部が決めた避難所
    if (window.okArea && Array.isArray(r.teams)) { okArea.setInfo(r.name, r.teams, r.pref); syncPref(); if (window.okOrg) okOrg.sync(); }
    return r;
  }

  /* ===== 入力の側：送る ===== */
  let busy = false;
  let trouble = '';
  const paint = () => { if (hq) paintHq(); else if (document.getElementById('cloud-top')) { if (!document.getElementById('cloud-code') && !document.getElementById('cloud-other')) top(); } else document.querySelectorAll('.ok-cloud').forEach(n => n.replaceWith(box())); };
  const after = () => { paint(); paintName(); if (window.okHome && okHome.changed) okHome.changed(); };
  const waiting = () => Object.keys(read(OUT, {})).length;
  const sentOf = id => read(SENT, {})[id]; // [中身の目印, 届いた時刻]

  function put(all) { // all：[{ id, name, hash, cols }]
    const list = all.filter(r => mine(r.id)); // ほかの災害の記録は、今の本部へ送らない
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

  /* 災害を替えた後、総括表に前の災害の記録が残っているか */
  const isCloud = r => String(r.id).startsWith('cloud_');
  const foreign = () => !okSum.isPractice() && importedCsvRecords.some(isCloud) && (read(FROM_AT, '') || HOME_HQ) !== place();
  function dropOld() {
    held = null;
    okHome.keepOnly(importedCsvRecords.filter(r => !isCloud(r)));
    setMark();
    okHome.changed();
  }

  async function pull() {
    if (window.okChiiki && okChiiki.opened()) return; // 1つの地域を開いている間は、表を作り直さない
    if (pulling || !on()) { paintHq(); return; }
    if (foreign()) {
      if (read(MARK, '') !== tableMark()) { paintHq(); return; } // 手で直した表は、黙って消さない
      dropOld();
    }
    pulling = true;
    try {
      tidyAuthor();
      const r = await call(boss() ? { do: 'list', boss: read(BOSS, {}).code } : { do: 'list' });
      if (r.boss === false && boss()) { bossOut(); okHome.changed(); } // 担当者用の番号が変わった
      const hide = read(HIDE, []);
      const fresh = r.rows.filter(x => !hide.includes(x.id)).map(x => { const rec = mapCsvRowToRecord(r.head, x.row, FROM); return rec && { ...rec, id: `cloud_${x.id}` }; }).filter(Boolean);
      const col = Object.fromEntries(r.head.map((h, i) => [h, i]));
      people = null;
      if (boss()) {
        const at = x => (r.sentAt ? r.sentAt[x.id] || 0 : new Date(x.row[col['評価年']], x.row[col['評価月']] - 1, x.row[col['評価日']]).getTime() || 0);
        people = { old: !r.people, list: r.people || [], sent: r.rows.map(x => ({ org: x.row[col['記載者所属']] || '', name: x.row[col['記載者氏名']] || '', n: 1, last: at(x) })).filter(x => x.name.trim() && x.last > (r.gone || 0)) };
      }
      write(WHO, Object.fromEntries(r.rows.map(x => [`cloud_${x.id}`, ['記載者氏名', '記載者所属', '記載者連絡先', '避難所等の連絡先'].map(k => x.row[col[k]] || '')])));
      lastLook = Date.now();
      lookError = '';
      if (!okSum.isPractice()) write(FROM_AT, place());
      if (!okSum.isPractice()) {
        const next = merge(fresh);
        if (JSON.stringify(next) === JSON.stringify(importedCsvRecords)) held = null;
        else {
          const blank = !computeSummaryStats().totalRowCount;
          const home = document.getElementById('ok-home');
          // 手で直した表は、黙って上書きしない
          const typing = home.hidden && (document.body.classList.contains('ok-edit') || document.getElementById('workspace').contains(document.activeElement));
          if (window.okChiiki && okChiiki.opened()) { /* 待っている間に地域を開いた。次に確かめたときに入れる */ } else if (blank || (!typing && read(MARK, '') === tableMark())) take(next); else held = next;
        }
      }
    } catch (e) { lookError = e.message; }
    pulling = false;
    paintHq();
  }

  function hqBox() {
    const b = el('div', '', 'ok-cloud ok-hq');
    if (foreign()) {
      b.classList.add('wait');
      b.append(el('b', `⚠️ 今の表は、前の災害のものです`), el('div', `手で直した所があるので、残してあります。要るものを印刷してから、${title() ? `「${title()}」` : '今の災害'}の集計に替えてください。`),
        button('前の表を外して、今の災害の集計を始める', () => okAsk('前の災害の記録と、「表を直す」で手で書いた分を、この端末の表から外します。本部に届いた記録は消えません。', () => { dropOld(); okHome.show('menu'); pull(); }, { title: '今の災害の集計に替えますか？', yes: '替える', no: 'やめる' }), 'hm-plain'));
      return b;
    }
    const n = importedCsvRecords.filter(isCloud).length;
    if (lookError) b.classList.add('wait');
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
    w.append(button('📋 集計表を見る', () => okHome.table(), 'hm-main'), button('🗾 県別・市町村別の集計表', () => okHome.show('area'), 'hm-plain'), button('集計をくわしく見る', () => open('people'), 'hm-plain'));
    if (!boss()) return w;
    w.append(button('できあがった総括表を印刷・PDF', () => okHome.show('print'), 'hm-plain'));
    w.append(el('div', '報告の担当者が、全部の班の分をまとめて出します。', 'ok-only'), button('県などの調整本部に伝える報告文を見る', () => open('report'), 'hm-plain'));
    return w;
  }

  /* 参加者の一覧（担当者の画面だけ）。一覧は、この端末に残さない */
  let people = null; // null：まだ確かめていない　{ old：表のプログラムが前のもの, list：つないだ方, sent：届いた記録の記入者 }
  let peopleOpen = false;
  function peopleBox() {
    const w = el('div', '', 'ok-live ok-people');
    w.hidden = !boss() || !people || okSum.isPractice();
    if (w.hidden) return w;
    const all = new Map();
    const flat = t => t.normalize('NFKC').replace(/\s+/g, '');
    const gather = (list, to, find) => list.forEach(x => {
      const k = find(x);
      const o = to.get(k);
      to.set(k, o ? { ...o, last: Math.max(o.last, x.last), n: o.n + x.n } : x);
    });
    const key = x => `${flat(x.org)}|${flat(x.name)}`;
    gather(people.list, all, key); // 同じ班・同じ名前なら、2台で登録しても1人にまとめる
    const wrote = new Map(); // 届いた記録の記入者。一覧を作る前に送った方も出る
    const joined = [...all.keys()];
    gather(people.sent, wrote, x => {
      if (all.has(key(x))) return key(x);
      const same = joined.filter(k => flat(all.get(k).name) === flat(x.name)); // 後で班を変えた方は、今の班にまとめる
      return same.length === 1 ? same[0] : key(x);
    });
    wrote.forEach((x, k) => { const o = all.get(k); all.set(k, o ? { ...o, last: Math.max(o.last, x.last), n: Math.max(o.n, x.n) } : x); });
    const team = org => { const m = org.match(/^(.*?[都道府県])歯科医師会\s*JDAT\s*(.*)$/); return m ? [m[2] || '班なし', m[1]] : [org || '所属なし', '']; };
    const list = [...all.values()].sort((a, b) => !!a.n - !!b.n || team(a.org)[0].localeCompare(team(b.org)[0], 'ja', { numeric: true }) || a.name.localeCompare(b.name, 'ja'));
    const yet = list.filter(x => !x.n).length;
    const d = el('details');
    d.open = peopleOpen;
    d.addEventListener('toggle', () => { peopleOpen = d.open; });
    d.append(el('summary', `👥 参加者 ${list.length}人${yet ? `（記録がまだ ${yet}人）` : ''}`));
    if (list.length) {
      const when = t => { const x = new Date(t); if (!t) return '－'; if (people.old) return `${x.getMonth() + 1}/${x.getDate()}`; return `${x.toDateString() === new Date().toDateString() ? '' : `${x.getMonth() + 1}/${x.getDate()} `}${clock(t)}`; };
      const table = el('table');
      const head = el('tr');
      ['班', '名前', '最後の連絡', '記録'].forEach(t => { const th = el('th', t); th.scope = 'col'; head.append(th); });
      table.append(head);
      list.forEach(x => {
        const tr = el('tr', '', x.n ? '' : 'yet');
        const [t, pref] = team(x.org);
        const org = el('td', t);
        if (pref) org.append(el('small', pref));
        tr.append(org, el('td', x.name), el('td', when(x.last)), el('td', x.n ? `${x.n}件` : 'まだ'));
        table.append(tr);
      });
      d.append(table);
    }
    d.append(el('div', people.old ? '記録を送った方だけが出ています。クラウドの表に貼ったプログラムを新しいものに貼り替えると、まだ送っていない方も出ます。' : list.length ? '「最後の連絡」は、アプリを開いてつながっていた時刻か、記録が届いた時刻です（10分ほどずれます）。名前は自己申告です。' : 'トップページで班・名前を登録した方がつながるか、記録が届くと、ここに出ます。', 'hm-sub'));
    if (list.length && !people.old) d.append(button('🗑 一覧を消す', () => okAsk('参加者の一覧を、本部の表から消します。元には戻せません。届いた記録は、記入者の氏名も含めて消えません。活動を続けている方も、次に記録を送るか、もう一度「登録する」を押すまで、一覧に出なくなります。', async () => {
      try { await call({ do: 'forget', boss: read(BOSS, {}).code }); people = { list: [], sent: [] }; paintHq(); } catch (e) { showToast(`消せませんでした（${e.message}）`, true); }
    }, { title: '一覧を消しますか？', yes: '一覧を消す', no: 'やめる' }), 'hm-plain'));
    w.append(d);
    return w;
  }

  const paintHq = () => { document.querySelectorAll('.ok-hq').forEach(n => n.replaceWith(hqBox())); document.querySelectorAll('.ok-people').forEach(n => n.replaceWith(peopleBox())); };

  const saveSetup = s => call({ do: 'setup', boss: read(BOSS, {}).code, ...s }); // 災害・班の名前と、使う避難所を登録する（本部の準備のページ）

  /* 本部の準備で使う。新しい表は、だれでも知っている番号（FIRST）で始まるので、変えるまで先に進ませない */
  const FIRST = '8020';
  const firstCode = () => [conn().code, read(BOSS, {}).code].includes(FIRST);
  /* つないだ番号が担当者用でもあれば、もう一度聞かずに、担当者の画面を開く */
  async function autoBoss() {
    const code = conn().code;
    try { const r = await call({ do: 'check', boss: code }); if (r.boss === true) write(BOSS, { code }); } catch (e) { /* 続けて、担当者用の番号を聞く */ }
  }
  /* 表のパスワードを変え、この端末の番号も入れ替える。wrote は、表に直接書いた後に確かめるとき */
  async function savePass(team, lead, wrote) {
    let error = null;
    if (!wrote) try { await call({ do: 'pass', boss: read(BOSS, {}).code, team, lead }); } catch (e) { error = e; }
    if (wrote || error) { // 返事だけ届かず、変わっていることもあるので、新しい番号で確かめる
      try { if (!(await call({ do: 'check', boss: lead }, team)).boss) throw new Error('担当者用のパスワードが、表と違います'); } catch (e) { throw error || e; }
    }
    if (!write(CONN, { code: team }) || !write(BOSS, { code: lead })) throw new Error(NOSAVE);
  }

  /* つなぎ先を変える。まだ届いていない記録があるときは、別の本部へ送ってしまわないように変えない */
  function moveTo(v) {
    const id = hqId(v);
    if (!id) return 'つなぎ先のURLではありません';
    if (id === place()) return '';
    if (busy || waiting()) return `まだ今の本部に届いていない記録が${waiting()}件あります。先に、電波のある所で送ってください`;
    if (!stampAll()) return NOSAVE; // これまでの記録に、今までの災害の印を付ける
    if (id === HOME_HQ) { try { localStorage.removeItem(PLACE); } catch (e) { return NOSAVE; } } else if (!write(PLACE, { id })) return NOSAVE;
    [CONN, BOSS, WHO].forEach(k => { try { localStorage.removeItem(k); } catch (e) { /* 消せないときはそのまま */ } });
    if (window.okArea) okArea.clear();
    syncPref();
    trouble = '';
    return '';
  }

  /* つなぎ先に、このアプリ用のプログラムが入っているか。パスワードはまだ送らない */
  async function probe(v) {
    const id = hqId(v);
    if (!id) return 'つなぎ先のURLではありません。「https://script.google.com/macros/s/」で始まり、「/exec」で終わるURLを貼ってください';
    try {
      const r = await post(id, { do: 'voice', test: 1 });
      return r.ready ? '' : r.error || 'このアプリ用のつなぎ先ではありません';
    } catch (e) { return '返事がありません。URLが正しいか、「アクセスできるユーザー」が「全員」になっているか、電波があるかを確かめてください'; }
  }

  window.okCloud = {
    /* 入力の画面と総括表の「今ここ」の帯に入れる、災害の名前 */
    badge() { const s = el('div'); s.id = 'ok-event'; setTimeout(strip, 0); s.hidden = !title(); return s; },
    TRIAL, otherOf, mine, title, HOME: HOME_HQ, saveSetup, savePass, firstCode, autoBoss, FIRST, moveTo, probe, hq: place, isHome, boss, bossJoin, bossOut, on, join, who, call, put, flush, box, waiting, sentOf, pull, hqBox, hqSummary, peopleBox, setMark,
    /* 班・名前を登録・変更したとき、消したときに、すぐ本部へ知らせる */
    hello() { areaLook = 0; tick(); },
    gone(id) { write(LEFT, [...new Set([...read(LEFT, []), id])].slice(-20)); this.hello(); },
    /* 印を付け直して、今の災害の記録にする */
    adopt(id) { const of = read(OF, {}); of[id] = [place(), title()]; return write(OF, of); },
    hide(id) { if (String(id).startsWith('cloud_')) write(HIDE, [...new Set([...read(HIDE, []), id.slice(6)])]); },
    hidden: () => read(HIDE, []).length,
    unhide() { write(HIDE, []); return pull(); }
  };

  /* 書き終わっていて、まだ一度も本部に届いていない記録の数 */
  function unsent() {
    const done = read(HOME, {}).checked || [];
    const sent = read(SENT, {});
    return read(SHEETS, []).filter(s => done.includes(s.id) && !sent[s.id] && mine(s.id)).length;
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
    const left = unsent();
    const pick = left && !isHome() ? el('fieldset') : null; // 前に書いた記録があるときは、今の災害のものかを答えてもらう
    if (pick) {
      pick.append(el('legend', `この端末に、書き終わって、まだ送っていない記録が${left}件あります。どちらですか？`));
      [['yes', 'この災害の記録なので、本部に送る'], ['no', '練習や、前の災害の記録なので、送らない']].forEach(([v, t]) => { const l = el('label'); const i = el('input'); i.type = 'radio'; i.name = 'ok-old'; i.value = v; l.append(i, t); pick.append(l); });
    }
    const { head, f, msg } = codeForm('cloud', 'パスワード（番号）', 'つながります', 'つなぐ', isHome() && TRIAL && !conn().bad, async code => {
      const old = pick && pick.querySelector('input:checked');
      if (pick && !old) return '前に書いた記録を送るかどうかを、選んでください';
      try {
        await call({ do: 'check' }, code);
        if (!write(CONN, { code })) return NOSAVE;
      } catch (x) {
        if (x.message !== 'つながりません') return x.message;
        if (!write(CONN, { code, wait: 1 })) return NOSAVE; // 圏外でも番号を覚えておき、つながったときに確かめる
      }
      if (old && old.value === 'no') {
        const done1 = read(HOME, {}).checked || [];
        stamp(read(SHEETS, []).map(s => s.id).filter(id => done1.includes(id)), ['-', '前の記録']);
      }
      done();
      return '';
    });
    if (pick) f.prepend(pick);
    if (conn().bad) msg.textContent = 'パスワードが違います。入れ直してください';
    if (!isHome()) d.append(el('p', '配られたQRコードの本部につなぎます。知らない人からもらったQRコードでは、つながないでください。'));
    d.append(...head,
      ...(left && !pick ? [el('p', `⚠️ この端末にある、書き終わった記録${left}件も、つなぐと自動で本部に届きます。本物の氏名や電話番号が入っていないか、先に「書いた記録」で確かめてください。`, 'ok-left')] : []), f,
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

  const places = () => { const a = window.okArea && okArea.get(); return a ? a.list.length : 0; };

  /* トップページ：つなぐ前は小さな1行、つないだ後は印を出す */
  function top(open) {
    const at = document.getElementById('cloud-top');
    if (!at) return;
    const tab = document.getElementById('cloud-tab');
    const face = () => { tab.setAttribute('aria-expanded', String(!at.hidden)); tab.replaceChildren('📡 ', el('i', '本部と'), el('i', 'つなぐ'), el('small', conn().bad ? '⚠️ パスワードが違います' : on() && (waiting() || unsent()) ? `まだ送っていない記録 ${waiting() || unsent()}件` : conn().wait ? '電波を待っています' : on() ? '✓ 接続中' : isHome() && TRIAL ? `今は ${TRIAL} でつながります` : 'パスワードを入れて使う')); tab.classList.toggle('on', on() && !conn().bad); };
    if (open !== undefined) at.hidden = !open;
    if (on() && (conn().bad || waiting() || unsent())) at.hidden = false; // 送れていないものがあるときは、開いて見せる
    tab.onclick = () => { at.hidden = !at.hidden; face(); };
    face();
    if (on() && !conn().bad) {
      const b = el('div', '', 'ok-cloud');
      const state = conn().wait || waiting() || busy;
      const left = !state && unsent(); // つなぐ前に書いた記録など。送る形にできるのは入力の画面だけなので、そちらを開く
      if (state || left) b.classList.add('wait');
      b.append(...(state ? box().childNodes : left ? [el('b', `📡 まだ本部に届いていない記録が${left}件あります`), button('今すぐ送る', () => { location.href = 'nyuryoku/?open=send'; })] : [el('b', '✓ 本部とつながっています')]), ...(places() ? [el('div', `🏠 本部が決めた避難所${places()}か所が入っています。`)] : []), el('div', '「この避難所は終わり」を押すと、記録が本部に届き、総括表に自動で入ります。記入者の氏名・連絡先と、避難所の連絡先も届き、パスワードを知っている人が見られます。患者さんの名前などは書かないでください。'),
        button('つなぐのをやめる', () => { if (!stampAll()) return; try { localStorage.removeItem(CONN); } catch (e) { /* 消せないときはそのまま */ } if (window.okArea) okArea.clear(); syncPref(); top(); paintName(); }));
      at.replaceChildren(b);
      return;
    }
    at.replaceChildren(join(() => { if (unsent() && !conn().wait) location.href = 'nyuryoku/?open=send'; else { top(true); paintName(); flush(); } })); // 前に書き終えた記録は、送る画面で送る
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
    .ok-people[hidden] { display: none; }
    .ok-people table { width: 100%; margin: 6px 0; border-collapse: collapse; font-size: 15px; }
    .ok-people th, .ok-people td { padding: 6px 7px; border: 1px solid #94a3b8; text-align: left; vertical-align: middle; overflow-wrap: anywhere; }
    .ok-people th { background: #e2e8f0; font-size: 14px; }
    .ok-people td small { display: block; color: #334155; font-size: 13px; }
    .ok-people td:nth-child(n+3) { white-space: nowrap; }
    .ok-people tr.yet td { background: #fffbeb; } .ok-people tr.yet td:last-child { color: #92400e; font-weight: 700; }
    .ok-who { margin: 6px 0; padding: 8px 10px; border-left: 4px solid #0369a1; background: #f1f5f9; overflow-wrap: anywhere; }
    .ok-only { margin-top: 18px; padding-top: 12px; border-top: 1px solid #94a3b8; }
    #ok-event { margin: 0 0 6px; padding: 4px 10px; border-radius: 6px; background: #0f172a; color: #ffffff; font-size: 15px; font-weight: 700; line-height: 1.5; overflow-wrap: anywhere; }
    #ok-event a { color: #ffffff; }
    #cloud-name { margin: 12px 0; padding: 10px 12px; border: 1px solid #94a3b8; border-radius: 12px; background: #ffffff; line-height: 1.6; overflow-wrap: anywhere; }
    #cloud-name .in { font-size: 15px; }
    #cloud-name.on { border: 2px solid #15803d; background: #f0fdf4; }
    #cloud-name b { display: block; font-size: 18px; }
    .ok-join fieldset { margin: 8px 0; padding: 8px 12px; border: 2px solid #b45309; border-radius: 10px; background: #fffbeb; }
    .ok-join legend { float: left; width: 100%; padding: 0; font-weight: 700; }
    .ok-join fieldset label { clear: both; }
    .ok-join fieldset label { display: flex; align-items: center; gap: 8px; min-height: 44px; }
    .ok-join fieldset input { flex: none; width: 22px; height: 22px; min-height: 0; margin: 0; }
    @media print { #ok-event { display: none; } }
    .ok-bad { font-weight: 700; color: #b91c1c; }
    .ok-live ul { margin: 4px 0 10px; padding-left: 1.2em; }`);
  document.head.append(css);

  const hq = /\/soukatsu\//.test(location.pathname);
  const input = /\/nyuryoku\//.test(location.pathname);
  /* 別の災害のQRコードを読んだとき。試験用の表につないでいるだけなら、そのまま替える。もう災害の本部とつないでいる端末でだけ、確かめる */
  function change(id) {
    const at = document.getElementById('cloud-top');
    if (!at || !id || id === place()) return false;
    const joined = on() && !(isHome() && (!title() || /試験/.test(title())));
    const error = joined ? '' : moveTo(id);
    if (!joined && !error) return false;
    const b = el('div', '', 'ok-cloud wait');
    b.id = 'cloud-other';
    const msg = el('div', error && `⚠️ ${error}。`, 'ok-bad');
    msg.setAttribute('role', 'alert');
    b.append(el('b', '⚠️ 別の災害のQRコードです。切り替えますか？'), el('div', `今は${title() ? `「${title()}」の本部` : isHome() ? '試験用の本部' : '別の本部'}とつながっています。切り替えると、これから書く記録は、新しい方に届きます。これまでの記録は、この端末に残り、新しい方には送りません。`), msg,
      button('切り替える', () => { const e = moveTo(id); if (e) msg.textContent = `⚠️ ${e}。`; else { top(true); paintName(); } }), button('今のままにする', () => top(true)));
    top(true); // 上のボタンの文字も出しておく
    at.replaceChildren(b);
    return true;
  }
  if (!change(guest)) top(invited);
  if (invited && !on() && document.getElementById('cloud-top')) window.addEventListener('load', () => document.getElementById('cloud-top').scrollIntoView({ block: 'start' })); // QRコードを読んだ人には、パスワードの欄を最初に見せる

  /* つないでいる災害の名前。トップページと、入力の画面・総括表のいちばん上に出す */
  function paintName() {
    strip();
    const at = document.getElementById('cloud-name');
    if (!at) return;
    at.hidden = false;
    if (!at.firstChild) at.append(el('div'), okMe.box); // 登録の欄は置いたままにして、書いている途中で作り直さない
    at.classList.toggle('on', !!title());
    at.firstChild.replaceChildren(...(title() ? [el('b', `🏷️ ${title()}`), el('div', 'この災害のJDATに参加しています。', 'in')] : []));
    if (!okMe.editing()) okMe.paint();
  }
  function strip() {
    const s = document.getElementById('ok-event');
    if (s) { s.hidden = !title(); s.textContent = `🏷️ ${title()}`; }
  }
  paintName();
  window.addEventListener('hashchange', () => { if (/^#(u=|join)/.test(location.hash) && document.getElementById('cloud-top')) location.reload(); }); // 開いたままQRコードを読んだとき
  /* 開いたときと、その後5分ごとに、本部が決めた避難所が変わっていないか確かめる */
  let areaLook = 0;
  function lookArea() {
    if (!window.okArea || conn().bad || Date.now() - areaLook < 300000) return;
    areaLook = Date.now();
    const state = () => JSON.stringify([places(), title()]);
    const old = state();
    call({ do: 'check' }).then(() => { if (state() !== old) { paint(); paintName(); } }, () => { areaLook = conn().bad ? areaLook : Date.now() - 240000; });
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
