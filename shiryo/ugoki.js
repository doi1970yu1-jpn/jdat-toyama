/* 当日の動き：メンバー用・リーダー用の確認表。直すときは LIST を書き換える（[印の名前, すること, 補足]）。
   もとは「歯科保健医療支援 アクションカード」（日本災害時公衆衛生歯科研究会 2026年8月改訂 Ver2.1）の集団・迅速アセスメント。文は監修前の案 */
(function () {
  const KEY = 'toyama_plus_saishi_2_1_ugoki_v1'; // 「データをすべて消去」で一緒に消える名前にしている
  const LIST = {
    m: [
      ['出発する前', [
        ['m1', '体調を確かめた', '悪いときは行かずに、リーダーへ連絡'],
        ['m2', '持ち物を確かめた', 'ビブス、名札、マスク、手指消毒剤、スマホと充電器、前回の資料'],
        ['m3', '天気と道路を確かめた', '暑い日は、熱中症の対策も'],
        ['m4', 'メンバーどうしの連絡方法を確かめた', '電話、メール、LINEなど']
      ]],
      ['地域本部で', [
        ['m5', '受付とあいさつをし、調整会議に出た', '地域本部は「保健医療福祉調整地域本部」のこと'],
        ['m6', '歯科チーム（JDAT）の会議で、行く避難所と役割、申し送りを確かめた']
      ]],
      ['避難所で', [
        ['m7', 'リーダーが責任者の許可をもらうまで待った'],
        ['m8', '手を消毒し、マスクを着けた', '避難所の感染対策の決まりを守る'],
        ['m9', 'あいさつをし、聞き取りの目的を伝えた', '個人の情報を守ることも伝える'],
        ['m10', '避難所の環境と、避難者の様子を見た', '掲示物、水、洗面所など'],
        ['m16', '応急の対応をし、ほかの職種にもつないだ', '必要なときだけ。パンフレットも渡す'],
        ['m11', 'その場で記入した', '分からない所は、空けずに「不明」', ['../nyuryoku/', '📝 アセスメント入力を開く']],
        ['m12', '書きもれがないか確かめ、リーダーに伝えた']
      ]],
      ['地域本部に戻ったら', [
        ['m13', '記録を集計し、総括表を作ってリーダーに渡した', '本部とつないであれば、集計は自動', ['../soukatsu/', '📊 総括表を開く']],
        ['m14', '次の日への申し送りを書いた'],
        ['m15', '用紙と物品を片付け、会議に出た']
      ]]
    ],
    l: [
      ['出発する前', [
        ['l1', '現地の歯科コーディネーターに、地元の歯科医師会の意向を確かめた'],
        ['l2', '全員の体調を確かめた', '悪い人がいたら、歯科コーディネーターと本部へ連絡'],
        ['l3', '持ち物と感染対策を、全員に確かめた', 'マスク、手指消毒、前回の記録'],
        ['l4', '天気と道路を確かめた'],
        ['l5', 'メンバーの連絡方法を決めた', '電話、メール、LINEなど']
      ]],
      ['地域本部で', [
        ['l6', '受付とあいさつをし、調整会議に出た', '地域本部は「保健医療福祉調整地域本部」のこと'],
        ['l7', '歯科チーム（JDAT）の会議をし、行く避難所と申し送りを伝えた'],
        ['l8', '担当を決めた', '聞き取り、記入、環境や掲示物の確認。情報が足りないときは、自分が本部に残って集めることも考える']
      ]],
      ['避難所で', [
        ['l9', '責任者にあいさつし、許可をもらった', '所属、名前、目的を伝える'],
        ['l10', '個人の情報を守ることを、メンバーに確かめた'],
        ['l11', '応急の対応は、歯科コーディネーターと相談した', '必要なときだけ'],
        ['l12', '記入もれがないか確かめた', '分からない所は、空けずに「不明」', ['../nyuryoku/', '📝 アセスメント入力を開く']],
        ['l13', '責任者に、結果のまとめを報告した'],
        ['l14', '忘れ物がないか確かめた']
      ]],
      ['地域本部に戻ったら', [
        ['l15', '記録の集計と総括表づくりを頼み、もれがないか確かめた', '本部とつないであれば、集計は自動。ほかの入力が必要なら、それも頼む', ['../soukatsu/', '📊 総括表を開く']],
        ['l16', '歯科コーディネーターに、総括表を渡して報告した'],
        ['l17', '歯科コーディネーターと、次の活動を決めた'],
        ['l18', '次の日への申し送りをまとめた'],
        ['l19', '用紙と物品を片付け、会議に出た']
      ]]
    ]
  };
  /* 福祉避難所・施設へ行くときに足すこと */
  const CARE = {
    m: [['c1', '接するときに気をつけることを、職員に聞いた'], ['c2', '介護している方を確かめた'], ['c3', '睡眠や排泄に困りごとがないか確かめた']],
    l: [['d1', '職員の被災と、出勤の状況を聞いた'], ['d2', 'ふだん連携している病院・歯科医院と、担当医の今の状況を聞いた']]
  };
  const $ = id => document.getElementById(id);
  const el = (tag, text, cls) => { const e = document.createElement(tag); if (text) e.textContent = text; if (cls) e.className = cls; return e; };
  const today = () => { const d = new Date(); return `${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()}`; };
  let s = { role: '', day: '', done: [], care: false };
  try { s = { ...s, ...JSON.parse(localStorage.getItem(KEY)) }; } catch (e) { /* 読めないときは初めから */ }
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (e) { /* 残せなくても使える */ } };
  const clear = () => { s.done = []; s.day = ''; save(); draw(); };

  function count() {
    const all = [...document.querySelectorAll('.i[data-id]')];
    const n = all.filter(b => s.done.includes(b.dataset.id)).length;
    $('foot').textContent = !s.role ? '自分の役割を選んでください' : n === all.length ? '全部終わりました。お疲れさまでした' : `${n} / ${all.length} 終わりました`;
    document.querySelectorAll('#list section').forEach(x => {
      const done = [...x.querySelectorAll('.i[data-id]')].every(b => s.done.includes(b.dataset.id));
      const h = x.querySelector('h2');
      h.classList.toggle('ok', done);
      h.textContent = `${done ? '✓ ' : ''}${x.dataset.name}`;
    });
    $('reset').hidden = !s.done.length;
  }

  function item([id, text, sub]) {
    const b = el('button', '', 'i');
    b.type = 'button';
    b.dataset.id = id;
    b.setAttribute('role', 'checkbox');
    b.setAttribute('aria-checked', String(s.done.includes(id)));
    const t = el('span', text);
    if (sub) t.append(el('small', sub));
    b.append(t);
    b.addEventListener('click', () => {
      const on = !s.done.includes(id);
      s.done = on ? [...s.done, id] : s.done.filter(x => x !== id);
      if (!s.day) s.day = today();
      b.setAttribute('aria-checked', String(on));
      save();
      count();
    });
    return b;
  }

  function draw() {
    document.querySelectorAll('[data-role]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.role === s.role)));
    const old = s.role && s.done.length && s.day !== today(); // 日をまたいだ活動もあるので、勝手には消さない
    $('old').hidden = !old;
    if (old) {
      const b = el('button', '今日の分を初めから', 'big');
      b.type = 'button';
      b.addEventListener('click', clear);
      $('old').replaceChildren(el('div', `${s.day} に付けた✓が残っています。`), b);
    }
    $('list').replaceChildren(...(LIST[s.role] || []).map(([name, rows]) => {
      const box = el('section');
      box.dataset.name = name;
      box.append(el('h2', name));
      rows.forEach(r => {
        box.append(item(r));
        if (r[3]) { const a = el('a', r[3][1], 'go'); a.href = r[3][0]; box.append(a); }
      });
      if (name === '避難所で') {
        const c = el('button', s.care ? '福祉避難所・施設の分をしまう' : '福祉避難所・施設へ行くときは、ここを押す（項目が増えます）', 'big');
        c.type = 'button';
        c.addEventListener('click', () => { const y = scrollY; s.care = !s.care; save(); draw(); scrollTo(0, y); });
        if (s.care) box.append(...CARE[s.role].map(item));
        box.append(c);
      }
      return box;
    }));
    count();
  }
  document.querySelectorAll('[data-role]').forEach(b => b.addEventListener('click', () => { s.role = b.dataset.role; save(); draw(); }));
  $('reset').addEventListener('click', () => { if (confirm('付けた✓を全部消します。よろしいですか？')) { clear(); $('list').scrollIntoView(); } });
  draw();
})();
