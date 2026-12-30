/* 追加：総括表の「かんたん」モード。取り込みから報告・保存までを、1画面に1つずつ案内する。
   数え方・用紙・CSV・報告文は index.html の元の機能をそのまま使う。説明の文は案（監修前）。
   練習は架空の記録を使う。始めるときに今の内容を控え、終わったら元に戻す */
(function () {
  const PRACTICE_KEY = 'toyama_plus_saishi_2_2_2_3_practice_v1'; // 「データをすべて消去」で一緒に消える名前にしている
  const STEPS = ['記録を取り込む', '中身を確かめる', '集計を見る', '本部に報告する', '用紙を出す・残す'];
  const EVALS = { eval_1: '歯科にかかれるか', eval_2: '水と場所', eval_3: '歯みがきの用具', eval_4: '歯みがき・介助', eval_5: '痛み・入れ歯・食事' };
  const PAGES = [
    { s: 0, k: 'import', t: '各班から届いた記録を選びます', help: [['何を選ぶ', '各班が送ってきたCSVファイルです。名前は「JDAT富山_…_災歯2-1まとめ….csv」のようになっています。'], ['迷ったら', '同じファイルを2回選んでも、二重には入りません。いくつでも一度に選べます。']] },
    { s: 1, k: 'list', t: '行った避難所は、全部そろっていますか？', help: [['すること', '各班の予定と見比べて、届いていない避難所がないか確かめます。'], ['足りないとき', '「戻る」を押して、ファイルを追加します。']] },
    { s: 1, k: 'check', t: '気になる所を確かめます', help: [['すること', '人数の書きもれや、多すぎる人数などを、自動で探しました。記録を書いた班に聞いて、分かれば入れてください。'], ['分からないとき', 'そのままでも進めます。空の人数は、足し算に入りません。']] },
    { s: 1, k: 'period', t: '市町村と期間は、これでよいですか？', help: [['迷ったら', '取り込んだ記録から自動で入っています。違うときだけ直してください。']] },
    { s: 1, k: 'author', t: 'この総括表をまとめた人はだれですか？', help: [['気をつけて', '記録の1件目の記入者の名前が、自動で入ることがあります。まとめた方の名前に直してください。']] },
    { s: 2, k: 'people', t: '人数を見ます', help: [['見かた', '同じ避難所を何度も調べたときは、いちばん新しい記録だけを足しています。']] },
    { s: 2, k: 'items', t: 'どんな困りごとが多いですか？', help: [['見かた', '×は大いに問題がある所、△はやや問題がある所です。数字は避難所の数です。'], ['考えること', '×の多い項目は、県全体で物や人の手配が必要かもしれません。']] },
    { s: 2, k: 'priority', t: '困りごとの多い避難所はどこですか？', help: [['並び方', '×の多い順、次に△の多い順、同じなら人数の多い順です。'], ['気をつけて', '並び順は目安です。どこへ先に行くかは、本部で相談して決めてください。']] },
    { s: 3, k: 'report', t: '本部への報告文を確かめます', help: [['すること', '集計から自動で作った文です。下の欄で書き直せます。よければコピーか保存をして、本部が決めた方法で渡します。'], ['気をつけて', '個人のLINEでは送らないでください。']] },
    { s: 4, k: 'paper', t: '用紙やD24Hへの転記は必要ですか？', help: [['迷ったら', '本部から頼まれていなければ、このまま「次へ」でかまいません。']] },
    { s: 4, k: 'save', t: '名前を付けて残しますか？', help: [['迷ったら', '今の内容は、この端末に自動で残っています。「第1回」「第2回」と分けて残したいときに使います。']] }
  ];

  const el = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; e.className = className; return e; };
  const button = (text, onClick, className) => { const b = el('button', text, className); b.type = 'button'; b.addEventListener('click', onClick); return b; };
  const digits = v => toHalfWidthDigits(v).replace(/\D/g, '');
  const people = n => `${n.toLocaleString()}人`;
  const filled = v => !!String(v || '').trim();
  const isPractice = () => { try { return !!localStorage.getItem(PRACTICE_KEY); } catch (e) { return false; } };

  const cloud = () => okCloud.on() && !isPractice(); // 記録は自動で本部に届いている。「本部に報告する」と書くと、まだ送っていないように見える
  const stepName = i => (i === 3 && cloud() ? '調整本部に伝える報告文' : STEPS[i]);
  let at = 0;
  let ctx = null; // home.js から受け取る { body, show, readState, writeState, signature, filterBox, chooseCsv, printSheet, editTable, sizeBox, renderHere }
  let report = { key: '', text: '' }; // 書き直した報告文。集計が変わったら作り直す
  let savedName = '';

  function setCell(sheet, row, col, value) {
    const e = document.querySelector(`[data-sheet="${sheet}"][data-row="${row}"][data-col="${col}"]`);
    if (e && e.value !== value) { e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); }
  }

  function setMeta(key, value) {
    const e = document.querySelector(`[data-meta="${key}"]`);
    e.value = value;
    e.dispatchEvent(new Event('input', { bubbles: true }));
  }

  const COLS = { evacuee_total: 'evacuee_count', bd_a_num: 'hr_a', bd_b_num: 'hr_b', bd_c_num: 'hr_c', bd_d_num: 'hr_d', q16_num: 'q16', q18_num: 'q18', q20_num: 'q20' };

  function putNumber(row, col, value) {
    setCell('2-2', row, col, value);
    if (col.startsWith('hr_')) { // 災歯2-3では、内訳が1つの欄にまとまっている
      const r = collectSummaryState().rows22[row] || {};
      const rec = {};
      ['a', 'b', 'c', 'd'].forEach(k => { const v = r[`hr_${k}`] || ''; rec[`bd_${k}_num`] = v === '不明' ? '' : v; rec[`bd_${k}_unit`] = v === '不明' ? v : /%/.test(v) ? '%' : '人'; });
      setCell('2-3', row, 'high_risk', formatCombinedHighRisk23(rec));
    }
    if (col === 'evacuee_count') setCell('2-3', row, col, value ? `${value}人` : '');
  }

  /* 直した人数を覚えておき、記録を追加して表が作り直されたときに入れ直す（取り込んだ記録そのものは変えない） */
  function fixNumber(row, name, col, value) {
    putNumber(row, col, value);
    const rec = getFilteredCsvRecords()[row - 1];
    if (!rec || String(rec.shelter_name).replace(/\s+/g, ' ').trim() !== name) return;
    const fixes = ctx.readState().fixes || {};
    fixes[rec.id] = { ...fixes[rec.id], [col]: value };
    ctx.writeState({ fixes });
    okCloud.setMark(); // この直しは覚えておいて入れ直せるので、自動の取り込みを止めない
  }

  function applyFixes() {
    const fixes = ctx.readState().fixes;
    if (fixes) getFilteredCsvRecords().forEach((rec, i) => Object.entries(fixes[rec.id] || {}).forEach(([col, v]) => { if (v) putNumber(i + 1, col, v); }));
  }

  /* その行の、おかしい人数の知らせ（kensa.js）。人数が「約」なら、名簿ではなくそのとき居た人数 */
  function oddNumbers(row) {
    const { rows22, rows23 } = collectSummaryState();
    const a = rows22[row] || {};
    const b = rows23[row] || {};
    const n = String(a.evacuee_count || b.evacuee_count || '');
    const v = { [n.startsWith('約') ? 'present_count' : 'evacuee_total']: n };
    Object.entries(COLS).forEach(([k, col]) => { if (k !== 'evacuee_total') v[k] = a[col]; });
    const place = [a.shelter_name || b.shelter_name, a.eval_md || b.eval_md].join(' ');
    return okNumbers.open(place, v).map(i => ({ ...i, place, values: v }));
  }

  /* 集計に使う行のうち、人数や評価が抜けている所と、人数がおかしい所 */
  function findGaps() {
    const { rows22, rows23 } = collectSummaryState();
    const st = computeSummaryStats();
    const older = new Set(st.olderRows.map(o => o.rowNo));
    const rows = [...new Set([...Object.keys(rows22), ...Object.keys(rows23)])].map(Number).sort((a, b) => a - b).filter(r => !older.has(r));
    const gaps = [];
    rows.forEach(r => {
      const a = rows22[r] || {};
      const b = rows23[r] || {};
      const name = (b.shelter_name || a.shelter_name || '').replace(/\s+/g, ' ').trim();
      const add = (text, col) => gaps.push({ row: r, name, title: name || `${r}行目（避難所の名前がありません）`, text, col });
      if (!name) add('避難所の名前がありません。どこの記録か、班に聞いてください。');
      const n = String(a.evacuee_count || b.evacuee_count || '');
      if (!/\d/.test(toHalfWidthDigits(n))) add('避難している方の人数がありません。', 'evacuee_count');
      else if (n.startsWith('約')) add(`名簿の人数がないので、そのとき居た人数（${n}人）で数えています。`, 'evacuee_count');
      [['q15', 'q16', '痛みのある方'], ['q17', 'q18', '入れ歯をなくした・壊れた方'], ['q19', 'q20', '食べにくい・飲み込みにくい方']].forEach(([q, num, label]) => {
        if (a[q] === 'a' && !filled(a[num])) add(`${label}が「ある」ですが、人数がありません。`, num);
      });
      oddNumbers(r).forEach(i => gaps.push({ row: r, name, title: name || `${r}行目`, text: i.text, odd: i }));
      const none = Object.keys(EVALS).filter(k => !filled(b[k]));
      if (none.length) add(`評価（◎〜－）がない項目：${none.map(k => EVALS[k]).join('、')}`);
    });
    st.unsureRows.forEach(o => gaps.push({ row: o.rowNo, name: o.name, title: o.name || `${o.rowNo}行目`, text: `同じ避難所の記録がいくつかあり、どれが新しいか決めにくくなっています。${o.rowNo}行目を新しいものとして数えています。評価した日を班に聞いてください。` }));
    const flags = flaggedRows().map(x => ({ row: x.row, name: x.name, title: x.name, flag: true, text: `⚠️ 現場の班が「（要チェック　問題あり）」の印を付けています${x.md ? `（${x.md}の記録）` : ''}。書けない事情があるかもしれません。班に直接、聞いてください。` }));
    return [...flags, ...gaps.sort((x, y) => !!y.odd - !!x.odd)];
  }

  /* おかしい人数の1件。直すと、その場で調べ直す */
  function oddCard(g) {
    const c = card(g.title);
    c.style.marginTop = '10px';
    const box = el('div');
    box.setAttribute('role', 'status');
    const accept = button('この数で合っている', () => { okNumbers.accept(g.odd.place, g.odd); done('✓ 合っていると確かめました'); }, 'hm-plain');
    const done = text => { box.className = 'ez-ok'; box.textContent = text; accept.hidden = true; };
    const look = () => {
      const left = oddNumbers(g.row).filter(i => i.key === g.odd.key || i.keys.some(k => g.odd.keys.includes(k)));
      if (!left.length) { done('✓ 直りました'); return; }
      g.odd = left[0];
      box.className = `ez-alert${g.odd.level === 'bad' ? ' bad' : ''}`;
      box.textContent = `⚠️ ${g.odd.text}`;
      accept.hidden = g.odd.level === 'bad';
    };
    c.append(box);
    const total = 'present_count' in g.odd.values ? 'present_count' : 'evacuee_total';
    [...new Set([total, ...g.odd.keys])].forEach(k => {
      const col = COLS[k] || 'evacuee_count';
      const old = String(g.odd.values[k] || '');
      const unit = /[%％]/.test(old) ? '%' : '';
      c.append(input(`${okNumbers.labels[k]}（${unit || '人'}）`, digits(old), v => { fixNumber(g.row, g.name, col, v && `${k === 'present_count' ? '約' : ''}${v}${unit}`); look(); }, true));
    });
    c.append(accept);
    look();
    return c;
  }

  function input(label, value, onInput, num) {
    const wrap = el('label', label);
    const i = el('input');
    i.type = 'text';
    i.value = value || '';
    if (num) i.inputMode = 'numeric';
    i.addEventListener('input', () => onInput(num ? digits(i.value) : i.value));
    wrap.append(i);
    return wrap;
  }

  function card(title, big, sub) {
    const c = el('div', '', 'ez-card');
    c.append(el('b', title));
    if (big) c.append(el('div', big, 'big'));
    if (sub) c.append(el('div', sub, 'hm-sub'));
    return c;
  }

  function say(text) {
    const box = el('div', '', 'ez-say');
    box.append(el('b', '練習（架空の話です）'), text);
    return box;
  }

  /* 練習の問題。答えは、いま表示している集計から作る */
  function quiz(question, choices, right, why) {
    const box = say(question);
    const list = el('div', '', 'ez-opts');
    list.style.marginTop = '8px';
    const result = el('div');
    result.setAttribute('role', 'status');
    choices.forEach(c => {
      const b = button(c, () => {
        list.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b)));
        result.className = 'ez-ok';
        result.textContent = c === right ? `そのとおりです。${why}` : `答えは「${right}」です。${why}`;
      }, 'ez-opt');
      b.setAttribute('aria-pressed', 'false');
      list.append(b);
    });
    box.append(list, result);
    return box;
  }

  const period = m => {
    const d = p => (m[`${p}_mm`] && m[`${p}_dd`] ? `${m[`${p}_mm`]}月${m[`${p}_dd`]}日` : '');
    return d('start') ? `${d('start')}${d('end') && d('end') !== d('start') ? `〜${d('end')}` : ''}` : 'まだ入っていません';
  };

  const BODY = {
    import(st, practice) {
      const n = importedCsvRecords.length;
      const parts = [];
      if (!practice && okCloud.on()) { parts.push(okCloud.hqBox()); if (okCloud.hidden()) parts.push(button(`外した記録${okCloud.hidden()}件を戻す`, () => okCloud.unhide().then(render), 'hm-plain')); }
      if (practice) parts.push(say('3つの班から、合わせて6件の記録が届きました。下のボタンで取り込みます。'), button('架空の記録を取り込む', () => { loadPractice(); render(); }, n ? 'hm-plain' : 'hm-main'));
      else parts.push(button(n ? 'ファイルを追加する' : 'ファイルを選ぶ', () => ctx.chooseCsv('append'), n ? 'hm-plain' : 'hm-main'));
      if (n) parts.push(el('div', `${n}件の記録が入っています。${practice ? '「次へ」を押してください。' : 'ほかにも届いていれば、続けて追加してください。'}`, 'ez-ok'));
      else if (st.rowCount) parts.push(el('div', `表に、手で書いた記録が${st.totalRowCount}件あります。`, 'ez-ok'), el('p', 'ファイルを取り込むと、手で書いた分は消えます。残したいときは、先に最初の画面の「保存する・開く」で保存してください。', 'hm-warn'));
      if (n && !practice) parts.push(el('p', '「表を直す」で手で書いた分は、記録を追加すると消えます。先に全部の記録を取り込んでください。', 'hm-sub'));
      return parts;
    },
    list(st, practice) {
      const parts = [];
      if (isCsvFilterActive()) parts.push(ctx.filterBox());
      parts.push(card('調べた避難所', `${st.rowCount}か所`, `記録は${st.totalRowCount}件${st.olderRows.length ? `。同じ避難所の古い記録${st.olderRows.length}件は、足し算に入れません` : ''}`));
      const older = new Set(st.olderRows.map(o => o.rowNo));
      const { rows22, rows23 } = collectSummaryState();
      const recs = getFilteredCsvRecords();
      const list = el('ul', '', 'hm-list');
      [...new Set([...Object.keys(rows22), ...Object.keys(rows23)])].map(Number).sort((a, b) => a - b).forEach(r => {
        const row = { ...rows22[r], ...rows23[r] };
        if (!Object.values(row).some(filled)) return;
        const li = el('li');
        const text = el('span', row.shelter_name || '（避難所の名前がありません）');
        text.append(el('div', `${row.eval_md || '日付なし'}${older.has(r) ? '　古い記録（足しません）' : ''}`, 'hm-sub'));
        li.append(text);
        const rec = recs[r - 1];
        const person = rec && !practice && okCloud.who(rec.id);
        if (person) text.append(person);
        if (rec && !practice) li.append(button('外す', () => okAsk(`「${rec.shelter_name || '名前のない記録'}」（${formatRecordEvalDate(rec)}）を、総括表から外します。届いたファイルは消えません。`, () => { removeSingleCsvRecord(rec.id); render(); }, { title: '外しますか？', yes: '外す', no: 'やめる' })));
        list.append(li);
      });
      parts.push(list);
      const twice = practice && st.olderRows[0];
      if (twice) parts.push(quiz(`「${twice.name}」の記録が2件あります。集計に使うのはどちらでしょう？`, [`${twice.evalMd}の記録`, `${twice.latestMd}の記録`], `${twice.latestMd}の記録`, '新しい方だけを自動で使います。両方を足すと、人数が二重になるためです。'));
      return parts;
    },
    check(st, practice) {
      const gaps = findGaps();
      if (!gaps.length) return [el('div', '気になる所はありませんでした。', 'ez-ok')];
      const parts = [el('p', `${gaps.length}か所あります。`, 'hm-warn')];
      if (practice) parts.push(say('班に電話すると、「公民館の名簿は92人でした」「武道場の痛い方は2人です」と教えてくれました。下に入れてみましょう。'));
      gaps.forEach(g => {
        if (g.odd) { parts.push(oddCard(g)); return; }
        const c = card(g.title, '', g.text);
        if (g.flag) c.classList.add('ok-flag');
        c.style.marginTop = '10px';
        if (g.col) {
          const row = el('label', '', 'ez-num');
          const i = el('input');
          i.type = 'text';
          i.inputMode = 'numeric';
          i.setAttribute('aria-label', `${g.title} ${g.text} 分かった人数`);
          const mark = el('span', '人');
          i.addEventListener('input', () => { const v = digits(i.value); fixNumber(g.row, g.name, g.col, v); mark.textContent = v ? '人　✓ 入りました' : '人'; });
          row.append(i, mark);
          c.append(row);
        }
        parts.push(c);
      });
      if (!practice && gaps.some(g => !g.col && !g.odd && !g.flag)) parts.push(button('総括表を開いて直す', ctx.editTable, 'hm-plain'));
      return parts;
    },
    period(st) {
      const m = st.meta;
      const d = el('details');
      d.append(el('summary', '市町村や期間を直す'), input('市町村', m.municipality, v => setMeta('municipality', v)));
      [['start', '始まり'], ['end', '終わり'], ['created', '作成日']].forEach(([p, t]) => {
        const row = el('div', '', 'ez-row');
        [['yy', '年（西暦の下2けた）'], ['mm', '月'], ['dd', '日']].forEach(([u, l]) => row.append(input(`${t}の${l}`, m[`${p}_${u}`], v => setMeta(`${p}_${u}`, v), true)));
        d.append(row);
      });
      return [card('市町村', '', m.municipality || 'まだ入っていません'), card('調べた期間', '', period(m)), card('作成日', '', m.created_mm ? `${m.created_mm}月${m.created_dd || ''}日` : 'まだ入っていません'), d];
    },
    author(st, practice) {
      const parts = practice ? [say('まとめたのは「見本 太郎」さんです。書き直してみましょう。')] : [];
      const org = input('所属', st.meta.author_org, v => { setMeta('author_org', v); okOrg.sync(); });
      const box = org.querySelector('input');
      box.before(okOrg.picker(() => box.value, v => { box.value = v; setMeta('author_org', v); }));
      parts.push(input('氏名', st.meta.author_name, v => setMeta('author_name', v)), org);
      return parts;
    },
    people(st, practice) {
      const parts = [card('避難所', `${st.rowCount}か所`), card('避難している方', people(st.evacueeSum), `人数が分かった${st.evacueeFilledRows}か所の合計`)];
      if (st.evacueeFilledRows < st.rowCount) parts.push(el('p', `人数のない避難所が${st.rowCount - st.evacueeFilledRows}か所あります。実際はもっと多いはずです。`, 'hm-warn'));
      if (st.unsureRows.length) parts.push(el('p', `どれが新しいか決めにくい避難所が${st.unsureRows.length}か所あります。「確かめる」の画面で見られます。`, 'hm-warn'));
      if (practice) parts.push(quiz('避難している方は、全部で何人でしょう？', [people(st.evacueeSum), people(st.evacueeSum + 240), people(st.rowCount)], people(st.evacueeSum), '古い記録の240人は足していません。'));
      const care = el('div', '', 'ez-card');
      care.style.marginTop = '10px';
      care.append(el('b', '気をつけて見る方'), el('div', `小学校に入る前のお子さん　${people(st.hrA)}`), el('div', `妊娠中の方　${people(st.hrB)}`), el('div', `75歳以上の方　${people(st.hrC)}`), el('div', `障がいや介護の必要な方　${people(st.hrD)}`));
      if (st.hrUncat) care.append(el('div', `内訳が分からない方　${people(st.hrUncat)}`));
      const notes = ['同じ方が重なることがあります。'];
      if (st.hrPercentCells) notes.push(`「％」で書かれた${st.hrPercentCells}か所は足していません。`);
      if (st.hrUnknownCells) notes.push(`「不明」が${st.hrUnknownCells}か所あります。`);
      care.append(el('div', notes.join(''), 'hm-sub'));
      const need = el('div', '', 'ez-card');
      need.append(el('b', '困っている方'), el('div', `歯や口に痛みのある方　${people(st.symPainSum)}`), el('div', `入れ歯をなくした・壊れた方　${people(st.symDentureSum)}`), el('div', `食べにくい・飲み込みにくい方　${people(st.symEatSum)}`), el('div', '「ある」でも人数が空の所は、0人として数えています。', 'hm-sub'));
      parts.push(care, need);
      return parts;
    },
    items(st) {
      return st.evalDefs.map(def => {
        const c = st.evalCounts[def.key];
        const box = card(EVALS[def.key], '', `用紙の項目：${def.fullLabel}`);
        const tags = el('div', '', 'ez-tags');
        tags.append(el('span', `× ${c.cross}か所`, c.cross ? 'x' : ''), el('span', `△ ${c.tri}か所`, c.tri ? 't' : ''), el('span', `◎○ ${c.ok}か所`), el('span', `不明・空 ${c.unknown}か所`));
        box.append(tags);
        const names = st.priorityCandidates.filter(p => p.crossItems.includes(def.shortLabel)).map(p => p.shelterName);
        if (names.length) box.append(el('div', `×の所：${names.join('、')}`));
        return box;
      });
    },
    priority(st, practice) {
      const list = st.priorityCandidates;
      if (!list.length) return [el('div', '×や△の付いた避難所はありません。', 'ez-ok')];
      const cards = list.map((p, i) => {
        const c = card(`${i + 1}　${p.shelterName}`, '', `${p.evalMd ? `${p.evalMd}　` : ''}${p.evacDisplay}`);
        if (p.crossItems.length) c.classList.add('bad');
        const tags = el('div', '', 'ez-tags');
        st.evalDefs.forEach(d => {
          if (p.crossItems.includes(d.shortLabel)) tags.append(el('span', `× ${EVALS[d.key]}`, 'x'));
          if (p.triItems.includes(d.shortLabel)) tags.append(el('span', `△ ${EVALS[d.key]}`, 't'));
        });
        c.append(tags);
        if (p.remarks) c.append(el('div', p.remarks));
        return c;
      });
      const parts = practice && list.length > 2 ? [quiz('いちばん先に相談したい避難所は、どこでしょう？', [list[1], list[0], list[2]].map(p => p.shelterName), list[0].shelterName, '×の数がいちばん多い所です。')] : [];
      parts.push(...cards.slice(0, 5));
      if (cards.length > 5) {
        const d = el('details');
        d.append(el('summary', `ほかの${cards.length - 5}か所を見る`), ...cards.slice(5));
        parts.push(d);
      }
      return parts;
    },
    report(st, practice) {
      const key = buildHqReportText(st);
      if (report.key !== key) report = { key, text: key };
      const text = el('textarea', '', 'ez-report');
      text.value = report.text;
      text.setAttribute('aria-label', '本部への報告文');
      text.addEventListener('input', () => { report.text = text.value; });
      const look = el('div', '', 'hm-box');
      const ul = el('ul');
      ul.style.cssText = 'margin:4px 0;padding-left:1.4em';
      ['市町村、期間、作成者は合っていますか', '避難所の数は合っていますか', '避難者の氏名など、個人が分かる文は入っていませんか'].forEach(t => ul.append(el('li', t)));
      look.append(el('b', '渡す前に見る所'), ul);
      const odd = findGaps().filter(g => g.odd);
      const parts = [look, text];
      if (odd.length) parts.unshift(el('p', `⚠️ 人数を確かめたい所が、${odd.length}か所残っています（${[...new Set(odd.map(g => g.title))].join('、')}）。`, 'hm-warn'), button('人数を確かめる', () => go(PAGES.findIndex(p => p.k === 'check')), 'hm-plain'));
      if (report.text !== key) parts.push(button('書き直す前の文に戻す', () => { report.text = key; render(); }, 'hm-plain'));
      if (practice) return [...parts, say('本番では、ここに「コピー」と「保存」のボタンが出ます。練習では渡さずに「次へ」を押してください。')];
      const send = run => async () => {
        renderStatsDrawer(); // 元の「報告文」の欄に入れて、元のコピー・保存を使う
        document.getElementById('hq-report-textarea').value = report.text;
        await run();
        render();
      };
      const done = ctx.readState().reported === ctx.signature();
      parts.push(button('報告文をコピーする', send(copyHqReportText), done ? 'hm-plain' : 'hm-main'), button('ファイルに保存する', send(downloadHqReportTxt), 'hm-plain'));
      if (done) parts.push(el('div', 'コピーか保存ができました。本部が決めた方法で渡してから、次へ進んでください。', 'ez-ok'));
      return parts;
    },
    paper(st, practice) {
      if (practice) return [say('本番では、ここから用紙の印刷、PDF、Excel、D24Hへの転記ができます。')];
      const parts = [el('h2', '用紙を出す'), el('p', '印刷の画面が開きます。PDFにするときは「PDFに保存」を選びます。A4の横です。'),
        button('概観版（災歯2-3）', () => ctx.printSheet('2-3'), 'hm-plain'), button('総括表・くわしい版（災歯2-2）', () => ctx.printSheet('2-2'), 'hm-plain'), button('両方まとめて', () => ctx.printSheet('both'), 'hm-plain'),
        el('h2', 'Excelで使う'), button('概観版（災歯2-3）をExcel用に保存', () => exportTable23Csv(), 'hm-plain'), button('総括表（災歯2-2）をExcel用に保存', () => exportTable22Csv(), 'hm-plain')];
      if (importedCsvRecords.length) parts.push(el('h2', 'D24Hに写す'), button('見ながら入力する', () => openD24h(), 'hm-plain'));
      const fixes = ctx.readState().fixes || {};
      if (importedCsvRecords.some(r => fixes[r.id])) parts.push(el('p', '「確かめる」で入れた人数は、D24Hに写す画面には出ません。その分は手で入れてください。', 'hm-warn'));
      return parts;
    },
    save(st, practice) {
      if (practice) return [say('本番では、ここで「第1回」のように名前を付けて残せます。これで練習は終わりです。')];
      const parts = [input('名前（空欄なら自動で付きます）', '', v => { savedName = v; })];
      savedName = '';
      parts.push(button('名前を付けて残す', () => {
        document.getElementById('sheet-save-title-input').value = savedName;
        saveCurrentAsNewSheet();
        render();
      }, 'hm-plain'));
      if (savedSummarySheets.length) parts.push(el('div', `残したもの：${savedSummarySheets.map(s => s.title).join('、')}`, 'ez-ok'));
      return parts;
    }
  };

  /* 練習：架空の見本20件から6件を使い、人数の書きもれを2つ作る */
  function loadPractice() {
    loadSample20Records();
    const find = (name, day) => importedCsvRecords.find(r => r.shelter_name.startsWith(name) && r.eval_day === day);
    const recs = [find('市立第一小学校', '2'), find('市立第二中学校', '2'), find('青葉中央公民館', '2'), find('南地区', '3'), find('市立第一小学校', '5'), find('港町', '5')];
    recs[1].q16_num = '';
    recs[2].evacuee_total = '';
    recs[2].present_count = '';
    importedCsvRecords = recs;
    persistImportedCsvRecords();
    renderImportedCsvList();
    applyImportedCsvToTables(false);
    showToast('架空の記録6件を取り込みました');
  }

  function startPractice() {
    if (!isPractice()) {
      try {
        localStorage.setItem(PRACTICE_KEY, JSON.stringify({ snapshot: captureFullSnapshot('練習前'), activeId: activeSavedSheetId, home: ctx.readState() }));
      } catch (e) {
        showToast('今の内容を控えられないため、練習を始められません', true);
        return;
      }
      confirmNewBlankSummarySheet();
      ctx.writeState({ fixes: {}, checked: 0, seen: 0, reported: 0, importedAt: '' });
    }
    at = 0;
    ctx.show('easy');
    showToast('練習を始めます。今までの記録は、練習が終わると元に戻ります');
  }

  function endPractice() {
    const kept = JSON.parse(localStorage.getItem(PRACTICE_KEY));
    applyFullSnapshot(kept.snapshot);
    activeSavedSheetId = kept.activeId;
    persistActiveSavedSheetId();
    ctx.writeState({ fixes: {}, checked: 0, seen: 0, reported: 0, importedAt: '', ...kept.home });
    localStorage.removeItem(PRACTICE_KEY);
    okHome.dropSamples();
    report = { key: '', text: '' };
    ctx.show('menu');
    showToast('練習を終わりました。練習の記録は残っていません');
  }

  function go(i) {
    at = Math.max(0, i);
    render(true);
  }

  function next() {
    const key = PAGES[at].k;
    if (!isPractice()) { // 最初の画面の「次にすること」を進める
      if (key === 'author') ctx.writeState({ checked: ctx.signature() });
      if (key === 'priority') ctx.writeState({ checked: ctx.signature(), seen: ctx.signature() });
    }
    if (at + 1 < PAGES.length) go(at + 1); else if (isPractice()) endPractice(); else ctx.show('menu');
  }

  function stepBar(now) {
    const bar = el('ol', '', 'hm-bar');
    bar.setAttribute('aria-label', `手順${now + 1}／${STEPS.length}　${stepName(now)}`);
    ['取込', '確認', '集計', '報告', '残す'].forEach((t, i) => {
      if (i) { const a = el('li', '→', 'hm-arrow'); a.setAttribute('aria-hidden', 'true'); bar.append(a); }
      const li = el('li', '', i === now ? 'now' : '');
      if (i === now) li.setAttribute('aria-current', 'step');
      const no = el('span', i < now ? '✓' : String(i + 1), `hm-no${i < now ? ' done' : i === now ? ' now' : ''}`);
      no.setAttribute('aria-hidden', 'true');
      const b = button('', () => go(PAGES.findIndex(x => x.s === i)));
      b.disabled = i > 0 && !computeSummaryStats().rowCount;
      b.append(no, el('span', t));
      li.append(b);
      bar.append(li);
    });
    return bar;
  }

  function render(moved) {
    const practice = isPractice();
    const st = computeSummaryStats();
    if (!st.rowCount) at = 0;
    const p = PAGES[at];
    const mine = PAGES.filter(x => x.s === p.s);
    const bar = el('progress');
    bar.max = PAGES.length;
    bar.value = at + 1;
    bar.setAttribute('aria-label', '進みぐあい');
    const count = el('div', `この手順 ${mine.indexOf(p) + 1}/${mine.length}　全体 ${at + 1}/${PAGES.length}　自動で保存`, 'hm-sub');
    const title = el('h1', p.k === 'report' && cloud() ? '県などの調整本部に伝える報告文です' : p.t, 'ez-q');
    title.tabIndex = -1;
    const help = el('div', '', 'ez-help');
    p.help.forEach(([t, v]) => { const d = el('div'); d.append(el('b', t), v); help.append(d); });
    const parts = [bar, count, title, help, ...BODY[p.k](st, practice)];
    parts.push(ctx.sizeBox);

    const last = at === PAGES.length - 1;
    const wait = p.k === 'report' && !practice && ctx.readState().reported !== ctx.signature();
    const forward = button(!st.rowCount ? '取り込むと進めます' : last ? (practice ? '練習を終わる' : '終わり') : wait ? (cloud() ? '次へ →' : 'あとで渡す →') : p.k === 'report' && !practice && !cloud() ? '本部に渡した → 次へ' : '次へ →', next, wait ? 'hm-plain ez-later' : 'hm-main');
    forward.disabled = !st.rowCount;
    const nav = el('div', '', 'ez-nav');
    nav.append(button('← 戻る', () => (at ? go(at - 1) : ctx.show('menu')), 'hm-plain'), forward);
    ctx.body.replaceChildren(...parts, nav);
    document.body.classList.add('ok-easy');
    ctx.renderHere(stepName(p.s), practice ? '練習中（架空の記録）' : '', stepBar(p.s));
    if (moved === true) {
      ctx.body.parentElement.scrollTop = 0;
      title.focus({ preventScroll: true });
    }
  }

  window.okSum = {
    attach(c) { ctx = c; },
    oddPlaces: () => [...new Set(findGaps().filter(g => g.odd).map(g => g.title))],
    render, isPractice, startPractice, endPractice, applyFixes,
    start(key) { at = Math.max(0, PAGES.findIndex(p => p.k === key)); },
    leave() { document.body.classList.remove('ok-easy'); }
  };
})();
