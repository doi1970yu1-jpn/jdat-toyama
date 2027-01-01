/* 追加（見本）：本部が、歯科医院の診療状況を確かめて直す画面。
   確かめ方は県によって違うので、ここでは決めない。入れた内容は、この端末の中だけに残し、どこへも送らない。直した内容は shika/mihon.js が読み、同じ端末の「探す」画面に出る */
(function () {
  const FIX = 'toyama_plus_saishi_2_1_iin_v1';
  const COLS = ['医院番号', '医院名', '病院歯科か', '市町村', '住所', '電話番号', '緯度', '経度', '診療状況', 'ひとこと', '確認日時', '確認方法', '普段の診療日'];
  const WORD = { full: '🟢 診療中', part: '🟡 一部だけ診療中', closed: '🔴 休診', long: '⚫ 当分休診', '': '⚪ 未確認' };
  const NOTE = { full: 'いつもどおり。再開した医院も', part: '急患だけ、午前だけ など', closed: '断水・停電・一部の損害など。直れば再開', long: '全壊・半壊など' };
  const $ = id => document.getElementById(id);
  const el = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; if (className) e.className = className; return e; };
  const button = (text, run, className = '') => { const b = el('button', text, className); b.type = 'button'; b.onclick = run; return b; };
  const read = k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } };
  const write = (k, v) => { try { if (v) localStorage.setItem(k, v); else localStorage.removeItem(k); return true; } catch (e) { return false; } };
  const copy = async (text, msg, done) => { try { await navigator.clipboard.writeText(text); $(msg).textContent = done; } catch (e) { $(msg).textContent = '⚠️ コピーできませんでした。文を長押しして、コピーしてください。'; } };

  /* ===== 1. 名簿の見出し ===== */
  $('cols').textContent = COLS.join('、');
  $('cols-copy').onclick = () => copy(COLS.join('\t'), 'cols-msg', '✓ コピーしました。新しい表の左上に貼ってください。');

  /* ===== 3. 分かったことを入れる・直す ===== */
  const fixes = () => { try { return JSON.parse(read(FIX)) || {}; } catch (e) { return {}; } };
  /* 毎日確かめるのは、まだ分からない医院と、直れば再開する医院（一部だけ・休診）だけ。再開した医院と当分休診の医院は、連絡があったときに直す */
  const today = t => new Date(t).toDateString() === new Date().toDateString();
  const WAIT = ['part', 'closed'];
  const need = c => !c.now || okShika.stale(c) || (WAIT.includes(c.now) && !today(c.at));
  const time = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const date = () => { const d = new Date(); return `${d.getMonth() + 1}/${d.getDate()}`; };
  const TABS = [['need', '今日確かめる', need], ['all', 'すべて', () => true]];
  let tab = 'need';
  let open = '';
  let just = ''; // 今直した医院。「今日確かめる」から消えたことを伝える

  const name = k => WORD[k].slice(WORD[k].indexOf(' ') + 1);
  function put(c, now, memo, how, done) {
    const all = fixes();
    all[c.no] = { now, memo, at: Date.now(), how };
    just = write(FIX, JSON.stringify(all)) ? done : '⚠️ この端末に残せませんでした。';
    open = '';
    draw();
    $('sum').scrollIntoView({ block: 'center' });
  }

  function edit(c) {
    const box = el('div');
    let now = c.now;
    const marks = el('div', '', 'ch');
    marks.setAttribute('role', 'group');
    marks.setAttribute('aria-label', '今の診療');
    const paint = () => marks.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === now)));
    ['full', 'part', 'closed', 'long'].forEach(k => { const b = button(WORD[k], () => { now = k; paint(); err.textContent = ''; }); b.append(el('small', NOTE[k])); b.dataset.k = k; marks.append(b); });
    const pick = (label, items, v) => { const l = el('label', label); const s = el('select'); items.forEach(([t, full]) => s.append(new Option(t, full))); s.value = v; l.append(s); return [l, s]; };
    const memoL = el('label', 'ひとこと（なくてもよい）');
    const memo = el('input');
    memo.type = 'text';
    memo.maxLength = 40;
    memo.placeholder = '例：急患だけ、午前だけ、断水のため';
    memo.value = c.memo;
    memoL.append(memo);
    const [howL, how] = pick('確かめ方（なくてもよい）', [['書かない', '県歯科医師会が確認'], ['電話', '県歯科医師会が電話で確認'], ['医院からの返事', '医院から返事（フォーム・LINE・メールなど）'], ['郡市の歯科医師会から', '郡市の歯科医師会から連絡']], '県歯科医師会が確認');
    const err = el('p', '', 'msg');
    err.setAttribute('role', 'alert');
    paint();
    box.append(marks, memoL, howL, err, button('この内容で直す', () => {
      if (!now) { err.textContent = '⚠️ 今の診療を、上の4つから選んでください。'; return; }
      put(c, now, memo.value.trim(), how.value, `✓ ${c.name}を「${name(now)}」にしました。`);
    }, 'main'), button('やめる', () => { open = ''; draw(); }, 'sub'));
    return box;
  }
  function draw() {
    const all = okShikaData(36.695, 137.21, '（架空）');
    const left = all.filter(need).length;
    $('sum').textContent = `${just ? `${just}　` : ''}${left ? `今日（${date()}）確かめる医院が、あと${left}か所あります（全部で${all.length}か所）` : `今日（${date()}）確かめる医院は、もうありません`}`;
    $('tabs').replaceChildren(...TABS.map(([k, t, f]) => { const b = button(`${t} ${all.filter(f).length}`, () => { tab = k; open = ''; just = ''; draw(); }); b.setAttribute('aria-pressed', String(k === tab)); return b; }));
    $('list').replaceChildren(...all.filter(TABS.find(x => x[0] === tab)[2]).map(c => {
      const d = el('div', '', `c ${need(c) ? '' : c.now}`);
      d.append(el('b', c.name), el('p', !c.now ? WORD[''] : need(c) ? `前は ${WORD[c.now]}${c.memo ? `　${c.memo}` : ''}（${time(c.at)}）` : `${WORD[c.now]}${c.memo ? `　${c.memo}` : ''}`), el('p', `電話 ${c.tel}　${c.now && !need(c) ? `${time(c.at)}　${c.how}` : ''}`, 'sm'));
      if (open === c.no) d.append(edit(c));
      else {
        if (c.now && need(c)) { const s = button('✓ 今日も変わりなし', () => put(c, c.now, c.memo, '県歯科医師会が確認', `✓ ${c.name}は「${name(c.now)}」のまま、今日の日付にしました。`), 'main'); s.setAttribute('aria-label', `${c.name}：今日も変わりなし`); d.append(s); }
        if (WAIT.includes(c.now)) { const r = button('🟢 診療を再開した', () => put(c, 'full', '', '県歯科医師会が確認', `✓ ${c.name}を「診療中」にしました。次の日からは、確かめなくて大丈夫です。`)); r.setAttribute('aria-label', `${c.name}：診療を再開した`); d.append(r); }
        const b = button(!c.now ? '分かったことを入れる' : need(c) ? 'ほかに変わった' : '直す', () => { open = c.no; just = ''; draw(); document.querySelector('.ch button').focus({ preventScroll: true }); }); b.setAttribute('aria-label', `${c.name}：${b.textContent}`); d.append(b);
      }
      return d;
    }));
    $('reset').hidden = !Object.keys(fixes()).length;
  }
  $('again').onclick = () => {
    if (!confirm('診療中と当分休診の医院も、全部「今日確かめる」に戻します。\n各班の画面では、確かめ直すまで「情報が古い」と出ます。よろしいですか？')) return;
    just = write(FIX, JSON.stringify({ ...fixes(), again: Date.now() })) ? '✓ 全部の医院を、確かめ直す一覧に戻しました。' : '⚠️ この端末に残せませんでした。';
    open = '';
    tab = 'need';
    draw();
    $('sum').scrollIntoView({ block: 'center' });
  };
  $('reset').onclick = () => { write(FIX, ''); just = ''; open = ''; draw(); };
  draw();
})();
