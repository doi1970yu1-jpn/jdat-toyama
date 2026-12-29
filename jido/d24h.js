/* 追加：D24H転記用の表示。入力済みの内容を、D24Hの「口腔保健アセスメント」Q1〜Q20の順番と言葉で並べる。
   見るだけの画面で、D24Hへの送信も、データの保存もしない。氏名・連絡先は渡さない。
   設問と選択肢は、日本災害時公衆衛生歯科研究会の研修資料（2026年4月19日、21〜22ページ）にあるD24Hの画面に合わせている。
   https://jsdphd.umin.jp/pdf/20260419.kumamoto.dphd.handout.nkkk.pdf
   2025年11月4日の資料では、Q4 と Q11〜Q14 が3択だった。実際の画面では未確認（変わったら QUESTIONS を直す） */
(function () {
  const YES = { a: 'ある', b: 'ない', c: '不明' };
  const STOCK = { a: '充分足りている', b: 'まあまあ足りている', c: 'やや足りない', d: '補充が必要である', e: '不明' };
  const DOING = { a: '概ねしている', b: 'まあまあしている', c: 'あまりしていない', d: 'ほぼしていない', e: '不明' };
  const QUESTIONS = [
    ['1.【歯科保健医療の確保】', [
      ['q1', '受診可能な近隣の歯科など', YES],
      ['q2', '巡回歯科チーム', { a1: 'ある', a2: 'ある', b: 'ない', c: '不明' }]]],
    ['2.【口腔清掃などの確保】', [
      ['q3', '歯磨き用の水', STOCK], ['q4', '歯磨きの場所', STOCK]]],
    ['3.【口腔清掃用具などの確保】', [
      ['q5', '歯ブラシ（成人用）', STOCK], ['q6', '歯ブラシ（乳幼児用）', STOCK], ['q7', '歯磨き剤', STOCK],
      ['q8', 'うがい用コップ', STOCK], ['q9', '義歯洗浄剤', STOCK], ['q10', '義歯ケース', STOCK]]],
    ['4.【口腔清掃や介助などの状況】', [
      ['q11', '歯磨き', DOING], ['q12', '義歯清掃', DOING],
      ['q13', '乳幼児の介助', DOING], ['q14', '障害児者・要介助者の介助', DOING]]],
    ['5.【歯や口の問題の訴え】', [
      ['q15', '痛みがあるもの', YES], ['q16', '上記ある場合の人数', 'q15'],
      ['q17', '義歯紛失や義歯破折', YES], ['q18', '上記ある場合の人数', 'q17'],
      ['q19', '食事などで不自由な者', YES], ['q20', '上記ある場合の人数', 'q19']]]
  ];
  const NOTES = [['note_s1', '特記事項(1)'], ['note_s2', '特記事項(2)'], ['note_s3', '特記事項(3)'],
    ['note_s4', '特記事項(4)'], ['note_s5', '特記事項(5)'], ['other_issues', 'その他の問題']];

  const CSS = `
    #d24h-dialog h2:focus { outline: none; }
    #d24h-dialog .d-lead { padding: 7px 10px; border-left: 4px solid #d97706; border-radius: 4px; background: #fffbeb; color: #78350f; font-size: 13.5px; font-weight: 700; line-height: 1.5; }
    #d24h-dialog select { display: block; width: 100%; box-sizing: border-box; min-height: 44px; margin-top: 4px; padding: 8px; border: 1px solid #64748b; border-radius: 8px; background: #ffffff; color: #0f172a; font: inherit; font-size: 16px; }
    #d24h-dialog .d-place { margin: 10px 0 0; font-weight: 700; overflow-wrap: anywhere; }
    #d24h-dialog .d-sub { color: #475569; font-size: 13px; }
    #d24h-dialog h3 { margin: 14px 0 0; padding: 5px 8px; border-radius: 6px; background: #e0f2fe; color: #075985; font-size: 14px; }
    #d24h-dialog .d-row { display: flex; align-items: baseline; gap: 8px; padding: 8px 4px; border-bottom: 1px solid #e2e8f0; }
    #d24h-dialog .d-no { flex: 0 0 2.6em; font-weight: 700; color: #075985; }
    #d24h-dialog .d-q { flex: 1 1 0; min-width: 0; font-size: 14px; }
    #d24h-dialog .d-a { flex: 1.1 1 0; min-width: 0; font-weight: 700; overflow-wrap: anywhere; }
    #d24h-dialog .d-a.blank { color: #64748b; font-weight: 400; }
    #d24h-dialog .d-a.ask { padding: 3px 6px; border-radius: 6px; background: #fee2e2; color: #991b1b; }
    #d24h-dialog .d-note { padding: 8px 4px; border-bottom: 1px solid #e2e8f0; font-size: 14px; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
    #d24h-dialog .ok-row { margin-top: 12px; }
  `;

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, onClick) {
    const b = el('button', text);
    b.type = 'button';
    b.addEventListener('click', onClick);
    return b;
  }

  /* 戻り値は [表示する言葉, 見た目]。書かれていないことを「不明」などに置き換えない */
  function answer(q, [key, , options]) {
    const v = String(q[key] || '').trim();
    if (typeof options === 'string') {
      if (v) return [v, ''];
      return String(q[options] || '').trim() === 'a' ? ['（未記入）', 'blank'] : ['―', 'blank'];
    }
    if (!v) return ['（未記入）', 'blank'];
    if (options[v]) return [options[v], ''];
    return [`${v === 'x' ? '不要' : v}（D24Hに同じ選択肢がありません。本部に確認）`, 'ask'];
  }

  function showItem(body, item) {
    const parts = [el('div', item.name || '（避難所名が未記入）', 'd-place'),
      el('div', [item.municipality, item.when && `評価：${item.when}`, item.people && `避難者等：${item.people}人`].filter(Boolean).join(' ／ '), 'd-sub')];
    QUESTIONS.forEach(([title, rows]) => {
      parts.push(el('h3', title));
      rows.forEach(row => {
        const [text, look] = answer(item.answers, row);
        const line = el('div', '', 'd-row');
        line.dataset.q = row[0];
        line.append(el('div', row[0].toUpperCase(), 'd-no'), el('div', row[1], 'd-q'), el('div', text, `d-a ${look}`.trim()));
        parts.push(line);
      });
    });
    parts.push(el('h3', 'Q22 メモ・Q23 緊急事項の参考'));
    const notes = NOTES.filter(([key]) => String(item.answers[key] || '').trim());
    if (notes.length) parts.push(el('p', '写す前に、氏名など個人が分かる内容がないか確かめてください。', 'd-lead'));
    notes.forEach(([key, label]) => parts.push(el('div', `${label}：${String(item.answers[key]).trim()}`, 'd-note')));
    if (!notes.length) parts.push(el('div', '特記事項は書かれていません。', 'd-note'));
    body.replaceChildren(...parts);
  }

  /* items は { name, municipality, when, people, answers } の並び。answers は q1〜q20 と特記事項 */
  window.okShowD24h = function (items, startIndex) {
    let dlg = document.getElementById('d24h-dialog');
    if (!dlg) {
      document.head.append(el('style', CSS));
      dlg = el('dialog', '', 'ok-dialog ok-wide');
      dlg.id = 'd24h-dialog';
      dlg.setAttribute('aria-labelledby', 'd24h-title');
      document.body.append(dlg);
    }
    window.okFitDialog(dlg);

    const title = el('h2', 'D24H転記用');
    title.id = 'd24h-title';
    title.tabIndex = -1;
    title.autofocus = true;
    const label = el('label', '避難所');
    const select = el('select');
    items.forEach((item, i) => {
      const o = el('option', `${i + 1}. ${item.name || '（名称未記入）'}${item.when ? `（${item.when}）` : ''}`);
      o.value = String(i);
      select.append(o);
    });
    label.append(select);

    const body = el('div');
    const count = el('div', '', 'd-sub');
    const go = i => {
      select.value = String(i);
      showItem(body, items[i]);
      prev.disabled = i === 0;
      next.disabled = i === items.length - 1;
      count.textContent = `${items.length}件のうち${i + 1}件目`;
      dlg.scrollTop = 0;
    };
    const prev = button('← 前', () => go(Number(select.value) - 1));
    const next = button('次 →', () => go(Number(select.value) + 1));
    select.addEventListener('change', () => go(Number(select.value)));
    const move = el('div', '', 'ok-row');
    move.append(prev, next);
    const end = el('div', '', 'ok-row');
    end.append(button('閉じる', () => dlg.close()));

    dlg.replaceChildren(title,
      el('p', 'D24Hには自動で送られません。この画面を見ながら、D24H Surveyで選んでください。入力する人と災害コードは、本部の指示に従ってください。試験用の架空のデータは、D24Hに入れないでください。', 'd-lead'),
      el('p', '設問と選択肢は、2026年4月の研修資料にある画面に合わせています。D24Hの画面と違うときは、近いものを自分で決めず、本部に確認してください。', 'd-sub'),
      label, count, body, move, end);
    go(Math.min(Math.max(startIndex || 0, 0), items.length - 1));
    if (!dlg.open) dlg.showModal();
    dlg.scrollTop = 0;
  };

  /* 「2026/12/26 14:05」の形にそろえる。月日がなければ空 */
  window.okD24hWhen = function (y, m, d, ampm, h, min) {
    const t = v => String(v || '').normalize('NFKC').trim();
    if (!t(m) || !t(d)) return '';
    const time = t(h) ? ` ${t(ampm)}${t(h)}:${t(min).padStart(2, '0')}` : '';
    return `${t(y) ? t(y) + '/' : ''}${t(m)}/${t(d)}${time}`;
  };
})();
