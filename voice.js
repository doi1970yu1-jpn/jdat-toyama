/* 追加：トップページの「ご意見箱」。「送る」を押した文だけを本部の表（ご意見シート）へ送る。届いた文は、アプリには出さない。
   電波がないときは端末に残し、次にトップページを開いてつながったときに送る */
(function () {
  const READY = false; // 受け取る側（Googleの表）の用意ができたら true にする。false の間は何も出さず、何も送らない
  const KEY = 'toyama_plus_saishi_2_1_voice_v1'; // 「すべて消す」で一緒に消える名前にしている
  const at = document.getElementById('voice');
  if (!at || !(READY || window.okVoiceTest)) return;
  const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  const save = list => { try { localStorage.setItem(KEY, JSON.stringify(list)); return true; } catch (e) { return false; } };
  const el = (tag, text, className) => { const n = document.createElement(tag); if (text) n.textContent = text; if (className) n.className = className; return n; };
  const newId = () => `voice_${Array.from(crypto.getRandomValues(new Uint8Array(12)), b => b.toString(16).padStart(2, '0')).join('')}`;
  /* 電話番号のような数字（0か81で始まる10〜12桁。全角・ハイフン・空白まじりも）が入っていたら、送る前に止める */
  const hasTel = s => /(^|\D)(0|81)\d{9,10}(\D|$)/.test(s.normalize('NFKC').replace(/[\s()‐－ー−–—-]/g, ''));

  const status = el('p', '', 'vo-state');
  status.setAttribute('role', 'status');
  const say = (text, wait) => { status.textContent = text; status.hidden = !text; status.classList.toggle('wait', !!wait); };

  let busy = false;
  async function flush() {
    if (busy || !read().length) return;
    busy = true;
    let sent = 0;
    let error = '';
    while (read().length) {
      const v = read()[0];
      try { await okCloud.call({ do: 'voice', ...v }); } catch (e) { error = e.message; break; }
      save(read().filter(x => x.id !== v.id));
      sent += 1;
    }
    busy = false;
    const left = read().length;
    if (left) say(`まだ届いていません（${error}）。書いた内容は、この端末に残っています。電波のある所でこのページを開くと、自動で送ります。`, true);
    else if (sent) say('✓ 届きました。ありがとうございました。');
  }

  function form(title, build) {
    const d = el('details');
    const f = el('form');
    const msg = el('div', '', 'vo-msg');
    msg.setAttribute('role', 'alert');
    const take = build(f);
    const go = el('button', '送る', 'vo-go');
    f.append(msg, go);
    f.onsubmit = e => {
      e.preventDefault();
      const v = take();
      const bad = v.error || (hasTel(`${v.text || ''} ${v.erase || ''}`) ? '電話番号のような数字が入っています。消してから送ってください' : '');
      msg.textContent = bad;
      if (bad) return;
      if (!save([...read(), { id: newId(), ...v }])) { msg.textContent = 'この端末に残せませんでした。もう一度押してください'; return; }
      f.reset();
      f.querySelectorAll('[aria-pressed]').forEach(b => b.setAttribute('aria-pressed', 'false'));
      d.open = false;
      say('送っています…', true);
      status.scrollIntoView({ block: 'center' });
      flush();
    };
    d.append(el('summary', title), f);
    return d;
  }

  const field = (label, node, max) => { const l = el('label', label); node.maxLength = max; l.append(node); return l; };
  function choices(f, title, list, many) {
    const g = el('div', '', 'vo-pick');
    g.setAttribute('role', 'group');
    g.setAttribute('aria-label', title);
    list.forEach(t => {
      const b = el('button', t);
      b.type = 'button';
      b.setAttribute('aria-pressed', 'false');
      b.onclick = () => {
        const now = b.getAttribute('aria-pressed') === 'true';
        if (!many) g.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', 'false'));
        b.setAttribute('aria-pressed', String(!now));
      };
      g.append(b);
    });
    f.append(el('b', title), g);
    return () => [...g.querySelectorAll('[aria-pressed="true"]')].map(b => b.textContent).join('、');
  }

  const erase = form('🗑️ 消してほしい記録を連絡する', f => {
    const name = el('input');
    const day = el('input');
    const note = el('textarea');
    day.placeholder = '例：12月30日の夕方';
    f.append(el('p', '避難所の名前と、書いた日で探します。間違えて入れた名前や電話番号は、ここには書かないでください。'),
      field('避難所の名前', name, 80), field('書いた日・だいたいの時刻', day, 60), field('ほかに伝えること（なくてもよい）', note, 120));
    return () => ({ error: name.value.trim() && day.value.trim() ? '' : '避難所の名前と、書いた日を入れてください', erase: `${name.value.trim()}／${day.value.trim()}${note.value.trim() ? `／${note.value.trim()}` : ''}` });
  });
  const idea = form('✏️ 使いやすさ・改善してほしい所を送る', f => {
    const ease = choices(f, '1. 使いやすかったですか？', ['とても', 'まあまあ', '少し使いにくい', '使いにくい']);
    const lost = choices(f, '2. 迷った所はどこですか？（いくつでも）', ['最初の画面', '避難所を選ぶ', '質問に答える', '書きもれの確認', '本部への報告', '集計', 'その他'], true);
    const text = el('textarea');
    f.append(field('3. 直してほしい所、あったらよいもの', text, 1000), el('p', 'お名前は要りません。患者さんや避難所の方のことは書かないでください。'));
    return () => { const v = { ease: ease(), lost: lost(), text: text.value.trim() }; return { error: v.ease || v.lost || v.text ? '' : 'どれか1つは答えてください', ...v }; };
  });

  at.append(el('h2', '📮 ご意見箱'),
    el('p', '間違えて本物の名前や携帯電話番号などの個人情報を入れてしまった方は、こちらに連絡ください。消去は、こちらからしかできません。', 'vo-note'),
    erase, idea, status);
  at.hidden = false;
  say('');
  if (read().length) say('まだ届いていないご意見があります。つながると、自動で送ります。', true);
  document.head.append(el('style', `
    #voice { margin: 18px 0; padding: 12px 14px; border: 2px solid #b45309; border-radius: 12px; background: #ffffff; }
    #voice h2 { margin: 0 0 6px; font-size: 19px; }
    #voice p { margin: 6px 0; font-size: 15px; }
    #voice .vo-note { padding: 8px 10px; border-left: 4px solid #b91c1c; border-radius: 4px; background: #fef2f2; color: #7f1d1d; font-weight: 700; }
    #voice details { margin: 10px 0 0; border: 1.5px solid #64748b; border-radius: 10px; }
    #voice summary { box-sizing: border-box; min-height: 48px; padding: 10px 12px; font-size: 16px; font-weight: 700; line-height: 1.5; cursor: pointer; }
    #voice details[open] summary { border-bottom: 1px solid #cbd5e1; }
    #voice form { padding: 8px 12px 14px; }
    #voice form > b, #voice label { display: block; margin-top: 12px; font-size: 15px; font-weight: 700; }
    #voice input, #voice textarea { display: block; box-sizing: border-box; width: 100%; margin-top: 4px; padding: 9px 10px; border: 1.5px solid #64748b; border-radius: 8px; background: #ffffff; color: #0f172a; font: inherit; font-size: 17px; font-weight: 400; }
    #voice textarea { min-height: 84px; }
    #voice .vo-pick { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 6px; }
    #voice .vo-pick button { min-height: 44px; padding: 6px 12px; border: 1.5px solid #64748b; border-radius: 10px; background: #ffffff; color: #0f172a; font: inherit; font-size: 15px; font-weight: 700; cursor: pointer; }
    #voice .vo-pick button[aria-pressed="true"] { border-color: #0369a1; background: #0369a1; color: #ffffff; }
    #voice .vo-pick button[aria-pressed="true"]::before { content: '✓ '; }
    #voice .vo-go { width: 100%; min-height: 52px; margin-top: 12px; border: 0; border-radius: 10px; background: #0369a1; color: #ffffff; font: inherit; font-size: 18px; font-weight: 700; cursor: pointer; }
    #voice .vo-msg { margin-top: 8px; color: #b91c1c; font-weight: 700; }
    #voice .vo-state { padding: 10px 12px; border: 2px solid #15803d; border-radius: 10px; background: #f0fdf4; font-weight: 700; }
    #voice .vo-state.wait { border-color: #b45309; background: #fffbeb; }
    #voice :focus-visible { outline: 3px solid #f59e0b; outline-offset: 2px; }`));
  window.addEventListener('load', () => setTimeout(flush, 500));
  window.addEventListener('online', flush);
})();
