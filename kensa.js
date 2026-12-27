/* 追加：入力された人数が、明らかにおかしくないかを調べる（アセスメント入力と総括表で共通）。
   決めるのは人なので、知らせるだけで入力は止めない。目安の数字は案（監修前）。
   level: 'bad' は、ありえない組み合わせ（合計より多いなど）。'ask' は、ありうるが確かめたい数 */
(function () {
  const HALF = 0.5; // この割合以上なら確かめる（75歳以上の方は、半数を超える避難所が珍しくないため、全員のときだけ）
  const SMALL = 10; // この人数より少ない避難所では、半数以上・全員の確認は出さない（1人の違いで割合が大きく変わるため）
  const MANY = 2000; // この人数以上なら、けたの間違いがないか確かめる
  const PARTS = [
    ['bd_a_num', '小学校に入る前のお子さん', HALF], ['bd_b_num', '妊娠中の方', HALF], ['bd_c_num', '75歳以上の方', 1], ['bd_d_num', '障がいや介護の必要な方', HALF],
    ['q16_num', '歯や口に痛みのある方', HALF], ['q18_num', '入れ歯をなくした・壊れた方', HALF], ['q20_num', '食べにくい・飲み込みにくい方', HALF]
  ];
  const LABELS = { evacuee_total: '避難している方（全部）', present_count: 'いま居る方', info_evac_count: '話を聞いた人数', ...Object.fromEntries(PARTS.map(([k, l]) => [k, l])) };
  const OK_KEY = document.currentScript.dataset.key; // 「この数で合っている」の記憶。数が変われば、もう一度知らせる

  /* 「約20人」「1,200」「10〜15」なども読む。数がなければ null */
  const toNumber = v => {
    const m = String(v == null ? '' : v).normalize('NFKC').replace(/(\d),(?=\d{3})/g, '$1').match(/\d+/);
    return m ? parseInt(m[0], 10) : null;
  };
  const show = n => n.toLocaleString();

  /* v は入力欄の名前と値。％で書いた欄は「30%」か、units に { bd_a_num: '%' } */
  function check(v, units = {}) {
    const issues = [];
    const add = (level, key, text, keys = [key]) => issues.push({ level, key, keys, text });
    const total = toNumber(v.evacuee_total);
    const present = toNumber(v.present_count);
    const base = total !== null ? total : present;
    const who = total !== null ? '避難している方' : 'いま居る方';
    if (total === 0) add('ask', 'evacuee_total', '避難している方が、0人になっています。');
    if (total >= MANY) add('ask', 'evacuee_total', `避難している方が、${show(total)}人になっています。けたが多すぎないか見てください。`);
    if (present >= MANY && total === null) add('ask', 'present_count', `いま居る方が、${show(present)}人になっています。けたが多すぎないか見てください。`);
    if (total && present > total) add('ask', 'present_count', `いま居る方（${show(present)}人）が、避難している方（${show(total)}人）より多くなっています。`);
    const heard = toNumber(v.info_evac_count);
    if (base && heard > Math.max(total || 0, present || 0)) add('ask', 'info_evac_count', `話を聞いた人数（${show(heard)}人）が、${who}（${show(base)}人）より多くなっています。`);

    const small = base !== null && base < SMALL;
    const people = {};
    let percent = false;
    PARTS.forEach(([key, label, limit]) => {
      if (units[key] === '不明') return;
      const n = toNumber(v[key]);
      if (n === null) return;
      if (units[key] === '%' || /[%％]/.test(v[key])) {
        percent = true;
        if (n > 100) add('bad', key, `${label}が、${show(n)}％になっています。100％を超えています。`);
        else if (!small && n >= limit * 100) add('ask', key, `${label}が、${n}％になっています。${n === 100 ? '全員です。' : '半数以上です。'}`);
        if (n <= 100 && base) people[key] = base * n / 100;
        return;
      }
      if (base === null) { if (n >= MANY) add('ask', key, `${label}が、${show(n)}人になっています。けたが多すぎないか見てください。`); return; }
      if (n > base) add(total !== null ? 'bad' : 'ask', key, `${label}（${show(n)}人）が、${who}（${show(base)}人）より多くなっています。`);
      else {
        people[key] = n;
        if (small) return;
        if (n && n === base) add('ask', key, `${label}が${show(n)}人で、${who}の全員になっています。`);
        else if (n && n >= base * limit) add('ask', key, `${label}が${show(n)}人で、${who}（${show(base)}人）の半数以上になっています。`);
      }
    });
    /* お子さん・妊娠中・75歳以上は重ならないので、足した数が全体を超えることはない（％は丸めの分だけゆるめる） */
    const apart = ['bd_a_num', 'bd_b_num', 'bd_c_num'];
    const sum = apart.reduce((a, k) => a + (people[k] || 0), 0);
    if (base && apart.filter(k => people[k]).length > 1 && sum > base * (percent ? 1.05 : 1)) {
      add(total !== null ? 'bad' : 'ask', 'bd_c_num', `お子さん・妊娠中の方・75歳以上の方を足すと${percent ? '約' : ''}${show(Math.round(sum))}人で、${who}（${show(base)}人）より多くなっています。`, apart);
    }
    return issues;
  }

  const readOk = () => { try { return JSON.parse(localStorage.getItem(OK_KEY)) || []; } catch (e) { return []; } };
  const idOf = (place, issue) => `${place}|${issue.key}|${issue.text}`;

  window.okNumbers = {
    labels: LABELS,
    check,
    /* まだ「合っている」と答えていないものだけ */
    open(place, v, units) { const ok = readOk(); return check(v, units).filter(i => !ok.includes(idOf(place, i))); },
    accept(place, issue) { try { localStorage.setItem(OK_KEY, JSON.stringify([...readOk(), idOf(place, issue)].slice(-300))); } catch (e) { /* 覚えられなければ、また知らせる */ } },
    /* アセスメント入力の内容（fields と groups）から調べる */
    ofSheet(state) {
      const f = state.fields || {};
      const g = state.groups || {};
      const units = Object.fromEntries(['a', 'b', 'c', 'd'].map(k => [`bd_${k}_num`, g[`bd_${k}_unit`]]));
      return this.open(this.placeOf(f), f, units);
    },
    placeOf: f => [f.shelter_name, f.eval_month, f.eval_day].map(x => x || '').join(' ')
  };
})();
