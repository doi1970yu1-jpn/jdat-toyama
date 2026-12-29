/* 追加：練習中は、どの画面でも上に「練習中」の帯を出し、画面の色も変える（入力と総括表で共通）。
   is：今が練習中かどうか、end：練習を終わる処理、lock：練習中は書き換えられないようにする欄 */
window.okPractice = {
  watch(is, end, lock) {
    const bar = document.createElement('div');
    bar.id = 'ok-prac';
    bar.setAttribute('role', 'status');
    const text = document.createElement('div');
    const b = document.createElement('b');
    b.textContent = '🧪 練習中';
    const s = document.createElement('span');
    s.textContent = '架空です。本部には送られません';
    text.append(b, s);
    const stop = document.createElement('button');
    stop.type = 'button';
    stop.textContent = '練習を終わる';
    stop.onclick = () => { end(); paint(); };
    bar.append(text, stop);
    const css = document.createElement('style');
    css.textContent = `
      #ok-prac { display: none; }
      @media screen {
        body.ok-prac { padding-top: var(--prac, 56px) !important; }
        body.ok-prac #ok-prac { position: fixed; top: 0; left: 0; right: 0; z-index: 400; display: flex; align-items: center; justify-content: space-between; gap: 10px; box-sizing: border-box; min-height: 56px; padding: 6px 12px; border-bottom: 4px solid #7c2d12; background: #fb923c; color: #1c0a00; font-family: system-ui, sans-serif; font-size: 14px; line-height: 1.35; }
        #ok-prac b { display: block; font-size: 20px; }
        #ok-prac button { flex: none; min-height: 40px; padding: 4px 12px; border: 2px solid #7c2d12; border-radius: 8px; background: #ffffff; color: #7c2d12; font: inherit; font-weight: 700; cursor: pointer; }
        body.ok-prac #ok-home, body.ok-prac #toolbar, body.ok-prac #rt-floating-bar, body.ok-prac [id$="-drawer"] { top: var(--prac, 56px) !important; }
        body.ok-prac #ok-home { background: #fff1e0; }
        body.ok-prac::after { content: ''; position: fixed; inset: 0; z-index: 399; border: 6px solid #fb923c; pointer-events: none; }
      }
      @media print { body.ok-prac::after { content: '練習'; position: fixed; top: 38%; left: 0; right: 0; color: rgba(194, 65, 12, .28); font: 700 90px system-ui, sans-serif; letter-spacing: .3em; text-align: center; transform: rotate(-20deg); } }`;
    document.head.append(css);
    document.body.append(bar);
    let was = null;
    const title = document.title;
    function paint() {
      const now = !!is();
      if (now === was) return;
      was = now;
      document.body.classList.toggle('ok-prac', now);
      document.title = now ? `【練習中】${title}` : title;
      document.querySelectorAll(lock || '#none').forEach(e => e.setAttribute('contenteditable', String(!now)));
      size();
    }
    const size = () => { if (was) document.documentElement.style.setProperty('--prac', `${bar.offsetHeight}px`); };
    window.addEventListener('resize', size);
    setInterval(paint, 400);
    paint();
    return paint;
  }
};
