/* 追加（見本）：日本語の通じない方に、画面を指でさして答えてもらう。電波は使わない。
   訳文は案で、その言葉の分かる方の確認前。直すときは LANGS と ASK を書き換える。
   答えは保存しない（元の質問の人数は、聞いた人が自分で入れる） */
(function () {
  /* やさしい日本語の {歯:は} は、ふりがな */
  const LANGS = [
    { id: 'ja', lang: 'ja', name: 'やさしい日本語', jp: 'やさしい日本語', yes: 'はい', no: 'いいえ', unsure: 'わかりません', have: ['あります', 'ありません'],
      hello: 'わたしたちは {歯:は}の チームです。{口:くち}や {歯:は}の ことを {聞:き}きます。{答:こた}えを {指:ゆび}で さして ください。', thanks: 'ありがとうございました。' },
    { id: 'en', lang: 'en', name: 'English', jp: '英語', yes: 'Yes', no: 'No', unsure: 'I don’t know',
      hello: 'We are a dental team. We would like to ask about your mouth and teeth. Please point to your answer.', thanks: 'Thank you.' },
    { id: 'zh', lang: 'zh-Hans', name: '中文', jp: '中国語', yes: '是', no: '不是', unsure: '不知道', have: ['有', '没有'],
      hello: '我们是牙科医疗队。想了解一下您口腔和牙齿的情况。请用手指指出您的回答。', thanks: '谢谢您。' },
    { id: 'ko', lang: 'ko', name: '한국어', jp: '韓国語', yes: '예', no: '아니요', unsure: '모르겠어요', have: ['있어요', '없어요'],
      hello: '저희는 치과 팀입니다. 입과 치아에 대해 여쭤보겠습니다. 손가락으로 답을 가리켜 주세요.', thanks: '감사합니다.' },
    { id: 'vi', lang: 'vi', name: 'Tiếng Việt', jp: 'ベトナム語', yes: 'Có', no: 'Không', unsure: 'Không biết',
      hello: 'Chúng tôi là đội nha khoa. Chúng tôi muốn hỏi về tình trạng răng miệng của bạn. Vui lòng chỉ tay vào câu trả lời.', thanks: 'Cảm ơn bạn.' },
    { id: 'pt', lang: 'pt-BR', name: 'Português', jp: 'ポルトガル語', yes: 'Sim', no: 'Não', unsure: 'Não sei',
      hello: 'Somos uma equipe de odontologia. Gostaríamos de fazer perguntas sobre a sua boca e os seus dentes. Por favor, aponte para a resposta.', thanks: 'Agradecemos a sua ajuda.' },
    { id: 'tl', lang: 'fil', name: 'Filipino', jp: 'フィリピン語', yes: 'Oo', no: 'Hindi', unsure: 'Hindi ko alam', have: ['Mayroon', 'Wala'],
      hello: 'Kami po ay dental team. Gusto po naming magtanong tungkol sa inyong bibig at ngipin. Pakituro po ang inyong sagot.', thanks: 'Maraming salamat po.' },
    { id: 'my', lang: 'my', name: 'မြန်မာဘာသာ', jp: 'ミャンマー語', yes: 'ရှိပါတယ်', no: 'မရှိပါဘူး', unsure: 'မသိပါ', aru: true, // 質問はどれも「ありますか」の形なので、答えは「ある・ない」
      hello: 'ကျွန်ုပ်တို့သည် သွားဘက်ဆိုင်ရာ အဖွဲ့ ဖြစ်ပါတယ်။ သင့်ပါးစပ်နှင့် သွားများအကြောင်း မေးမြန်းလိုပါတယ်။ အဖြေကို လက်ညှိုးထိုး၍ ပြပေးပါ။', thanks: 'ကျေးဇူးတင်ပါတယ်။' }
  ];
  /* q:元の質問  jp:日本語  have:「ある・ない」で答える質問  list:当てはまる症状 */
  const ASK = [
    { q: 'q15', jp: '歯や口が痛いですか？', short: '歯や口が痛い', ja: '{歯:は}や {口:くち}が {痛:いた}いですか？', en: 'Do you have pain in your teeth or mouth?', zh: '您的牙齿或口腔疼吗？', vi: 'Bạn có bị đau răng hoặc đau miệng không?', pt: 'Você está com dor nos dentes ou na boca?', tl: 'Masakit po ba ang inyong ngipin o bibig?', ko: '치아나 입안이 아프세요?', my: 'သွား ဒါမှမဟုတ် ပါးစပ် နာကျင်မှု ရှိပါသလား။' },
    { q: 'urgent', jp: '次のうち、あてはまるものがありますか？', short: '急ぎの症状', have: true, ja: '{下:した}の なかに、{今:いま} ある ものは ありますか？', en: 'Do you have any of these now?', zh: '您现在有以下任何一种情况吗？', vi: 'Hiện giờ bạn có triệu chứng nào dưới đây không?', pt: 'Você tem algum destes sintomas agora?', tl: 'Mayroon po ba kayo ng alinman sa mga ito ngayon?', ko: '지금 다음 중 해당하는 증상이 있으세요?', my: 'ယခု အောက်ပါ လက္ခဏာများထဲမှ တစ်ခုခု ရှိပါသလား။',
      list: [
        { jp: '息が苦しい', ja: '{息:いき}が {苦:くる}しい', en: 'Trouble breathing', zh: '呼吸困难', vi: 'Khó thở', pt: 'Dificuldade para respirar', tl: 'Hirap huminga', ko: '숨쉬기가 힘들다', my: 'အသက်ရှူရ ခက်ခဲခြင်း' },
        { jp: '声が出しにくい', ja: '{声:こえ}が {出:で}にくい', en: 'Trouble speaking', zh: '发不出声音', vi: 'Khó nói ra tiếng', pt: 'Dificuldade para falar', tl: 'Hirap magsalita', ko: '목소리가 잘 나오지 않는다', my: 'အသံထွက်ရ ခက်ခဲခြင်း' },
        { jp: 'つばを飲み込めない', ja: 'つばを {飲:の}めない', en: 'Cannot swallow saliva', zh: '无法咽下口水', vi: 'Không nuốt được nước bọt', pt: 'Não consegue engolir a saliva', tl: 'Hindi makalunok ng laway', ko: '침을 삼킬 수 없다', my: 'တံတွေး မျိုချ၍ မရခြင်း' },
        { jp: '口が開かない、首や口の底が腫れている', ja: '{口:くち}が {開:あ}かない。{首:くび}や {舌:した}の {下:した}が はれて いる', en: 'Cannot open the mouth, or swelling in the neck or under the tongue', zh: '张不开嘴，或者脖子、舌头下面肿胀', vi: 'Không há miệng được, hoặc sưng ở cổ hay dưới lưỡi', pt: 'Não consegue abrir a boca, ou tem inchaço no pescoço ou embaixo da língua', tl: 'Hindi maibuka ang bibig, o may pamamaga sa leeg o sa ilalim ng dila', ko: '입이 벌어지지 않거나, 목이나 혀 밑이 부었다', my: 'ပါးစပ် ဟ၍ မရခြင်း၊ သို့မဟုတ် လည်ပင်း၊ လျှာအောက် ရောင်ခြင်း' },
        { jp: '血が止まらない', ja: '{血:ち}が {止:と}まらない', en: 'Bleeding that does not stop', zh: '流血不止', vi: 'Chảy máu không ngừng', pt: 'Sangramento que não para', tl: 'Pagdurugo na hindi tumitigil', ko: '피가 멈추지 않는다', my: 'သွေး မတိတ်ခြင်း' }
      ] },
    { q: 'q17', jp: '入れ歯をなくしたり、壊れたりしましたか？', short: '入れ歯をなくした・壊れた', ja: '{入:い}れ{歯:ば}が なくなりましたか？ こわれましたか？', en: 'Have you lost your dentures (false teeth), or are they broken?', zh: '您的假牙丢了或者坏了吗？', vi: 'Răng giả của bạn có bị mất hoặc bị hỏng không?', pt: 'Você perdeu a sua dentadura, ou ela quebrou?', tl: 'Nawala o nasira po ba ang inyong pustiso?', ko: '틀니를 잃어버렸거나 틀니가 망가졌나요?', my: 'သွားတု ပျောက်သွားတာ ဒါမှမဟုတ် ကျိုးသွားတာ ရှိပါသလား။' },
    { q: 'q19', jp: '食べにくい、飲み込みにくいことがありますか？', short: '食べにくい・飲み込みにくい', ja: '{食:た}べる ことや {飲:の}みこむ ことが むずかしいですか？', en: 'Is it hard for you to chew or swallow food?', zh: '您咀嚼或吞咽食物有困难吗？', vi: 'Bạn có khó nhai hoặc khó nuốt thức ăn không?', pt: 'Você tem dificuldade para mastigar ou engolir a comida?', tl: 'Nahihirapan po ba kayong ngumuya o lumunok ng pagkain?', ko: '음식을 씹거나 삼키기 어려우세요?', my: 'အစာဝါးရတာ ဒါမှမဟုတ် မျိုချရတာ အခက်အခဲ ရှိပါသလား။' },
    { q: 'q5', jp: '歯ブラシを持っていますか？', short: '歯ブラシがある', have: true, ja: '{自分:じぶん}の {歯:は}ブラシが ありますか？', en: 'Do you have a toothbrush?', zh: '您有牙刷吗？', vi: 'Bạn có bàn chải đánh răng không?', pt: 'Você tem escova de dentes?', tl: 'Mayroon po ba kayong sipilyo?', ko: '칫솔이 있으세요?', my: 'သွားတိုက်တံ ရှိပါသလား။' }
  ];

  const el = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; e.className = className; return e; };
  const button = (text, go, className) => { const b = el('button', text, className); b.type = 'button'; b.addEventListener('click', go); return b; };
  /* 外国語の文。{漢字:かな} はふりがなにする */
  function say(tag, text, l, className) {
    const e = el(tag, '', className);
    e.lang = l.lang;
    text.split(/(\{[^}]+\})/).forEach(t => {
      const m = t.match(/^\{(.+):(.+)\}$/);
      if (!m) { e.append(t); return; }
      const r = el('ruby', m[1]);
      r.append(el('rt', m[2]));
      e.append(r);
    });
    return e;
  }

  /* from は、開いた元の質問。その質問から聞き始める。tell(言葉) は、特記事項に書く・消す。今の状態を返す */
  function open(from, tell) {
    const pain = ASK.slice(0, 2);
    const first = ASK.find(a => a.q === from) || ASK[0];
    const order = first === ASK[0] ? ASK : [first, ...pain, ...ASK.slice(2).filter(a => a !== first)];
    let l = null;
    let at = -2; // -2：言葉を選ぶ　-1：あいさつ　0〜：質問　最後：お礼
    let got = {};
    const d = el('dialog', '', 'ok-dialog ok-wide');
    d.id = 'gai-dialog';
    d.setAttribute('aria-label', '外国語で聞く（指さし）');

    const go = n => { at = n; render(); d.scrollTop = 0; };
    const restart = () => { l = null; got = {}; go(-2); };
    const words = a => (a.have && l.have) || [l.yes, l.no];

    function pick() {
      const grid = el('div', '', 'gai-langs');
      LANGS.forEach(x => {
        const b = button('', () => { l = x; go(-1); });
        const name = say('b', x.name, x);
        if (x.id === 'ja') name.replaceChildren('やさしい', el('wbr'), '日本語');
        b.append(name, ...(x.id === 'ja' ? [] : [el('small', x.jp)]));
        grid.append(b);
      });
      const more = el('details');
      more.append(el('summary', 'この中に言葉がないとき'), el('p', '電波があれば、無料の翻訳アプリ「VoiceTra」などを使ってください。電波がなければ、言葉の分かるご家族や避難所の方に、間に入ってもらってください。'));
      return [el('p', '話す言葉を、指でさしてもらってください。', 'gai-s'), el('p', 'Please point to your language.', 'gai-big gai-en'), grid, more];
    }

    function question(a) {
      const parts = [el('p', a.jp, 'gai-s'), say('p', a[l.id], l, 'gai-big')];
      if (a.list) {
        const ul = el('ul', '', 'gai-list');
        a.list.forEach(x => { const li = el('li'); li.append(say('b', x[l.id], l)); if (l.id !== 'ja') li.append(el('small', x.jp)); ul.append(li); });
        parts.push(ul);
      }
      const box = el('div', '', 'gai-ans');
      const [yes, no] = words(a);
      [['はい', yes], ['いいえ', no], ['わからない', l.unsure]].forEach(([jp, t]) => {
        const b = button('', () => { got[a.q] = jp; render(); });
        b.setAttribute('aria-pressed', String(got[a.q] === jp));
        b.append(say('b', t, l), ...(l.id === 'ja' ? [] : [el('small', a.have || l.aru ? { はい: 'ある', いいえ: 'ない' }[jp] || jp : jp)]));
        box.append(b);
      });
      parts.push(box);
      if (a.q === 'urgent' && got.urgent === 'はい') parts.push(alarm());
      return parts;
    }
    const alarm = () => { const p = el('p', '⚠️ すぐ医療チーム・救急へつないでください。', 'gai-alarm'); p.setAttribute('role', 'alert'); return p; };

    function end() {
      const parts = [say('p', l.thanks, l, 'gai-big')];
      if (got.urgent === 'はい') parts.push(alarm());
      const asked = order.filter(a => got[a.q]);
      if (asked.length) {
        const ul = el('ul', '', 'gai-sum');
        asked.forEach(a => { const li = el('li', `${a.short}：`); li.append(el('b', a.have ? { はい: 'ある', いいえ: 'ない' }[got[a.q]] || got[a.q] : got[a.q])); ul.append(li); });
        parts.push(el('p', 'この方の答え', 'gai-h'), ul, el('p', '答えは、閉じると消えます。人数は、元の質問に入れてください。', 'gai-s'));
      }
      if (l.id !== 'ja' && tell) {
        const b = button('', () => { mark(tell(l.jp, true)); }, 'gai-b');
        const mark = on => { b.textContent = on ? `✓ 特記事項に「${l.jp}の通訳が必要」と書きました` : `特記事項に「${l.jp}の通訳が必要」と書く`; b.setAttribute('aria-pressed', String(on)); };
        mark(tell(l.jp));
        parts.push(b);
      }
      parts.push(button('次の方に聞く', restart, 'gai-b'));
      return parts;
    }

    function render() {
      const top = el('div', '', 'gai-top');
      top.append(el('b', at < 0 ? '🌐 外国語で聞く（見本）' : '🌐 見本'), ...(l && at > -2 ? [button(`${l.name}　変える`, () => go(-2), 'gai-chip')] : []));
      const foot = el('div', '', 'gai-foot');
      const last = at === order.length;
      if (at === -2 || last) foot.append(button('← 元の質問に戻る', () => d.close(), at === -2 ? 'gai-b' : 'gai-b main'));
      else foot.append(button('← 戻る', () => go(at - 1), 'gai-b'), button(at === order.length - 1 ? '終わり →' : '次へ →', () => go(at + 1), 'gai-b main'));
      const body = at === -2 ? pick() : last ? end() : at === -1 ? [el('p', '私たちは歯科のチームです。口や歯のことを聞きます。答えを指でさしてください。', 'gai-s'), say('p', l.hello, l, 'gai-big')] : question(order[at]);
      const quit = at >= 0 && at < order.length - 1 ? [button('ここで終わる', () => go(order.length), 'gai-link')] : [];
      d.replaceChildren(top, ...(at === -2 ? [el('p', '訳文は見本です。その言葉の分かる方の確認は、まだです。', 'gai-try')] : []), ...body, ...quit, foot);
    }
    render();
    d.addEventListener('close', () => d.remove());
    document.body.append(d);
    d.showModal();
    d.scrollTop = 0;
  }

  document.head.append(el('style', `dialog.ok-dialog#gai-dialog{padding:14px 16px;color:#0f172a}
#gai-dialog .gai-top{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px;margin-bottom:6px;font-size:16px}
#gai-dialog .gai-try{margin:0 0 10px;padding:5px 10px;border-left:4px solid #d97706;border-radius:4px;background:#fffbeb;color:#78350f;font-size:14px;line-height:1.5}
#gai-dialog .gai-s{margin:0 0 4px;color:#334155;font-size:15px;line-height:1.5}#gai-dialog .gai-h{margin:0;font-weight:700}
#gai-dialog .gai-big{margin:0 0 14px;font-size:24px;font-weight:700;line-height:1.5;overflow-wrap:anywhere}#gai-dialog .gai-en{margin-bottom:6px;font-size:16px}#gai-dialog :lang(ko){word-break:keep-all}#gai-dialog :lang(my){line-height:1.9}#gai-dialog ruby rt{font-size:.5em}
#gai-dialog button{font:inherit;color:#0f172a;cursor:pointer}#gai-dialog button:focus-visible,#gai-dialog summary:focus-visible{outline:3px solid #f59e0b;outline-offset:2px}
#gai-dialog .gai-langs{display:grid;grid-template-columns:repeat(auto-fit,minmax(112px,1fr));gap:8px}#gai-dialog .gai-ans{display:grid;gap:10px}
#gai-dialog .gai-langs button,#gai-dialog .gai-ans button{min-height:64px;padding:8px 10px;border:2px solid #0369a1;border-radius:12px;background:#fff;text-align:center;overflow-wrap:anywhere}
#gai-dialog .gai-langs button{min-height:52px;padding:3px 6px}#gai-dialog .gai-langs b{display:block;word-break:keep-all;font-size:18px;line-height:1.35}#gai-dialog .gai-ans b{display:block;font-size:24px;line-height:1.35}#gai-dialog .gai-langs small,#gai-dialog .gai-ans small,#gai-dialog .gai-list small{display:block;color:#334155;font-size:14px;font-weight:400}
#gai-dialog .gai-ans button[aria-pressed="true"]{background:#0369a1;color:#fff}#gai-dialog .gai-ans button[aria-pressed="true"] small{color:#fff}
#gai-dialog .gai-list{margin:0 0 14px;padding:0;list-style:none}#gai-dialog .gai-list li{padding:7px 10px;border:1px solid #94a3b8;border-bottom-width:0}#gai-dialog .gai-list li:last-child{border-bottom-width:1px}#gai-dialog .gai-list b{font-size:18px;line-height:1.5}
#gai-dialog .gai-sum{margin:2px 0 6px;padding-left:1.2em;line-height:1.8}#gai-dialog .gai-sum b{display:inline-block}#gai-dialog .gai-alarm{margin:12px 0;padding:10px 12px;border:2px solid #b91c1c;border-radius:10px;background:#fef2f2;color:#991b1b;font-size:17px;font-weight:700}
#gai-dialog summary{min-height:44px;padding:10px 0;box-sizing:border-box;cursor:pointer;color:#0b4f7d;font-weight:700}
#gai-dialog .gai-b{box-sizing:border-box;width:100%;min-height:50px;margin-top:8px;padding:8px 10px;border:1.5px solid #0369a1;border-radius:10px;background:#fff;color:#0b4f7d;font-size:16px;font-weight:700}#gai-dialog .gai-b.main{background:#0369a1;color:#fff}#gai-dialog .gai-b[aria-pressed="true"]{border-color:#15803d;background:#f0fdf4;color:#14532d}
#gai-dialog .gai-chip{min-height:44px;padding:4px 12px;border:1.5px solid #64748b;border-radius:22px;background:#fff;font-size:14px;font-weight:700}#gai-dialog .gai-link{display:block;min-height:44px;margin:8px auto 0;border:0;background:none;color:#0b4f7d;text-decoration:underline}
#gai-dialog .gai-foot{position:sticky;bottom:-14px;display:flex;gap:10px;margin:12px -16px -14px;padding:0 16px 12px;border-top:1px solid #cbd5e1;background:#fff}#gai-dialog .gai-foot .gai-b{flex:1}`));
  window.okGaikoku = { open, asks: k => ASK.some(a => a.q === k), LANGS, ASK }; // LANGS と ASK は、訳文の一覧表を作るときにも読む
})();
