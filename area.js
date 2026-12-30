/* 追加：本部が最初に決めた「使う避難所」。決めた端末では、避難所を選ぶ画面にその避難所だけを出す。
   設定は「最初の設定」のページで作り、QRコードのリンクの中（#s=…）に入れて配る。通信はしない。
   パスワードや記録は、QRコードに入れない */
(function () {
  const KEY = 'toyama_plus_area_v1'; // 「すべて消す」では消えない（本部とつなぐパスワードと同じ）
  const norm = v => String(v || '').normalize('NFKC').replace(/\s+/g, '').toLowerCase();
  const same = (a, b) => norm(a[0]) === norm(b[0]) && norm(a[1]) === norm(b[1]);
  const text = (v, n) => [...String(v || '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim()].slice(0, n).join('');
  const base = () => window.JDAT_SHELTERS || { munis: [], rows: [] };

  /* 避難所1か所を4文字で表す。一覧の並びが変わっても、名前と市町村が同じなら同じ文字になる */
  const CH = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
  function mark(s) {
    let h = 2166136261;
    for (const b of new TextEncoder().encode(s)) h = Math.imul(h ^ b, 16777619) >>> 0;
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = (h ^ (h >>> 13)) >>> 0;
    return [0, 6, 12, 18].map(n => CH[(h >>> n) & 63]).join('');
  }
  const markOf = (name, muni) => mark(`${norm(muni)}|${norm(name)}`);
  const cut4 = s => s.match(/.{4}/g) || [];
  const to64 = s => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  const from64 = s => new TextDecoder('utf-8', { fatal: true }).decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0)));
  const unique = list => list.filter((x, i) => list.findIndex(y => same(x, y)) === i);

  /* 設定 { name, list: [[避難所, 市町村], …] } を、リンクに入れる文字にする。
     市町村の全部を選んだときは市町村だけを書き、一覧にない避難所だけ名前をそのまま入れる */
  function encode({ name, list }) {
    const { munis, rows } = base();
    const left = new Set(unique(list).map(x => markOf(...x)));
    const own = unique(list).filter(x => !rows.some(r => same(x, [r[1], munis[r[0]]])));
    own.forEach(x => left.delete(markOf(...x)));
    const whole = munis.filter((m, i) => { const all = rows.filter(r => r[0] === i).map(r => markOf(r[1], m)); return all.length > 1 && all.every(k => left.has(k)) && all.map(k => left.delete(k)); });
    const extra = name || own.length ? to64(JSON.stringify([text(name, 30), ...own.map(x => [text(x[0], 40), text(x[1], 12)])])) : '';
    const body = ['1', whole.map(mark).join(''), [...left].join(''), extra].join('.');
    return `${body}.${mark(body)}`;
  }

  /* 読めないものは、理由を投げる。missing は、この端末の一覧に見つからなかった数 */
  function decode(s) {
    const p = String(s).split('.');
    if (p.length !== 5 || p[0] !== '1' || mark(p.slice(0, 4).join('.')) !== p[4]) throw new Error('設定を読めませんでした。リンクが途中で切れているか、このツールのQRコードではありません。');
    const { munis, rows } = base();
    const all = rows.map(r => [r[1], munis[r[0]]]);
    const list = [];
    let missing = 0;
    cut4(p[1]).forEach(k => { const m = munis.find(x => mark(x) === k); if (m) list.push(...all.filter(x => x[1] === m)); else missing++; });
    const byMark = new Map(all.map(x => [markOf(...x), x]));
    cut4(p[2]).forEach(k => { if (byMark.has(k)) list.push(byMark.get(k)); else missing++; });
    let name = '';
    if (p[3]) {
      let own;
      try { [name, ...own] = JSON.parse(from64(p[3])); own = own.map(x => [text(x[0], 40), text(x[1], 12)]).filter(x => x[0] && x[1]); } catch (e) { throw new Error('設定を読めませんでした。'); }
      list.push(...own);
    }
    if (!list.length) throw new Error('この設定には、避難所が入っていません。');
    return { name: text(name, 30), list: unique(list), missing };
  }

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

  window.okArea = {
    KEY, get, data, encode, decode, same, unique, text,
    set(a) { try { localStorage.setItem(KEY, JSON.stringify({ name: a.name, list: a.list, at: new Date().toISOString() })); return true; } catch (e) { return false; } },
    clear() { try { localStorage.removeItem(KEY); } catch (e) { /* 消せないときはそのまま */ } },
    has: (name, muni) => { const a = get(); return !!a && a.list.some(x => same(x, [name, muni])); },
    /* 一覧にはなく、本部が手で加えた避難所。名前の打ち間違いを調べるとき（kensa.js）に使う */
    own() {
      const a = get();
      const d = base();
      return a && !this.editing ? a.list.filter(x => !d.rows.some(r => same(x, [r[1], d.munis[r[0]]]))) : [];
    }
  };
})();
