/* 追加：書き出すファイル名の決まりと、書き出した後の「本部への渡し方」の表示。
   入力画面と総括表の両方で使う。通信はしない（「共有する」は、端末の共有の一覧を開くだけ）。
   保存するのは本部の渡し先（自由記入）だけで、この端末の中に置く。 */
(function () {
  const DEST_KEY = 'toyama_plus_saishi_2_1_hq_destination_v1';
  const SIZE_KEY = 'toyama_plus_saishi_2_1_text_size_v1';
  const DEFAULT_DEST = '本部の指示を確認してください';

  /* ファイル名：JDAT富山_年月日-時分秒_種類_件数か所.拡張子（例：JDAT富山_20261226-210542_災歯2-1全項目_1か所.csv）
     秒まで入れるのは、同じ分に書き出した別の班のファイルと名前が重なりにくくするため。
     避難所の名前や人の名前など、入力された文字は入れない */
  window.okExportName = function (kind, places, ext) {
    const d = new Date();
    const p2 = n => String(n).padStart(2, '0');
    const stamp = `${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}`;
    return `JDAT富山_${stamp}_${kind}_${places}か所${ext ? '.' + ext : ''}`;
  };

  /* 件数の数え方：名称と市町村が同じものは1か所。名称が空のものは1件ずつ数える
     items は [名称, 市町村] の並び */
  window.okCountPlaces = function (items) {
    const squash = v => String(v || '').replace(/[\s　]+/g, '');
    const named = new Set();
    let unnamed = 0;
    items.forEach(([name, muni]) => {
      if (squash(name)) named.add(`${squash(name)}\n${squash(muni)}`);
      else unnamed++;
    });
    return named.size + unnamed;
  };

  /* ファイルの中身ごとの注意書き。backup は控えなので渡し先を出さない */
  const TYPES = {
    full: { last: true, red: true, text: 'このファイルには氏名・連絡先が入っています。渡し先を確かめてから渡してください。' },
    safe: { last: true, text: '氏名・連絡先の欄は空にしてあります。特記事項などの文章はそのまま入っているので、確かめてから渡してください。' },
    handover: { red: true, password: true, text: 'このファイルには氏名・連絡先が入っています（暗号化しています）。' },
    summary: { text: '作成者の氏名（記入した場合）と、特記事項などの文章が入っています。確かめてから渡してください。' },
    area: { text: '集計した数だけが入っています。氏名や連絡先は入っていません。' },
    locked: { backup: true, text: '控えのファイルです。全部の記録が入っています（記入者の氏名・連絡先と、避難所の連絡先は入っていません）。本部への報告には使わないでください。' },
    backup: { red: true, backup: true, text: '控え用のファイルです。氏名・連絡先が入っていて、暗号化していません。ほかの人に渡すときは「シート管理」の申し送りファイルを使ってください。' },
    summaryBackup: { red: true, backup: true, text: '控え用のファイルです。取り込んだCSVの氏名などが入ることがあり、暗号化していません。扱いに注意してください。' }
  };

  const CSS = `
    #handover-dialog h2:focus { outline: none; }
    #handover-dialog .h-warn { padding: 7px 10px; border-left: 4px solid #d97706; border-radius: 4px; background: #fffbeb; color: #78350f; font-size: 13.5px; font-weight: 700; line-height: 1.5; }
    #handover-dialog .h-warn.red { border-left-color: #b91c1c; background: #fef2f2; color: #991b1b; }
    #handover-dialog ol { margin: 0 0 14px; padding-left: 1.4em; }
    #handover-dialog li { margin-bottom: 10px; }
    #handover-dialog .h-box { margin-top: 2px; padding: 7px 9px; border-radius: 8px; background: #f1f5f9; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; }
    #handover-dialog .h-btn { min-height: 44px; margin-top: 6px; padding: 8px 14px; border: 1px solid #0369a1; border-radius: 9px; background: #ffffff; color: #075985; font: inherit; font-size: 14px; font-weight: 700; cursor: pointer; touch-action: manipulation; }
    #handover-dialog .h-share { width: 100%; min-height: 54px; margin-top: 6px; padding: 8px 12px; border: 0; border-radius: 10px; background: #0369a1; color: #ffffff; font: inherit; font-size: 17px; font-weight: 700; cursor: pointer; }
    #handover-dialog .h-share:disabled { opacity: 0.6; }
    #handover-dialog form label { margin: 8px 0 0; }
    #handover-dialog .h-name { overflow-wrap: anywhere; }
    #handover-dialog .h-hint { margin-top: 4px; color: #475569; font-size: 12.5px; line-height: 1.5; }
  `;

  function readDestination() {
    try { return (localStorage.getItem(DEST_KEY) || '').trim(); } catch (e) { return ''; }
  }

  function el(tag, text, className) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(text, className) {
    const b = el('button', text, className);
    b.type = 'button';
    return b;
  }

  /* 総括表の画面には文字の大きさの設定がないので、この表示だけ入力画面の設定に合わせる */
  function applyTextSize(dlg) {
    if (document.documentElement.dataset.okSize) return; // 入力画面は画面側の指定で大きくなる
    let size = null;
    try { size = localStorage.getItem(SIZE_KEY); } catch (e) { /* 初期値を使う */ }
    if (!['1', '2', '3', '4'].includes(size)) size = window.matchMedia('(max-width: 768px)').matches ? '2' : '1';
    const zoom = { 1: 1, 2: 1.2, 3: 1.4, 4: 1.6 }[size];
    dlg.style.zoom = zoom;
    dlg.style.width = `min(420px, calc((100vw - 24px) / ${zoom}))`;
    dlg.style.maxHeight = `calc((100dvh - 24px) / ${zoom})`;
  }

  /* 作ったファイルを、「共有する」で渡せるように、表示を閉じるまで覚えておく（画面の中だけ。保存はしない） */
  let kept = null;

  function shareable(blob, name) {
    try {
      const file = new File([blob], name, { type: blob.type.split(';')[0] });
      return navigator.canShare && navigator.canShare({ files: [file] }) ? file : null;
    } catch (e) { return null; }
  }

  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = el('a');
    a.href = url;
    a.download = name;
    a.style.display = 'none';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }

  /* 作ったファイルを渡す・残す入口。この後に okShowHandover を呼ぶ。
     iPhoneは、ダウンロードするとファイルの画面に切り替わり、次に何を押すか分からなくなる。
     そこで画面は替えずに、次の表示の「共有する」で渡してもらう（このとき true を返す） */
  const iPhone = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  window.okSaveFile = (blob, name) => {
    const held = iPhone && !!shareable(blob, name);
    kept = { blob, name, held };
    if (!held) download(blob, name);
    return held;
  };

  /* スマホなどの共有の一覧（メール、AirDropなど）を、ファイルを付けて開く。使えない端末では、保存した場所を案内する */
  function shareItem(fileName) {
    const li = el('li');
    const where = 'ファイルは、この端末の「ダウンロード」にもあります（iPhoneは「ファイル」アプリの中）。';
    const file = kept && kept.name === fileName ? shareable(kept.blob, fileName) : null;
    li.append(el('strong', file ? '渡す（メールなどを選べます）' : '渡す'), el('div', '電波があるとき：メールなど。電波がないとき：AirDropやUSBメモリなどで直接。', 'h-hint'));
    if (!file) {
      li.append(el('div', `${where}メールなどに付けて渡してください。`));
      return li;
    }
    const share = button('📤 共有する', 'h-share');
    const state = el('div', where, 'h-hint');
    state.setAttribute('role', 'status');
    share.addEventListener('click', async () => {
      share.disabled = true;
      try {
        await navigator.share({ files: [file] });
        state.textContent = '共有の画面を閉じました。送れたかどうかは、ここでは分かりません。本部に届いたか、電話などで確かめてください。';
      } catch (e) {
        state.textContent = e && e.name === 'AbortError' ? `共有をやめました。まだ渡していません。${where}` : `共有の画面を開けませんでした。${where}メールなどに付けて渡してください。`;
      }
      share.disabled = false;
    });
    li.append(share, state);
    return li;
  }

  /* iPhone用：まだどこにも保存していないファイルを、共有の画面で渡す・残す */
  function heldItems(info, onDone) {
    const file = shareable(kept.blob, kept.name);
    const li = el('li');
    const share = button(info.backup ? '📥 保存する' : '📤 共有する', 'h-share');
    const state = el('div', '', 'h-hint');
    state.setAttribute('role', 'status');
    share.addEventListener('click', async () => {
      share.disabled = true;
      try {
        await navigator.share({ files: [file] });
        state.textContent = info.backup ? '保存の画面を閉じました。「ファイル」アプリに入ったか、確かめてください。' : '共有の画面を閉じました。送れたかどうかは、ここでは分かりません。本部に届いたか、電話などで確かめてください。';
        if (onDone) onDone();
      } catch (e) {
        state.textContent = e && e.name === 'AbortError' ? `やめました。まだ${info.backup ? '保存して' : '渡して'}いません。` : '画面を開けませんでした。もう一度押してください。';
      }
      share.disabled = false;
    });
    li.append(el('strong', info.backup ? '下のボタンで「“ファイル”に保存」を選ぶ' : '下のボタンで渡し方を選ぶ'), share, state);
    if (!info.backup) li.append(el('div', 'メールやAirDropなどを選びます。個人のLINEでは送らないでください。', 'h-hint'));
    const end = el('li');
    end.append(el('strong', '終わったら「閉じる」を押す'), el('div', '閉じても、書いた記録は消えません。ファイルは、また作れます。', 'h-hint'));
    return [li, end];
  }

  window.okFitDialog = applyTextSize; // d24h.js でも使う

  function destinationItem() {
    const li = el('li');
    li.append(el('strong', '渡し先'));
    const shown = el('div', readDestination() || DEFAULT_DEST, 'h-box');
    const edit = button('渡し先を登録・変更', 'h-btn');
    edit.dataset.h = 'edit';

    const form = el('form');
    form.hidden = true;
    form.autocomplete = 'off';
    const label = el('label', '本部が決めた渡し先');
    const input = el('input');
    input.type = 'text';
    input.maxLength = 200;
    label.append(input);
    const save = el('button', '保存する', 'h-btn');
    save.type = 'submit';
    save.dataset.h = 'save';
    const hint = el('div', 'この端末だけに保存します。空にして保存すると元に戻ります。', 'h-hint');
    const err = el('div', '', 'ok-err');
    err.setAttribute('role', 'alert');
    form.append(label, hint, save, err);

    edit.addEventListener('click', () => {
      input.value = readDestination();
      form.hidden = false;
      edit.hidden = true;
      input.focus();
    });
    form.addEventListener('submit', ev => {
      ev.preventDefault();
      const value = input.value.trim();
      try {
        if (value) localStorage.setItem(DEST_KEY, value);
        else localStorage.removeItem(DEST_KEY);
      } catch (e) {
        err.textContent = 'この端末に保存できませんでした';
        return;
      }
      shown.textContent = value || DEFAULT_DEST;
      err.textContent = '';
      form.hidden = true;
      edit.hidden = false;
    });

    li.append(shown, edit, form);
    return li;
  }

  /* type は TYPES の名前。viaPrint は印刷画面から PDF を保存する場合（保存できたかは分からない） */
  window.okShowHandover = function (fileName, type, viaPrint, onDone) {
    const held = !viaPrint && !!kept && kept.held && kept.name === fileName;
    try {
      const info = TYPES[type] || TYPES.full;
      let dlg = document.getElementById('handover-dialog');
      if (!dlg) {
        document.head.append(el('style', CSS));
        dlg = el('dialog', '', 'ok-dialog ok-wide');
        dlg.id = 'handover-dialog';
        dlg.setAttribute('aria-labelledby', 'handover-title');
        dlg.addEventListener('close', () => { kept = null; });
        document.body.append(dlg);
      }
      applyTextSize(dlg);

      const title = el('h2', held ? (info.backup ? '控えのファイルができました' : 'ファイルができました') : info.backup ? '控えを書き出しました' : '本部への渡し方');
      title.id = 'handover-title';
      title.tabIndex = -1;
      title.autofocus = true;

      const list = el('ol');
      const file = el('li');
      file.append(el('strong', viaPrint ? 'PDFで保存するときのファイル名' : '書き出したファイル名'), el('div', fileName, 'h-box'));
      if (!held) list.append(file);
      if (!info.backup) list.append(destinationItem());
      const caution = el('li');
      if (!held) caution.append(el('strong', '個人のLINEでは送らない'));
      if (info.password) caution.append(el('div', 'パスワードは、ファイルとは別の方法（電話など）で伝えてください。'));
      if (!held || info.password) list.append(caution); // iPhone用の表示では、共有のボタンの下に書く
      if (held) list.append(...heldItems(info, onDone));
      else if (!info.backup && !viaPrint) list.append(shareItem(fileName));

      const row = el('div', '', 'ok-row');
      const close = button('閉じる');
      close.addEventListener('click', () => dlg.close());
      row.append(close);

      const cloud = info.last && window.okCloud && okCloud.on() ? [el('p', 'つながるのを待てるなら、渡さなくても自動で本部に届きます。', 'h-hint')] : [];
      dlg.replaceChildren(title, ...cloud, el('p', info.text, info.red ? 'h-warn red' : 'h-warn'), list, ...(held ? [el('p', `ファイル名：${fileName}`, 'h-hint h-name')] : []), row);
      if (!dlg.open) dlg.showModal();
      dlg.scrollTop = 0;
    } catch (e) {
      /* 表示できなくても、書き出しそのものは終わっている。iPhoneでまだ渡していないものは、ここでダウンロードする */
      if (held && kept) download(kept.blob, kept.name);
    }
  };
})();
