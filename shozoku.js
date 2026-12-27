/* 追加：記載者の所属「〇〇県歯科医師会JDAT」を、都道府県を選ぶだけで入れる（アセスメント入力と総括表で共通）。
   スマホでは、端末の「回して選ぶ」画面が出る。選んだあとも、下の欄で自由に直せる */
(function () {
  const PREFS = '北海道 青森県 岩手県 宮城県 秋田県 山形県 福島県 茨城県 栃木県 群馬県 埼玉県 千葉県 東京都 神奈川県 新潟県 富山県 石川県 福井県 山梨県 長野県 岐阜県 静岡県 愛知県 三重県 滋賀県 京都府 大阪府 兵庫県 奈良県 和歌山県 鳥取県 島根県 岡山県 広島県 山口県 徳島県 香川県 愛媛県 高知県 福岡県 佐賀県 長崎県 熊本県 大分県 宮崎県 鹿児島県 沖縄県'.split(' ');
  const GROUP = '歯科医師会';
  const picks = [];
  const css = document.createElement('style');
  css.textContent = `
    .ok-org-pick { display: block; width: 100%; box-sizing: border-box; min-height: 44px; margin: 4px 0 6px; padding: 8px 10px; border: 1px solid #0369a1; border-radius: 8px; background: #f0f9ff; color: #075985; font: inherit; font-size: 16px; font-weight: 700; cursor: pointer; }
    .ok-org-pick:focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }`;
  document.head.append(css);

  const prefOf = text => PREFS.find(p => String(text || '').trim().startsWith(p + GROUP)) || '';

  window.okOrg = {
    /* 都道府県を選ぶ欄を作る。get/set は、所属の欄の読み書き */
    picker(get, set) {
      const s = document.createElement('select');
      s.className = 'ok-org-pick';
      s.setAttribute('aria-label', '所属の都道府県を選ぶ');
      s.append(new Option('都道府県を選ぶ（北海道〜沖縄県）', ''), ...PREFS.map(p => new Option(p, p)));
      const sync = () => { s.value = prefOf(get()); };
      s.addEventListener('change', () => {
        if (!s.value) { sync(); return; }
        const now = String(get() || '').trim();
        const old = prefOf(now);
        // すでに「〇〇県歯科医師会…」と入っていれば県の名前だけを替え、後ろに書き足した文は残す
        set(old ? s.value + now.slice(old.length) : `${s.value}${GROUP}JDAT`);
        sync();
      });
      picks.push({ s, sync });
      sync();
      return s;
    },
    sync() {
      for (let i = picks.length - 1; i >= 0; i--) if (!picks[i].s.isConnected) picks.splice(i, 1);
      picks.forEach(p => p.sync());
    }
  };
})();
