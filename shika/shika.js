/* 追加（見本）：診療中の歯科医院を探す。トップページのボタン（shika/）と、アセスメントの「近くに、かかれる歯科はありますか？」の両方から、同じ画面を開く。
   選んだ場所や位置情報は、保存も送信もしない。アセスメントの答えは、ここでは書き換えない */
(function () {
  const OLD = 24 * 3600000;
  /* 情報が古いか。再開した医院（full）と、全壊・半壊などで当分休む医院（long）は、日がたっても古いとしない。
     直れば再開する医院（part・closed）は、24時間で古いとする。again は、大きな余震などで、本部が全部を確かめ直すことにした時刻 */
  const stale = c => !!c.now && (c.at < (c.again || 0) || (['part', 'closed'].includes(c.now) && Date.now() - c.at > OLD));
  const STATE = {
    full: ['🟢', '診療中', 'g'], part: ['🟡', '一部だけ診療中', 'y'], closed: ['🔴', '休診', 'r'], long: ['⚫', '当分休診', 'r'], none: ['⚪', '未確認', 'n'], old: ['⚠️', '情報が古い', 'n']
  };
  const el = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; if (className) e.className = className; return e; };
  const button = (text, run, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = run; return b; };
  const shelters = () => window.JDAT_SHELTERS || { munis: [], rows: [] };
  const list = () => (window.okArea && okArea.data()) || shelters();
  const stateOf = c => (!c.now ? 'none' : stale(c) ? 'old' : c.now);

  function far(a, b) {
    const R = Math.PI / 180;
    const h = Math.sin((b.lat - a.lat) * R / 2) ** 2 + Math.cos(a.lat * R) * Math.cos(b.lat * R) * Math.sin((b.lon - a.lon) * R / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(h));
  }
  const kmText = d => (d < 1 ? `約${Math.round(d * 100) * 10}m` : `約${d.toFixed(1)}km`);
  function when(t) {
    const d = new Date(t);
    const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const ago = Math.round((day(new Date()) - day(d)) / 86400000);
    return `${ago === 0 ? '今日' : ago === 1 ? '昨日' : `${d.getMonth() + 1}月${d.getDate()}日`} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  }

  /* 避難所の名前から場所を決める。位置が分からない避難所（手で書いた名前など）は null */
  function placeOf(name, muni) {
    const d = shelters();
    const r = d.rows.find(x => x[3] !== null && okArea.same([x[1], d.munis[x[0]]], [name, muni]));
    return r ? { label: r[1], muni: d.munis[r[0]], lat: r[3], lon: r[4] } : null;
  }

  function card(c, from) {
    const key = stateOf(c);
    const [mark, word, color] = STATE[key];
    const box = el('li', '', `sk-c sk-${color}`);
    const head = el('div', '', 'sk-h');
    head.append(el('b', c.name), el('span', kmText(far(from, c)), 'sk-km'));
    const now = el('p', '', 'sk-now');
    now.append(el('span', mark), ` ${word}`);
    if (key !== 'old' && c.memo) now.append(el('small', `　${c.memo}`));
    box.append(head, now);
    if (key === 'none') box.append(el('p', 'まだ返事がありません。休診とは限りません。', 'sk-s'));
    else if (key === 'old') box.append(el('p', `${when(c.at)}には「${STATE[c.now][1]}」でした。今の状況は、確かめてください。`, 'sk-s'));
    else box.append(el('p', `${when(c.at)}　${c.how}`, 'sk-s'));
    const more = el('details');
    more.append(el('summary', '住所・電話・普段の診療日'));
    [['住所', `${c.muni}　${c.addr}`], ['電話', c.tel], ['普段の診療', c.usual]].forEach(([k, v]) => { const p = el('p', '', 'sk-d'); p.append(el('b', k), v); more.append(p); });
    box.append(more);
    return box;
  }

  const SHOW = [['all', 'すべて', () => true], ['open', '診療中', c => ['full', 'part'].includes(stateOf(c))], ['hosp', '病院歯科', c => c.hosp]];

  /* host に画面を作る。from：初めに探す場所（なければ、選ぶ所から始める） */
  function draw(host, from) {
    let show = 'all';
    let busy = 0;
    const msg = el('p', '', 'sk-msg');
    msg.setAttribute('aria-live', 'polite');
    const out = el('div');
    const pick = el('details', '', 'sk-pick');
    const sum = el('summary');
    const near = button('📍 今いる場所の近くを探す', () => {
      if (!navigator.geolocation) { msg.textContent = 'この端末では位置情報を使えません。市町村と避難所で選んでください。'; return; }
      const mine = ++busy;
      near.disabled = true;
      msg.textContent = '今いる場所を調べています…';
      navigator.geolocation.getCurrentPosition(p => {
        near.disabled = false;
        if (mine !== busy) return; // 待つ間に、ほかの場所を選んだ
        msg.textContent = '';
        set({ label: '今いる場所', muni: '', lat: p.coords.latitude, lon: p.coords.longitude });
      }, e => {
        near.disabled = false;
        if (mine !== busy) return;
        msg.textContent = e.code === 1 ? '位置情報が許可されていません。スマホの設定で許可するか、市町村と避難所で選んでください。' : '今いる場所が分かりませんでした。屋外で試すか、市町村と避難所で選んでください。';
      }, { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
    }, 'sk-btn');
    const choose = text => { const l = el('label', text); const s = el('select'); l.append(s); return [l, s]; };
    const [ml, muni] = choose('市町村');
    const [pl, place] = choose('避難所');
    const fill = (s, first, items) => s.replaceChildren(...[['', first], ...items].map(([v, t]) => { const o = el('option', t); o.value = v; return o; }));
    const places = () => list().rows.map((r, i) => [i, r]).filter(([, r]) => r[3] !== null && list().munis[r[0]] === muni.value);
    fill(muni, '選んでください', list().munis.filter((m, i) => list().rows.some(r => r[0] === i && r[3] !== null)).map(m => [m, m]));
    fill(place, '先に市町村を選んでください', []);
    place.disabled = true;
    muni.onchange = () => {
      place.disabled = !muni.value;
      fill(place, muni.value ? '選んでください' : '先に市町村を選んでください', muni.value ? places().map(([i, r]) => [i, r[1]]) : []);
    };
    place.onchange = () => {
      if (place.value === '') return;
      busy += 1;
      msg.textContent = '';
      const r = list().rows[Number(place.value)];
      set({ label: r[1], muni: muni.value, lat: r[3], lon: r[4] });
    };
    pick.append(sum, near, el('p', 'または、避難所を選ぶ', 'sk-s'), ml, pl, msg);

    function set(f) { from = f; pick.open = false; render(); pick.scrollIntoView({ block: 'nearest' }); }

    function render() {
      sum.textContent = from ? '探す場所を変える' : 'どこの近くを探しますか？';
      if (!from) { pick.open = true; out.replaceChildren(); return; }
      const all = okShikaData(from.lat, from.lon, from.muni).sort((a, b) => far(from, a) - far(from, b));
      const title = el('h2', `${from.label}の近くの歯科医院`);
      const tabs = el('div', '', 'sk-tabs');
      tabs.setAttribute('role', 'group');
      tabs.setAttribute('aria-label', '出す歯科医院');
      SHOW.forEach(([k, t, test]) => {
        const b = button(`${t} ${all.filter(test).length}`, () => { show = k; render(); out.querySelector('[aria-pressed="true"]').focus({ preventScroll: true }); });
        b.setAttribute('aria-pressed', String(k === show));
        tabs.append(b);
      });
      const hits = all.filter(SHOW.find(x => x[0] === show)[2]);
      const ul = el('ul', '', 'sk-list');
      ul.append(...hits.map(c => card(c, from)));
      out.replaceChildren(title, tabs, el('p', '近い順です（直線の距離）。行く前に、電話で確かめてください。', 'sk-s'), ul);
      if (!hits.length) out.append(el('p', '当てはまる歯科医院はありません。「すべて」を押すと、未確認の医院も見られます。'));
    }

    host.classList.add('sk');
    if (okShikaData.sample) {
      const note = el('p', '見本です。歯科医院も診療状況も、すべて架空です。', 'sk-try');
      note.append(el('small', '実際は、県歯科医師会が確かめた診療状況が出るようになります。内容は、Web上でリアルタイムに修正できます。'));
      host.append(note);
    }
    host.append(out, pick);
    render();
  }

  /* アセスメントの質問の上に開く。閉じると、元の質問のまま */
  function open(name, muni) {
    const d = el('dialog', '', 'ok-dialog ok-wide');
    d.id = 'shika-dialog';
    d.setAttribute('aria-label', '近くの歯科医院');
    const body = el('div');
    const known = placeOf(name, muni);
    if (name && !known) body.append(el('p', `「${name}」は、位置が分かりません。今いる場所か、近くの避難所を選んでください。`, 'sk-s'));
    draw(body, known);
    const foot = el('div', '', 'sk-foot');
    foot.append(button('← 質問に戻る', () => d.close(), 'sk-btn main'));
    d.append(body, foot);
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    d.scrollTop = 0;
  }

  const css = el('style', `.sk h2{margin:10px 0 8px;font-size:19px;line-height:1.4;color:#0b4f7d}.sk p{margin:6px 0}.sk-s{color:#334155;font-size:14px;line-height:1.6}
.sk-try{padding:8px 12px;border-left:4px solid #d97706;border-radius:4px;background:#fffbeb;color:#78350f;font-size:15px;font-weight:700}
.sk-try small{display:block;font-size:14px;font-weight:400;line-height:1.5}
.sk-tabs{display:flex;flex-wrap:wrap;gap:6px}.sk-tabs button{flex:1 1 auto;min-height:46px;padding:4px 5px;border:1.5px solid #64748b;border-radius:23px;background:#fff;color:#0f172a;font:inherit;font-size:14px;font-weight:700;cursor:pointer}.sk-tabs button[aria-pressed=true]{border-color:#0369a1;background:#0369a1;color:#fff}
ul.sk-list{margin:8px 0;padding:0;list-style:none}.sk-c{margin:0 0 10px;padding:10px 12px;border:1px solid #94a3b8;border-left:8px solid #64748b;border-radius:10px;background:#fff;color:#0f172a}.sk-g{border-left-color:#15803d;background:#f0fdf4}.sk-y{border-left-color:#ca8a04;background:#fefce8}.sk-r{border-left-color:#b91c1c;background:#fef2f2}
.sk-h{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 10px}.sk-h b{font-size:17px}.sk-km{font-weight:700;color:#0b4f7d}.sk .sk-now{margin:2px 0;font-size:17px;font-weight:700}.sk-now small{font-size:15px;font-weight:400}.sk-c .sk-s{margin:0}
.sk summary{min-height:40px;padding:8px 0;box-sizing:border-box;cursor:pointer;font-weight:700;color:#0b4f7d}.sk-c summary{font-size:15px;font-weight:400;text-decoration:underline}.sk .sk-d{margin:2px 0}.sk-d b{display:inline-block;min-width:6em}
.sk-pick{margin:12px 0;padding:4px 14px 10px;border:1.5px solid #0369a1;border-radius:12px;background:#fff}.sk label{display:block;margin:8px 0;font-weight:700}.sk select{display:block;box-sizing:border-box;width:100%;min-height:48px;margin-top:4px;padding:8px;border:1px solid #64748b;border-radius:8px;background:#fff;color:#0f172a;font:inherit;font-size:16px}
.sk-btn{display:block;box-sizing:border-box;width:100%;min-height:50px;padding:8px 12px;border:1.5px solid #0369a1;border-radius:10px;background:#fff;color:#0b4f7d;font:inherit;font-size:17px;font-weight:700;cursor:pointer}.sk-btn.main{background:#0369a1;color:#fff}.sk-btn:disabled{opacity:.6}.sk-msg{color:#78350f;font-weight:700}.sk-msg:empty{display:none}
.sk button:focus-visible,.sk summary:focus-visible,.sk select:focus-visible,.sk-btn:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
.sk-foot{position:sticky;bottom:-16px;margin:0 -16px -16px;padding:8px 16px 12px;border-top:1px solid #cbd5e1;background:#fff}#shika-dialog{padding:16px}`);
  document.head.append(css);
  window.okShika = { draw, open, placeOf, stale };
})();
