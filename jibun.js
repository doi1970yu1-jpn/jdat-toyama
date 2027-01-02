/* 追加：トップページの「班・名前」。ここで登録すると、アセスメント入力が読んで、記録の記入者に入れる。
   この端末の中だけに残す（保存する所と形は、アセスメント入力の記入者の登録と同じ）。画面に出すのは cloud.js の paintName() */
(function () {
  const KEY = 'toyama_plus_saishi_2_1_authors_v1';
  const WAS = 'toyama_plus_saishi_2_1_author_was_v1'; // 直す前の内容。書いている途中の記録にも入れるために、アセスメント入力が読んで消す
  const ROLES = [['1', '歯科医師'], ['2', '歯科衛生士'], ['3', 'その他']];
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.onclick = go; return b; };
  const write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } };
  function read() {
    let d = {};
    try { d = JSON.parse(localStorage.getItem(KEY)) || {}; } catch (e) { /* 初めから */ }
    const list = Array.isArray(d.list) ? d.list : [];
    return { list, current: list.some(a => a.id === d.current) ? d.current : list[0] ? list[0].id : null };
  }
  const me = () => { const d = read(); return d.list.find(a => a.id === d.current); };
  /* 前の災害の「3班」などが残っていて、今の災害の班の中にないとき */
  const oldTeam = a => { const t = okArea.info().teams; return t.length > 0 && /JDAT\s*[^\s]{1,12}班/.test(a.org || '') && !t.some(x => a.org.includes(x)); };

  const box = el('div', '', 'me');
  let editing = null; // 開いていないとき null。新しい人は ''
  let done = '';

  function keep(d, before) {
    if (!write(KEY, d)) return false;
    setTimeout(() => window.okCloud && okCloud.hello());
    try { if (!localStorage.getItem(WAS)) localStorage.setItem(WAS, JSON.stringify(before || {})); } catch (e) { /* 次に書く記録からは、新しい内容が入る */ }
    return true;
  }

  function form() {
    const { list } = read();
    const a = list.find(x => x.id === editing) || {};
    const f = el('form');
    f.autocomplete = 'off';
    const field = (label, node) => { const l = el('label', label); l.append(node); f.append(l); return node; };
    const text = (v, hint) => { const i = el('input'); i.type = 'text'; i.maxLength = 80; i.value = v || ''; if (hint) i.placeholder = hint; return i; };
    if (list.length) {
      const who = el('select');
      list.forEach(x => who.append(new Option(x.name, x.id)));
      who.append(new Option('＋ 別の人を登録する', ''));
      who.value = editing;
      who.onchange = () => {
        const d = read();
        const before = me();
        if (who.value && who.value !== d.current) keep({ ...d, current: who.value }, before);
        open(who.value);
      };
      field('記入する人', who);
    }
    const org = text(a.id ? a.org : okOrg.homeText());
    const team = el('label', '班・所属');
    team.append(okOrg.picker(() => org.value, v => { org.value = v; }), org);
    org.setAttribute('aria-label', '班・所属（書き足せます）');
    org.oninput = () => okOrg.sync();
    f.append(team, el('p', '大学や病院の名前は、上の欄に書き足せます。', 'me-s'));
    const name = field('氏名', text(a.name));
    const role = el('select');
    role.append(new Option('選んでください', ''), ...ROLES.map(([v, t]) => new Option(t, v)));
    role.value = a.role || '';
    field('職種', role);
    const other = field('その他の職種名', text(a.other));
    const more = () => { other.parentElement.hidden = role.value !== '3'; };
    role.onchange = more;
    more();
    const tel = field('連絡先', text(a.contact, '例：携帯電話の番号'));
    const err = el('p', '', 'me-err');
    err.setAttribute('role', 'alert');
    const save = el('button', '登録する', 'me-go');
    let sure = ''; // 「打ち間違いではない」と、もう一度押して答えた連絡先
    f.append(el('p', `${window.okCloud && okCloud.TRIAL ? '試験中は、架空の名前にしてください。' : ''}本部とつなぐと、班と氏名が本部に届きます。連絡先は、報告した記録と一緒に届きます。`, 'me-s'), err, save, button('閉じる', () => close()));
    if (a.id) f.append(button('この人の登録を消す', () => {
      if (!confirm(`「${a.name}」の登録を消しますか？\n書いた記録は消えません。`)) return;
      const d = read();
      d.list = d.list.filter(x => x.id !== a.id);
      if (write(KEY, d)) { okCloud.gone(a.id); close('登録を消しました。'); }
    }, 'me-del'));
    f.onsubmit = e => {
      e.preventDefault();
      const v = i => i.value.trim();
      if (!v(name)) { err.textContent = '氏名を入れてください。'; name.focus(); return; }
      const bad = okContact.check(v(tel));
      if (bad && sure !== v(tel)) { sure = v(tel); err.textContent = `⚠️ ${bad} 合っていれば、もう一度「登録する」を押してください。`; tel.focus(); return; }
      const next = { id: a.id || `ok_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, name: v(name), org: v(org), role: role.value, other: role.value === '3' ? v(other) : '', contact: v(tel), at: Date.now() };
      const d = read();
      const before = me();
      const i = d.list.findIndex(x => x.id === next.id);
      if (i === -1) d.list.push(next); else d.list[i] = next;
      if (!keep({ ...d, current: next.id }, before)) { err.textContent = '⚠️ この端末に残せませんでした。'; return; }
      close('✓ 登録しました。');
    };
    return f;
  }

  /* 狭い画面でも、文の切れ目で折り返す */
  const only = () => { const p = el('p', '', 'me-s me-only'); p.append(el('span', '避難所で書く方だけ。'), el('span', '本部の方は不要です')); return p; };

  function paint() {
    const a = me();
    const parts = [];
    if (a) {
      const line = el('div', '', 'me-line');
      const who = el('span');
      if (a.org) who.append(el('small', a.org));
      who.append(el('strong', `👤 ${a.name}`));
      line.append(who);
      if (editing === null) line.append(button('直す', () => open(a.id), 'me-fix'));
      parts.push(line);
      if (oldTeam(a)) parts.push(el('p', '⚠️ 今の災害の班を、選び直してください。', 'me-err'));
    } else if (editing === null) parts.push(button('こちらで班・名前等を登録', () => open(''), 'me-go'), only());
    if (done) { const p = el('p', done, 'me-s'); p.setAttribute('role', 'status'); parts.push(p); }
    if (editing !== null) parts.push(form());
    box.replaceChildren(...parts);
  }
  function open(id) { editing = id === undefined ? (me() || { id: '' }).id : id; done = ''; paint(); }
  function close(text) { editing = null; done = text || ''; paint(); box.scrollIntoView({ block: 'center' }); }

  document.head.append(el('style', `.me{font-size:15px}.me-line{display:flex;align-items:center;gap:10px}.me-line span{flex:1;min-width:0;overflow-wrap:anywhere}.me-line small,.me-line strong{display:block}.me-line small{font-size:14px;line-height:1.4}.me p{margin:4px 0}.me-s{color:#334155;font-size:14px;line-height:1.5}.me-only span{display:inline-block}.me-err{color:#991b1b;font-weight:700}.me-err:empty{display:none}
.me button{box-sizing:border-box;width:100%;min-height:48px;margin-top:8px;padding:6px 12px;border:2px solid #334155;border-radius:10px;background:#fff;color:#0f172a;font:inherit;font-size:16px;font-weight:700;cursor:pointer}.me button.me-go{border-color:#0369a1;background:#0369a1;color:#fff;font-size:17px}.me button.me-fix{flex:none;width:auto;min-height:44px;margin:0;border-width:1px;font-size:15px}.me button.me-del{border:0;background:none;color:#991b1b;font-size:15px;text-decoration:underline}
.me form{margin-top:8px;padding-top:6px;border-top:1px solid #86efac}.me label{display:block;margin:10px 0 0;font-weight:700}.me label[hidden]{display:none}.me input,.me form>label>select{display:block;box-sizing:border-box;width:100%;min-height:48px;margin-top:4px;padding:8px 10px;border:1px solid #64748b;border-radius:8px;background:#fff;color:#0f172a;font:inherit;font-size:16px;font-weight:400}
.me button:focus-visible,.me input:focus-visible,.me select:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}`));
  window.okMe = { box, paint, open, has: () => !!me(), editing: () => editing !== null };
  paint();
  addEventListener('pageshow', () => { if (editing === null) paint(); }); // アセスメント入力で直して戻ったとき
  const linked = () => { if (location.hash !== '#me') return; if (editing === null) open(); box.scrollIntoView({ block: 'start' }); };
  addEventListener('load', linked);
  addEventListener('hashchange', linked);
})();
