/* 追加：本部が決めた「使う避難所」。「本部の準備」のページで登録すると、つないだ端末に自動で届く（cloud.js）。
   届いた端末では、避難所を選ぶ画面にその避難所だけを出す。圏外でも、前に届いた分を使う */
(function () {
  /* 災害ごとの県（「富山県」や「富山県、岡山県」）。cloud.js が、つないだ災害に合わせて書く。
     名簿（hinanjo*.js）は、画面を開いたときに、この県のものだけを使う。何も決まっていなければ富山県 */
  const PREF = 'toyama_plus_pref_v1';
  const ALL = window.JDAT_PREFS || {};
  function wanted() {
    let v = '';
    try { v = localStorage.getItem(PREF) || ''; } catch (e) { /* なければ富山県 */ }
    const names = [...new Set(v.split(/[、,]/).map(x => x.trim()))].filter(x => (window.JDAT_PREFS ? ALL[x] : /[都道府県]$/.test(x)));
    return names.length ? names : ['富山県'];
  }
  const merge = names => {
    const parts = names.map(p => ALL[p]).filter(Boolean);
    return parts.length < 2 ? parts[0] : parts.reduce((a, d) => ({
      date: a.date === d.date ? a.date : `${a.date}・${d.date}`, munis: [...a.munis, ...d.munis], extra: [...(a.extra || []), ...(d.extra || [])], credit: [...(a.credit || []), ...(d.credit || [])],
      rows: [...a.rows, ...d.rows.map(r => [r[0] + a.munis.length, ...r.slice(1)])], yomi: [...a.yomi, ...d.yomi]
    }));
  };
  const prefs = wanted();
  if (window.JDAT_PREFS) window.JDAT_SHELTERS = merge(prefs);

  const KEY = 'toyama_plus_area_v1'; // 「すべて消す」では消えない（本部とつなぐパスワードと同じ）
  const norm = v => String(v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const same = (a, b) => norm(a[0]) === norm(b[0]) && norm(a[1]) === norm(b[1]);
  const text = (v, n) => [...String(v || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, n).join('');
  const base = () => window.JDAT_SHELTERS || { munis: [], rows: [] };
  const unique = list => [...new Map(list.map(x => [`${norm(x[1])}|${norm(x[0])}`, x])).values()];

  function get() {
    try {
      const a = JSON.parse(localStorage.getItem(KEY));
      return a && Array.isArray(a.list) && a.list.length ? a : null;
    } catch (e) { return null; }
  }

  /* 避難所を選ぶ画面に渡す一覧。形は hinanjo.js と同じで、決めた避難所だけを入れる */
  function data() {
    const a = get();
    const d = base();
    if (!a) return window.JDAT_SHELTERS;
    const munis = [...new Set([...d.munis, ...a.list.map(x => x[1])])];
    const rows = [];
    a.list.forEach(x => {
      const hits = d.rows.filter(r => same(x, [r[1], d.munis[r[0]]]));
      if (hits.length) rows.push(...hits); else rows.push([munis.indexOf(x[1]), x[0], '', null, null, 0, '']);
    });
    return { ...d, munis, rows };
  }

  function clear() { try { localStorage.removeItem(KEY); } catch (e) { /* 消せないときはそのまま */ } }

  /* 災害の名前と、班の名前 { name, teams: [] } */
  const INFO = 'toyama_plus_info_v1';
  function info() {
    try { const i = JSON.parse(localStorage.getItem(INFO)); if (i && Array.isArray(i.teams)) return i; } catch (e) { /* なければ空 */ }
    return { name: '', teams: [] };
  }

  window.okArea = {
    prefs, // 今この画面で使っている名簿の県
    use(names) { this.prefs = names; window.JDAT_SHELTERS = merge(names); }, // 本部の準備のページで、県を選び替えたとき
    setPref(v) { try { if (v) localStorage.setItem(PREF, v); else localStorage.removeItem(PREF); } catch (e) { /* 覚えられなければ、そのまま */ } },
    KEY, get, data, same, unique, text, info,
    clear() { clear(); try { localStorage.removeItem(INFO); } catch (e) { /* 消せないときはそのまま */ } },
    setInfo(name, teams, pref) {
      const next = { name: text(name, 60), teams: [...new Set(teams.map(x => text(x, 30)).filter(Boolean))], pref: text(pref, 60) };
      try { localStorage.setItem(INFO, JSON.stringify(next)); } catch (e) { /* 覚えられなければ、いつもの班を出す */ }
    },
    /* 本部から届いた一覧 [[避難所, 市町村], …] を覚える。空なら、県内すべてに戻す */
    set(list) {
      const next = unique((Array.isArray(list) ? list : []).filter(Array.isArray).map(x => [text(x[0], 80), text(x[1], 20)]).filter(x => x[0] && x[1]));
      if (!next.length) { clear(); return; }
      const now = get();
      if (now && JSON.stringify(now.list) === JSON.stringify(next)) return;
      try { localStorage.setItem(KEY, JSON.stringify({ list: next })); } catch (e) { /* 覚えられなければ、県内すべてを出す */ }
    },
    has: (name, muni) => { const a = get(); return !!a && a.list.some(x => same(x, [name, muni])); },
    /* 一覧にはなく、本部が手で加えた避難所。名前の打ち間違いを調べるとき（kensa.js）に使う */
    own() {
      const a = get();
      const d = base();
      return a && !this.editing ? a.list.filter(x => !d.rows.some(r => same(x, [r[1], d.munis[r[0]]]))) : [];
    }
  };
})();
