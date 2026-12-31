/* 追加：記載者の所属を、「都道府県」と「班・所属」の2つを選ぶだけで入れる（アセスメント入力と総括表で共通）。
   スマホでは、端末の「回して選ぶ」画面が出る。選んだあとも、下の欄で自由に直せる。
   data-home に県の名前を書くと、その県が最初から選ばれる。
   大学・病院・歯科衛生士会・歯科技工士会の方も、都道府県歯科医師会を通じて登録する（JDAT活動要領 第3版 33ページ） */
(function () {
  const HOME = (document.currentScript.dataset.home && window.okArea ? okArea.prefs[0] : '') || document.currentScript.dataset.home || ''; // 災害につないだ端末では、その災害の県
  const PREFS = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
  const TEAMS = 10; // 選べる班の数
  const JDAT = '歯科医師会JDAT';
  /* 値は、県の名前のすぐ後ろに付ける文 */
  const teams = () => (window.okArea ? okArea.info().teams : []); // 本部が決めた班の名前。なければ1〜10班
  const names = () => (teams().length ? teams() : Array.from({ length: TEAMS }, (_, i) => `${i + 1}班`));
  const kinds = () => [[JDAT, `${JDAT}（班なし）`], ...names().map(t => [`${JDAT} ${t}`, `${JDAT} ${t}`]),
    [' 大学病院所属', '大学病院所属'], [' 病院所属', '病院所属（大学以外）'], ['歯科衛生士会', '歯科衛生士会'], ['歯科技工士会', '歯科技工士会']];
  const picks = [];
  const css = document.createElement('style');
  css.textContent = `
    .ok-org-pick { display: block; width: 100%; box-sizing: border-box; min-height: 44px; margin: 4px 0 6px; padding: 8px 10px; border: 1px solid #0369a1; border-radius: 8px; background: #f0f9ff; color: #075985; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
    .ok-org-pick:disabled { border-color: #cbd5e1; background: #f1f5f9; color: #64748b; opacity: 1; cursor: default; }
    .ok-org-pick:focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }`;
  document.head.append(css);

  const half = s => s.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));

  /* 入っている文を、県・班や所属・書き足しに分ける。読み取れない文なら pref は空 */
  function read(raw) {
    const text = half(String(raw || '').trim());
    const pref = PREFS.find(p => text.startsWith(p)) || '';
    const rest = text.slice(pref.length);
    const jdat = pref && rest.match(/^\s*歯科医師会\s*JDAT\s*/);
    const team = jdat && [...teams()].sort((a, b) => b.length - a.length).find(t => rest.slice(jdat[0].length).startsWith(half(t)));
    if (team) { const head = jdat[0] + half(team); return { pref, kind: `${JDAT} ${team}`, head, extra: rest.slice(head.length) }; }
    const m = rest.match(/^\s*(?:歯科医師会(?:\s*(JDAT)(?:\s*第?(\d+)班)?)?|(大学病院所属|病院所属)|(歯科衛生士会|歯科技工士会))/);
    if (!pref || !m) return { pref: '', kind: '', head: '', extra: '' };
    const kind = m[4] || (m[3] && ` ${m[3]}`) || (m[1] ? JDAT + (m[2] ? ` ${Number(m[2])}班` : '') : '');
    return { pref, kind, head: m[0], extra: rest.slice(m[0].length) };
  }

  window.okOrg = {
    /* 新しく登録するときに、最初から入れておく文 */
    homeText: () => (HOME ? HOME + JDAT : ''),
    /* 2つの選ぶ欄を作る。get/set は、所属の欄の読み書き */
    picker(get, set) {
      const box = document.createElement('div');
      const make = (label, first, list) => {
        const s = document.createElement('select');
        s.className = 'ok-org-pick';
        s.setAttribute('aria-label', label);
        s.append(new Option(first, ''), ...list.map(([v, t]) => new Option(t, v)));
        box.append(s);
        return s;
      };
      const pref = make('所属の都道府県を選ぶ', '都道府県を選ぶ（北海道〜沖縄県）', PREFS.map(p => [p, p]));
      const kind = make('班・所属を選ぶ', '', kinds());
      let shown = names().join();
      const sync = () => {
        if (shown !== names().join()) { // 本部が班の名前を決めたとき、選ぶ中身を替える
          shown = names().join();
          kind.replaceChildren(kind.options[0], ...kinds().map(([v, t]) => new Option(t, v)));
        }
        const now = read(get());
        pref.value = now.pref || (String(get() || '').trim() ? '' : HOME);
        kind.value = now.kind;
        if (kind.selectedIndex < 0) kind.value = '';
        kind.disabled = !pref.value;
        kind.options[0].textContent = pref.value ? '班・所属を選ぶ' : '先に都道府県を選んでください';
      };
      pref.addEventListener('change', () => {
        const now = read(get());
        // すでに読み取れる文なら県の名前だけを替え、班や、後ろに書き足した文は残す
        if (pref.value) set(now.pref ? pref.value + now.head + now.extra : pref.value + JDAT);
        sync();
      });
      kind.addEventListener('change', () => {
        if (kind.value) set(pref.value + kind.value + read(get()).extra);
        sync();
      });
      picks.push({ box, sync });
      sync();
      return box;
    },
    sync() {
      for (let i = picks.length - 1; i >= 0; i--) if (!picks[i].box.isConnected) picks.splice(i, 1);
      picks.forEach(p => p.sync());
    }
  };
})();
