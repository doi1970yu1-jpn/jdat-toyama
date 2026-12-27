/* ホーム画面への置き方を、絵で1つずつ見せる（トップページと使い方のページで共通）。
   絵は説明用に描いたもので、実際の画面の写真ではない。iPhoneの手順は iOS 26 の画面に合わせ、前の版の形も添える */
(function () {
  const RED = '#dc2626';
  const svg = (w, h, inner) => `<svg viewBox="0 0 ${w} ${h}" aria-hidden="true" focusable="false">${inner}</svg>`;
  const line = 'fill="none" stroke="#1e293b" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
  const dots = (x, y, up, c = '#1e293b', r = 2.6) => [-8, 0, 8].map(d => `<circle cx="${up ? x : x + d}" cy="${up ? y + d : y}" r="${r}" fill="${c}"/>`).join('');
  const shareMark = (x, y, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})" ${line}><path d="M-5 -4h-5v15h20v-15h-5M0 4v-18M-5 -9l5 -5 5 5"/></g>`;
  const ring = (x, y, r) => `<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${RED}" stroke-width="4.5"/>`;
  /* スマホの形。中身は page（白い画面に、文の代わりの線） */
  const phone = inner => svg(150, 230, `<rect x="5" y="3" width="140" height="224" rx="20" fill="#1e293b"/><rect x="11" y="9" width="128" height="212" rx="15" fill="#ffffff"/>${inner}`);
  /* iPadの形。縁の幅だけ変え、中の位置はスマホの絵とそろえる */
  const tablet = inner => svg(150, 230, `<rect x="1" y="1" width="148" height="228" rx="12" fill="#1e293b"/><rect x="9" y="9" width="132" height="212" rx="5" fill="#ffffff"/>${inner}`);
  const text = [[70, 80], [86, 96], [102, 64], [118, 88]].map(([y, w]) => `<rect x="24" y="${y}" width="${w}" height="7" rx="3.5" fill="#cbd5e1"/>`).join('');
  const label = (x, y, t, size = 11) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="#1e293b" font-family="sans-serif">${t}</text>`;
  const menu = (y, rows) => `<rect x="18" y="${y}" width="114" height="${rows.length * 30 + 6}" rx="10" fill="#f8fafc" stroke="#94a3b8"/>` + rows.map(([mark, t, on], i) => {
    const cy = y + 18 + i * 30;
    return `${on ? `<rect x="21" y="${cy - 14}" width="108" height="28" rx="7" fill="#fef2f2" stroke="${RED}" stroke-width="3"/>` : ''}${mark(34, cy)}${t ? label(47, cy + 3.5, t, 9.4) : `<rect x="50" y="${cy - 3}" width="56" height="6" rx="3" fill="#cbd5e1"/>`}`;
  }).join('');
  const plus = (x, y) => `<g ${line} stroke-width="1.9"><rect x="${x - 7}" y="${y - 7}" width="14" height="14" rx="3.5"/><path d="M${x} ${y - 3.5}v7M${x - 3.5} ${y}h7"/></g>`;
  const none = (x, y) => `<circle cx="${x}" cy="${y}" r="5" fill="#cbd5e1"/>`;
  const share = (x, y) => shareMark(x, y + 1, 0.62);
  const bar = right => `<rect x="17" y="186" width="24" height="24" rx="12" fill="#e2e8f0"/><path d="M31 193l-5 5 5 5" ${line} stroke-width="2"/><rect x="45" y="186" width="58" height="24" rx="12" fill="#e2e8f0"/><rect x="55" y="195" width="38" height="6" rx="3" fill="#94a3b8"/>${right}`;
  const home = `<rect x="11" y="9" width="128" height="212" rx="15" fill="#dbeafe"/>${[[26, 34], [62, 34], [98, 34], [26, 72], [98, 72]].map(([x, y]) => `<rect x="${x}" y="${y}" width="26" height="26" rx="7" fill="#ffffff" stroke="#94a3b8"/>`).join('')}`;
  const icon = base => `<image href="${base}icon-192.png" x="62" y="72" width="26" height="26"/>${ring(75, 85, 23)}${label(49, 122, 'JDAT富山')}`;
  const inline = mark => svg(34, 34, mark).replace('<svg', '<svg class="ok-mark"');
  const addTop = t => `<rect x="17" y="28" width="116" height="118" rx="10" fill="#f8fafc" stroke="#94a3b8"/><rect x="28" y="66" width="24" height="24" rx="6" fill="#dbeafe" stroke="#94a3b8"/>${label(60, 82, 'JDAT富山', 10.5)}${t}`;

  const steps = base => ({
    iphone: ['iPhoneの方', 'Safari（青い方位磁石の絵のアプリ）で開いてから始めます。', [
      [phone(text + bar(`<circle cx="120" cy="198" r="13" fill="#e2e8f0"/>${dots(120, 198, false, '#1e293b', 2.2).replace(/cx="112"/, 'cx="114"').replace(/cx="128"/, 'cx="126"')}${ring(120, 198, 17)}`)), '画面の<b>右下</b>の「<b>…</b>」（点が3つ）を押す',
        `「…」がなく、画面の下の真ん中に ${inline(shareMark(17, 18, 0.95))} があれば、それを押して3へ`],
      [phone(text + menu(104, [[share, '共有', true], [none, ''], [none, '']])), `${inline(shareMark(17, 18, 0.95))}「<b>共有</b>」を押す`, '四角から上へ矢印が出ている絵です'],
      [phone(menu(48, [[none, ''], [none, ''], [plus, 'ホーム画面に追加', true], [none, '']])), '「<b>ホーム画面に追加</b>」を押す', '見当たらなければ、画面を下から上へなぞるか、「その他」を押す'],
      [phone(addTop(`<rect x="98" y="35" width="31" height="19" rx="9.5" fill="#0369a1"/><text x="113.5" y="48" font-size="10" font-weight="700" fill="#fff" text-anchor="middle" font-family="sans-serif">追加</text><rect x="94" y="31" width="39" height="27" rx="12" fill="none" stroke="${RED}" stroke-width="3.5"/><text x="26" y="118" font-size="7.5" fill="#1e293b" font-family="sans-serif">Webアプリとして開く</text><rect x="104" y="109" width="22" height="13" rx="6.5" fill="#22c55e"/><circle cx="119.5" cy="115.5" r="5" fill="#fff"/>`)), '右上の「<b>追加</b>」を押す', '「Webアプリとして開く」が出たら、緑色（オン）にしておく'],
      [phone(home + icon(base)), 'ホーム画面にできた「<b>JDAT富山</b>」を押して開く', '次からは、いつもこの絵から開きます']
    ]],
    ipad: ['iPadの方', 'Safari（青い方位磁石の絵のアプリ）で開いてから始めます。', [
      [tablet(`<rect x="38" y="20" width="58" height="20" rx="10" fill="#e2e8f0"/><rect x="48" y="27" width="38" height="6" rx="3" fill="#94a3b8"/>${shareMark(117, 31, 0.62)}${ring(117, 30, 14)}${text}`), `画面の<b>上</b>にある ${inline(shareMark(17, 18, 0.95))} を押す`, '四角から上へ矢印が出ている絵です。多くは右上にあります'],
      [tablet(menu(48, [[none, ''], [none, ''], [plus, 'ホーム画面に追加', true], [none, '']])), '「<b>ホーム画面に追加</b>」を押す', '見当たらなければ、画面を下から上へなぞるか、「その他」を押す'],
      [tablet(addTop(`<rect x="98" y="35" width="31" height="19" rx="9.5" fill="#0369a1"/><text x="113.5" y="48" font-size="10" font-weight="700" fill="#fff" text-anchor="middle" font-family="sans-serif">追加</text><rect x="94" y="31" width="39" height="27" rx="12" fill="none" stroke="${RED}" stroke-width="3.5"/><text x="26" y="118" font-size="7.5" fill="#1e293b" font-family="sans-serif">Webアプリとして開く</text><rect x="104" y="109" width="22" height="13" rx="6.5" fill="#22c55e"/><circle cx="119.5" cy="115.5" r="5" fill="#fff"/>`)), '右上の「<b>追加</b>」を押す', '「Webアプリとして開く」が出たら、緑色（オン）にしておく'],
      [tablet(home + icon(base)), 'ホーム画面にできた「<b>JDAT富山</b>」を押して開く', '次からは、いつもこの絵から開きます']
    ]],
    android: ['Androidの方（タブレットも同じ）', 'Chrome（赤・黄・緑の丸い絵のアプリ）で開いてから始めます。', [
      [phone(`<rect x="19" y="22" width="88" height="22" rx="11" fill="#e2e8f0"/><rect x="31" y="30" width="46" height="6" rx="3" fill="#94a3b8"/>${dots(122, 33, true, '#1e293b', 2.4)}${ring(122, 33, 15)}${text}`), '画面の<b>右上</b>の「<b>︙</b>」（点が縦に3つ）を押す', ''],
      [phone(menu(48, [[none, ''], [none, ''], [plus, 'ホーム画面に追加', true], [none, '']])), '「<b>ホーム画面に追加</b>」を押す', '見当たらなければ、画面を下から上へなぞる。「アプリをインストール」と出ることもあります'],
      [phone(addTop(`<rect x="66" y="108" width="60" height="22" rx="11" fill="#0369a1"/><text x="96" y="122.5" font-size="9.5" font-weight="700" fill="#fff" text-anchor="middle" font-family="sans-serif">インストール</text><rect x="62" y="104" width="68" height="30" rx="14" fill="none" stroke="${RED}" stroke-width="3.5"/>`)), '「<b>インストール</b>」か「<b>追加</b>」を押す', ''],
      [phone(home + icon(base)), 'ホーム画面にできた「<b>JDAT富山</b>」を押して開く', '次からは、いつもこの絵から開きます']
    ]]
  });

  const CSS = `.ok-oki details { margin: 10px 0 0; border: 1px solid #cbd5e1; border-radius: 10px; background: #f8fafc; padding: 0 12px; }
    .ok-oki summary { padding: 12px 0; font-size: 17px; font-weight: 700; cursor: pointer; }
    .ok-oki ol { list-style: none; margin: 0; padding: 0; }
    .ok-oki li { display: flex; flex-wrap: wrap; gap: 8px 12px; align-items: center; margin: 0; padding: 14px 0; border-top: 1px solid #cbd5e1; }
    .ok-oki li > svg { flex: none; width: 100px; height: auto; }
    .ok-oki li > div { flex: 1 1 6em; min-width: 0; overflow-wrap: anywhere; font-size: 17px; line-height: 1.6; }
    .ok-oki .no { display: flex; align-items: center; justify-content: center; width: 32px; height: 32px; margin-bottom: 4px; border-radius: 50%; background: #0369a1; color: #fff; font-weight: 700; }
    .ok-oki b { color: #b91c1c; }
    .ok-oki small { display: block; margin-top: 4px; font-size: 14px; color: #334155; }
    .ok-oki .ok-mark { width: 30px; height: 30px; vertical-align: middle; border: 1px solid #94a3b8; border-radius: 7px; background: #fff; }
    .ok-oki p { margin: 0 0 8px; }`;

  window.okikata = (base, which) => {
    const all = steps(base);
    return `<div class="ok-oki"><style>${CSS}</style>${Object.keys(all).filter(k => !which.length || which.includes(k)).map(k => {
      const [title, first, list] = all[k];
      return `<details data-os="${k}"><summary>${title}：絵で見る</summary><p>${first}</p><ol>${list.map(([pic, t, sub], i) => `<li>${pic}<div><span class="no">${i + 1}</span>${t}${sub ? `<small>${sub}</small>` : ''}</div></li>`).join('')}</ol><p><small>絵は説明用です。スマホやタブレットの版によって、形や場所が少し違うことがあります。</small></p></details>`;
    }).join('')}</div>`;
  };
  /* 使っているスマホの方だけを、初めから開いておく */
  document.querySelectorAll('[data-okikata]').forEach(e => {
    e.innerHTML = window.okikata(e.dataset.okikata, []);
    const ua = navigator.userAgent;
    /* 今のiPadはMacと名乗るので、指で触れる画面かどうかで見分ける */
    const os = /iPhone|iPod/.test(ua) ? 'iphone' : /iPad/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'ipad' : /Android/.test(ua) ? 'android' : '';
    if (os) e.querySelector(`[data-os="${os}"]`).open = true;
  });
})();
