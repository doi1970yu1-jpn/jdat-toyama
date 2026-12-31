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

/* 連絡先（電話番号・メールアドレス）の打ち間違いを調べる。国内の番号のけた数と、メールアドレスの形だけを見る。
   つながるかどうかは分からない。知らせるだけで、入力は止めない。 */
(() => {
  const DASH = /[‐‑‒–—―−ーｰ]/g;
  const okValues = new Set();

  function mail(raw) {
    const t = raw.normalize('NFKC');
    if (/[！-～]/.test(raw)) return 'メールアドレスに全角の文字が入っています。半角で入れてください。';
    if (!t.includes('@')) return 'メールアドレスに「@」がありません。';
    const [name, domain, more] = t.split('@');
    if (more !== undefined) return 'メールアドレスに「@」が2つ以上あります。';
    if (!name) return 'メールアドレスの「@」の前がありません。空白が入っていないかも見てください。';
    if (!domain) return 'メールアドレスの「@」の後ろがありません。空白が入っていないかも見てください。';
    if (t.includes(',')) return 'メールアドレスに「,」（コンマ）が入っています。「.」（ドット）ではありませんか。';
    const odd = t.match(/[^A-Za-z0-9.!#$&'*+/=?^_`{|}~%@-]/);
    if (odd) return `メールアドレスに使えない文字「${odd[0]}」が入っています。`;
    if (!domain.includes('.')) return 'メールアドレスの「@」の後ろに「.」（ドット）がありません。';
    if (/^[.-]|\.\.|[.-]$|-\.|\.-/.test(domain) || !/\.[A-Za-z][A-Za-z0-9-]+$/.test(domain)) return 'メールアドレスの終わりの形が違うようです。「.jp」「.com」などまで入っていますか。';
    const d = domain.toLowerCase();
    if (/\.(con|cmo|ocm|comm)$/.test(d)) return 'メールアドレスの終わりは「.com」ではありませんか。';
    if (/^(gmai|gmial|gamil|gmil|gnail|gmaill)\.com$|^gmail\.(co|jp|co\.jp)$/.test(d)) return 'メールアドレスの「@」の後ろは「gmail.com」ではありませんか。';
    return '';
  }

  function phone(raw) {
    let n = raw.replace(/\D/g, '');
    if (/^\s*\(?\+/.test(raw)) {
      if (!n.startsWith('81')) return ''; // 海外の番号は、けた数が決まっていない
      n = `0${n.slice(2).replace(/^0/, '')}`;
    }
    const now = `今は${n.length}けたです。`;
    if (!n.startsWith('0')) return /^[5-9]0\d{8}$/.test(n) ? '電話番号の最初の「0」が抜けていませんか。' : '電話番号は「0」から始まります。市外局番から入れてください。';
    if (/^000\d{7,8}$/.test(n)) return ''; // 練習で入れる「000-0000-0000」
    if (/^0800/.test(n)) return n.length === 11 ? '' : `0800の番号は11けたです。${now}`;
    if (/^0(120|570|990)/.test(n)) return n.length === 10 ? '' : `${n.slice(0, 4)}の番号は10けたです。${now}`;
    if (/^0[6-9]0/.test(n)) return n.length === 11 ? '' : `携帯電話の番号は11けたです。${now}`;
    if (/^050/.test(n)) return n.length === 11 ? '' : `050の番号は11けたです。${now}`;
    return n.length === 10 ? '' : `固定電話の番号は、市外局番から10けたです。${now}`;
  }

  /* おかしい所の説明。なければ空。電話番号と名前などが混ざっていてもよい */
  function check(value) {
    let text = String(value || '').trim();
    if (!text) return '';
    const mails = text.match(/[^\s、。；;：:（）()「」<>＜＞／]*[@＠][^\s、。；;：:（）()「」<>＜＞／]*/g) || [];
    if (!mails.length) mails.push(...text.split(/[\s、。；;：:（）()「」]+/).filter(x => /^[a-z][\w-]*(\.[\w-]+)*\.(jp|com|net|org|info)$/i.test(x) && !/^www\./i.test(x)));
    for (const m of mails) {
      const bad = mail(m);
      if (bad) return bad;
      text = text.replace(m, '\n');
    }
    text = text.normalize('NFKC').replace(DASH, '-').replace(/https?:\S+/g, '\n').replace(/\d{1,2}:\d{2}/g, '\n').replace(/〒\s*\d{3}-?\d{4}/g, '\n').replace(/(内線|ext\.?)[\s:]*\d+/gi, '\n');
    const only = /^[\d\s()+-]+$/.test(text.trim()); // 数字だけのときは、短くても電話番号とみなす
    for (const run of text.match(/\(?\+?\(?\d[\d() -]*/g) || []) {
      const count = x => x.replace(/\D/g, '').length;
      const parts = count(run) > 13 ? run.split(/\s+/).filter(x => count(x)) : [run];
      for (const x of parts) {
        if (!only && count(x) < 6) continue;
        const bad = phone(x);
        if (bad) return bad;
      }
    }
    return '';
  }

  window.okContact = {
    /* 「このまま進む」と答えたものは、画面を開いている間は知らせない */
    check: v => (okValues.has(String(v || '').trim()) ? '' : check(v)),
    ask(value, onFix, onGo) {
      const bad = this.check(value);
      if (!bad) { onGo(); return; }
      okAsk(`${bad}\n打ち間違いがないか、確かめてください。`, () => { okValues.add(String(value).trim()); onGo(); }, { title: '⚠️ 連絡先を確かめてください', yes: 'このまま進む', no: '直す', onNo: onFix });
      document.getElementById('ask-dialog').classList.add('ask-num');
    },
    /* 入力欄の下の知らせ。打っている間は出さず、欄を離れたときに出す。直ったらすぐ消す */
    watch(input, box) {
      const show = () => { const bad = this.check(input.value); box.textContent = bad && `⚠️ ${bad}`; box.hidden = !bad; };
      input.addEventListener('change', () => setTimeout(show, 250)); // すぐ出すと、押しかけたボタンの位置がずれて空振りする
      input.addEventListener('input', () => { if (!box.hidden) show(); });
      show();
      return show;
    }
  };
})();

/* 避難所の名前の書き方が、避難所の一覧（hinanjo.js）や、ほかの班の記録と少しだけ違うものを探す。
   名前が違うと別の避難所として数えるため。決めるのは人なので、知らせるだけで、自動では直さない */
(() => {
  const KEY = document.currentScript.dataset.key.replace('num_ok', 'name_ok'); // 「この名前で合っている」の記憶
  const raw = v => String(v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const TYPES = [['こうとうがっこう', '高等学校'], ['しょうがっこう', '小学校'], ['ちゅうがっこう', '中学校'], ['こうみんかん', '公民館'], ['たいいくかん', '体育館'], ['ほいくえん', '保育園'], ['ほいくしょ', '保育所']];
  const SAME = { 髙: '高', 﨑: '崎', 澤: '沢', 濱: '浜', 嶋: '島', 齋: '斎', 齊: '斉', 冨: '富', 邊: '辺', 邉: '辺', 廣: '広', 國: '国', 學: '学', 舘: '館', ヶ: 'が', ヵ: 'か' };
  const NUM = '一二三四五六七八九';
  const APART = /^[0-9東西南北中小大上下新旧前後左右内外高]+$/; // ここだけが違うなら、別の避難所とみる（東部と西部、小学校と中学校など）
  const own = () => (window.okArea ? okArea.own() : []); // 本部が「最初の設定」で加えた、一覧にない避難所
  const munis = () => [...new Set([...(window.JDAT_SHELTERS || { munis: [] }).munis, ...own().map(x => x[1])])];

  /* 書き方の違いをならす。画面には出さない */
  function canon(name) {
    let s = raw(name).replace(/[（(【].*?[）)】]/g, '') || raw(name);
    s = s.replace(/[髙﨑澤濱嶋齋齊冨邊邉廣國學舘ヶヵ]/g, c => SAME[c]).replace(/[ァ-ヴ]/g, c => String.fromCharCode(c.charCodeAt(0) - 96)).replace(/[・、。,.\-‐－―ー〜~_/]/g, '');
    s = s.replace(/第([一二三四五六七八九])/g, (_, c) => `第${NUM.indexOf(c) + 1}`);
    TYPES.forEach(([k, v]) => { s = s.split(k).join(v); });
    munis().forEach(m => { if (s.startsWith(`${m}立`)) s = s.slice(m.length + 1); });
    return s.replace(/^(富山|岡山)?県立|^[市町]立(?!山)/, '').replace(/高校/g, '高等学校').replace(/([^0-9])小$/, '$1小学校').replace(/([^0-9])中$/, '$1中学校');
  }
  /* 全部ひらがなで書かれた名前なら、その読み */
  function kana(c) {
    let s = c;
    TYPES.forEach(([k, v]) => { s = s.split(v).join(k); });
    return /^[ぁ-ん]{4,}$/.test(s) ? s : '';
  }
  /* 「こう南中」のように、漢字とひらがなが混ざった名前。漢字は一覧の名前と、ひらがなは読みと合わせる */
  function mixed(c) {
    const parts = c.replace(TAIL, '').match(/[ぁ-ん]+|[^ぁ-ん]+/g) || [];
    if (!parts.some(x => /[ぁ-ん]/.test(x)) || (!parts.some(x => /[一-龠々]/.test(x)) && c.replace(TAIL, '').length < 3)) return null;
    const lit = x => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const tail = (c.match(TAIL) || [''])[0];
    const read = (TYPES.find(t => t[1] === tail) || [tail])[0].replace('館', 'かん').replace('会', 'かい');
    const isKana = x => /[ぁ-ん]/.test(x);
    return {
      c: new RegExp(`^${parts.map(x => (isKana(x) ? `.{1,${x.length}}` : lit(x))).join('')}${tail}$`),
      y: new RegExp(`^${parts.map(x => (isKana(x) ? x : `.{1,${x.length * 4}}`)).join('')}${tail === '高等学校' ? '(?:こうとうがっこう|こうこう)' : read}$`)
    };
  }
  /* 何文字違うか（隣どうしの入れ替わりは1文字と数える） */
  function distance(a, b) {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
    return d[a.length][b.length];
  }
  const TAIL = /(小学校|中学校|高等学校|公民館|体育館|保育園|保育所|せんた|会館|館)$/;

  /* どれくらい近いか。0は書き方だけの違い。近くなければ null */
  function near(a, b) {
    if (a === b) return 0;
    const [s, l] = a.length <= b.length ? [a, b] : [b, a];
    const [hs, hl] = [s.replace(TAIL, ''), l.replace(TAIL, '')];
    if (hs.length === 1 && hl.length === 2 && hs.length < s.length && s.slice(1) === l.slice(2)) return hl.includes(hs) && !APART.test(hl.replace(hs, '')) ? 2.5 : null; // 「奥小学校」など
    if (hs.length < 2) return null;
    if (l.startsWith(s)) return 1; // 後ろが足りない
    if (l.includes(s) && s.length >= 4) return 1.5; // 前が足りない
    let i = 0;
    while (s[i] === l[i]) i++;
    let k = 0;
    while (k < s.length - i && s[s.length - 1 - k] === l[l.length - 1 - k]) k++;
    const x = s.slice(i, s.length - k), y = l.slice(i, l.length - k);
    if (x && y && APART.test(x) && APART.test(y)) return null;
    const n = distance(a, b);
    return n <= (s.length >= 7 ? 2 : 1) && n <= Math.max(hs.length, hl.length) / 2 ? 1 + n : null;
  }

  let table = null;
  let from = null; // どの名簿から作ったか（本部の準備のページでは、県を選ぶと名簿が替わる）
  function rows() {
    const d = window.JDAT_SHELTERS;
    if (!d) return [];
    if (from !== d) { from = d; table = null; }
    if (!table) table = d.rows.map((r, i) => ({ name: r[1], muni: d.munis[r[0]], raw: raw(r[1]), c: canon(r[1]), y: (d.yomi || [])[i] || '' })).concat(own().map(([name, muni]) => ({ name, muni, raw: raw(name), c: canon(name), y: '' })));
    return table;
  }
  const muniOf = v => { const m = raw(v); return munis().find(x => x === m || x.slice(0, -1) === m) || ''; };
  const listed = (name, muni) => rows().some(r => r.raw === raw(name) && (!raw(muni) || r.muni === muniOf(muni)));

  /* 一覧の中の、近い名前（多くて3つ）。一覧にある名前、県外の市町村、近いものがないときは空 */
  function similar(name, muni) {
    const m = muniOf(muni);
    if (raw(name).length < 2 || (raw(muni) && !m) || listed(name, muni)) return [];
    const c = canon(name), k = kana(c), mix = mixed(c);
    const hits = [];
    rows().forEach(r => {
      if (m && r.muni !== m) { if (r.raw === raw(name)) hits.push([0.5, r]); return; } // 市町村だけが違う
      let n = near(c, r.c);
      if (k && r.y) { const q = k === r.y ? 0 : distance(k, r.y) <= (k.length >= 9 ? 2 : 1) ? 2 : null; if (q !== null && (n === null || q < n)) n = q; }
      if (mix && (n === null || n > 1) && mix.c.test(r.c) && mix.y.test(r.y)) n = 1;
      if (n !== null) hits.push([n, r]);
    });
    hits.sort((a, b) => a[0] - b[0]);
    const best = hits.length ? hits[0][0] : 0;
    return hits.filter(h => h[0] <= best + 1).slice(0, 3).map(h => ({ name: h[1].name, muni: h[1].muni }));
  }

  const readOk = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const idOf = (...v) => v.map(raw).join('|');

  window.okNames = {
    /* まだ「合っている」と答えていないものだけ */
    open: (name, muni) => (readOk().includes(idOf(muni, name)) ? [] : similar(name, muni)),
    accept(...v) { try { localStorage.setItem(KEY, JSON.stringify([...readOk(), idOf(...v)].slice(-300))); } catch (e) { /* 覚えられなければ、また知らせる */ } },
    listed,
    similar,
    /* 総括表用：集まった記録の中で、同じ避難所かもしれない名前の組。list は [{ name, muni }] */
    pairs(list) {
      const all = [...new Map(list.filter(x => raw(x.name)).map(x => [idOf(x.muni, x.name), x])).values()];
      const ok = readOk();
      const out = [];
      all.forEach((a, i) => all.slice(i + 1).forEach(b => {
        if (raw(a.name) === raw(b.name)) return; // 市町村の書き方だけの違いは、同じ避難所として数えている
        if (raw(a.muni) && raw(b.muni) && (muniOf(a.muni) || raw(a.muni)) !== (muniOf(b.muni) || raw(b.muni))) return;
        if (listed(a.name, a.muni) && listed(b.name, b.muni)) return; // どちらも一覧にあるなら、別の避難所
        const hit = (x, y) => similar(x.name, x.muni).some(s => raw(s.name) === raw(y.name));
        if (near(canon(a.name), canon(b.name)) === null && !hit(a, b) && !hit(b, a)) return;
        if (!ok.includes(idOf(a.name, b.name)) && !ok.includes(idOf(b.name, a.name))) out.push([a, b]);
      }));
      return out;
    }
  };
})();
