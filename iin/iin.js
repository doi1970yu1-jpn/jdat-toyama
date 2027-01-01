/* 追加（見本）：本部が、歯科医院の診療状況を確かめて直す画面。
   確かめ方は県によって違うので、ここでは決めない。入れた内容は、この端末の中だけに残し、どこへも送らない。直した内容は shika/mihon.js が読み、同じ端末の「探す」画面に出る */
(function () {
  const FIX = 'toyama_plus_saishi_2_1_iin_v1';
  const OLD = 24 * 3600000; // 探す画面（shika.js）と同じ
  const COLS = ['医院番号', '医院名', '病院歯科か', '市町村', '住所', '電話番号', '緯度', '経度', '診療状況', 'ひとこと', '確認日時', '確認方法', '普段の診療日'];
  const WORD = { full: '🟢 診療中', part: '🟡 一部だけ診療中', closed: '🔴 休診', '': '⚪ 未確認' };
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
  const need = c => !c.now || Date.now() - c.at > OLD;
  const time = t => { const d = new Date(t); return `${d.getMonth() + 1}/${d.getDate()} ${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const TABS = [['need', '確かめる', need], ['all', 'すべて', () => true]];
  let tab = 'need';
  let open = '';
  let just = ''; // 今直した医院。「確かめる」から消えたことを伝える

  function edit(c) {
    const box = el('div');
    let now = need(c) ? '' : c.now;
    const marks = el('div', '', 'ch');
    marks.setAttribute('role', 'group');
    marks.setAttribute('aria-label', '今の診療');
    const paint = () => marks.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === now)));
    ['full', 'part', 'closed'].forEach(k => { const b = button(WORD[k], () => { now = k; paint(); err.textContent = ''; }); b.dataset.k = k; marks.append(b); });
    const pick = (label, items, v) => { const l = el('label', label); const s = el('select'); items.forEach(([t, full]) => s.append(new Option(t, full))); s.value = v; l.append(s); return [l, s]; };
    const memoL = el('label', 'ひとこと（なくてもよい）');
    const memo = el('input');
    memo.type = 'text';
    memo.maxLength = 40;
    memo.placeholder = '例：急患だけ、午前だけ、断水のため';
    memo.value = need(c) ? '' : c.memo;
    memoL.append(memo);
    const [howL, how] = pick('確かめ方（なくてもよい）', [['書かない', '県歯科医師会が確認'], ['電話', '県歯科医師会が電話で確認'], ['医院からの返事', '医院から返事（フォーム・LINE・メールなど）'], ['郡市の歯科医師会から', '郡市の歯科医師会から連絡']], '県歯科医師会が確認');
    const err = el('p', '', 'msg');
    err.setAttribute('role', 'alert');
    paint();
    box.append(marks, memoL, howL, err, button('この内容で直す', () => {
      if (!now) { err.textContent = '⚠️ 今の診療を、上の3つから選んでください。'; return; }
      const all = fixes();
      all[c.no] = { now, memo: memo.value.trim(), at: Date.now(), how: how.value };
      if (!write(FIX, JSON.stringify(all))) { err.textContent = '⚠️ この端末に残せませんでした。'; return; }
      just = `✓ ${c.name}を「${WORD[now].slice(WORD[now].indexOf(' ') + 1)}」にしました。`;
      open = '';
      draw();
      $('sum').scrollIntoView({ block: 'center' });
    }, 'main'), button('やめる', () => { open = ''; draw(); }, 'sub'));
    return box;
  }
  function draw() {
    const all = okShikaData(36.695, 137.21, '（架空）');
    const left = all.filter(need).length;
    $('sum').textContent = `${just ? `${just}　` : ''}${left ? `まだ確かめていない医院が、あと${left}か所あります（全部で${all.length}か所）` : `全部の医院（${all.length}か所）を、24時間以内に確かめました`}`;
    $('tabs').replaceChildren(...TABS.map(([k, t, f]) => { const b = button(`${t} ${all.filter(f).length}`, () => { tab = k; open = ''; just = ''; draw(); }); b.setAttribute('aria-pressed', String(k === tab)); return b; }));
    $('list').replaceChildren(...all.filter(TABS.find(x => x[0] === tab)[2]).map(c => {
      const d = el('div', '', `c ${need(c) ? '' : c.now}`);
      d.append(el('b', c.name), el('p', !c.now ? WORD[''] : need(c) ? `⚠️ 情報が古い（${time(c.at)}は「${WORD[c.now].slice(3).trim()}」）` : `${WORD[c.now]}${c.memo ? `　${c.memo}` : ''}`), el('p', `電話 ${c.tel}　${c.now && !need(c) ? `${time(c.at)}　${c.how}` : ''}`, 'sm'));
      if (open === c.no) d.append(edit(c));
      else { const b = button(need(c) ? '分かったことを入れる' : '直す', () => { open = c.no; just = ''; draw(); document.querySelector('.ch button').focus({ preventScroll: true }); }); b.setAttribute('aria-label', `${c.name}：${b.textContent}`); d.append(b); }
      return d;
    }));
    $('reset').hidden = !Object.keys(fixes()).length;
  }
  $('reset').onclick = () => { write(FIX, ''); just = ''; open = ''; draw(); };
  draw();
})();
