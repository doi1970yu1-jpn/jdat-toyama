/* 追加：アセスメント入力の「かんたん」モード。1画面に1問ずつ出し、聞き方・見る所・迷ったときの選び方を添える。
   答えは index.html の元の入力欄とボタンにそのまま入れるので、設問・選択肢・自動評価・用紙・CSV は元と同じ。
   聞き方などの文は案（監修前）。直すときは PAGES を書き換える。
   PAGES の say・model は練習用の架空の話と見本の答え（index.html の fillSampleData() と同じ内容にしている） */
(function () {
  const SECTIONS = ['はじめに', '人数', '調べ方と記入者', '歯科にかかれるか', '水と場所', '歯みがきの用具', '歯みがき・介助', '困っている方', '伝えること'];
  const STOCK_TIP = '見た印象で、おおまかに選んでかまいません。残りの数が分かれば、あとの「特記事項」に書けます。';
  const DOING_TIP = '全員に聞かなくてかまいません。見聞きした印象で、おおまかに選んでください。';
  const COUNT_TIP = '同じ方が重なるときは、それぞれの質問に数えてください。人数はだいたいでかまいません。';
  const MARKS = {
    eval_s1: { '◎': 'ほぼいつでも可能', '○': '3日に1回は可能', '△': '週に1回以下・困難', '×': '不可能', '－': '不明' },
    eval_s2: { '◎': '不自由ない', '○': 'おおむねあるが制限あり', '△': '特定用途・短時間のみ', '×': 'ない・使えない', '－': '不明' },
    eval_s3: { '◎': '避難者の90％以上', '○': '避難者の70～90％', '△': '避難者の40～70％', '×': '避難者の40％以下', '－': '不明' },
    eval_s4: { '◎': '避難者の90％以上', '○': '避難者の70～90％', '△': '避難者の40～70％', '×': '避難者の40％以下', '－': '不明' },
    eval_s5: { '◎': '90％以上が問題なし', '○': '問題なしが70～90％', '△': '問題なしが40～70％', '×': '問題なしが40％以下', '－': '不明' }
  };
  /* s:区分  k:入力欄の名前  t:質問  form:用紙での名前  who:だれに  ask:聞き方の例  see:見る所  tip:迷ったとき */
  const ALL = [
    { s: 0, type: 'place', k: 'shelter_name', t: 'この避難所で合っていますか？', form: '避難所等の名称・市町村名・連絡先' },
    { s: 0, type: 'when', k: 'eval_year', t: '調べた日時はこれでよいですか？', form: '評価年月日・時間' },
    { s: 1, type: 'num', k: 'evacuee_total', t: '避難している方は、全部で何人ですか？', form: '避難者等の人数（登録人数）', who: '責任者に聞く', ask: '「名簿に載っている方は、全部で何人ですか」', tip: '夜だけ泊まる方も入れた、名簿の人数です。', say: '責任者「名簿では120人です」', model: '120' },
    { s: 1, type: 'bd', k: 'bd_a', b: '小学校に入る前のお子さん', t: '小学校に入る前のお子さんは何人ですか？', form: '内訳a 乳幼児（就学前）', who: '責任者に聞く', ask: '「小さなお子さんは、だいたい何人いますか」', say: '責任者「8人くらいかな」', model: '8' },
    { s: 1, type: 'bd', k: 'bd_b', b: '妊娠中の方', t: '妊娠中の方は何人ですか？', form: '内訳b 妊婦', who: '責任者に聞く', ask: '「妊娠中の方はいますか」', say: '責任者「2人います」', model: '2' },
    { s: 1, type: 'bd', k: 'bd_c', b: '75歳以上の方', t: '75歳以上の方は何人ですか？', form: '内訳c 高齢者（75歳以上）', who: '責任者に聞く', ask: '「75歳以上の方は、だいたい何人ですか」', tip: '人数が分からないときは、「全体の何％くらい」でもかまいません。', say: '責任者「45人くらいです」', model: '45' },
    { s: 1, type: 'bd', k: 'bd_d', b: '障がいや介護の必要な方', t: '障がいや介護の必要な方は何人ですか？', form: '内訳d 障がい児者・要介護者', who: '責任者に聞く', ask: '「お手伝いや介護が必要な方は、何人くらいですか」', say: '責任者「12人ほどです」', model: '12' },
    { s: 1, type: 'num', k: 'present_count', t: 'いま、ここにいる方は何人くらいですか？', form: '評価時に在所していた避難者等数（概数）', see: '見渡して、だいたいの人数を数えます。', tip: '昼は仕事や片付けで出ている方がいるので、名簿より少ないことがあります。', say: '見渡すと、85人くらいいます', model: '85' },
    { s: 2, type: 'info', k: 'info_1', t: 'どうやって調べましたか？', form: '情報収集法（複数選択可）', tip: 'あてはまるものを全部押してください。', say: '責任者と、避難者10人ほどから話を聞き、洗面所も見ました', model: '責任者等・避難者等からの聞き取り、現場の観察' },
    { s: 2, type: 'author', k: 'author_name', t: '記入する人はだれですか？', form: '記載者 氏名・所属・職種・連絡先' },
    { s: 3, type: 'pick', k: 'q1', t: '近くに、かかれる歯科はありますか？', form: '1. 受診可能な近隣の歯科診療所・歯科救護所・仮設歯科診療所等', who: '責任者に聞く', ask: '「近くで、いま診てもらえる歯医者さんはありますか」', tip: '開いているか分からないときは「不明」でかまいません。', say: '責任者「近くの歯科医院が、午前だけ開いています」', model: 'a' },
    { s: 3, type: 'pick', k: 'q2', t: '歯科のチームは、回って来ていますか？', form: '2. 巡回歯科チームの訪問', who: '責任者に聞く', ask: '「歯科のチームは来ましたか。来る日は決まっていますか」', tip: '来る日が決まっていれば「定期的」、決まっていなければ「不定期」です。', say: '責任者「先週来てくれました。次の日は決まっていません」', model: 'a2' },
    { s: 3, type: 'note', k: 'note_s1', ev: 'eval_s1', t: '歯科にかかれるかについて、書き足すことはありますか？', form: '特記事項（１）・評価（１）歯科医療の受療機会', tip: '診療所の名前や時間、チームが来る回数など。', say: '近くの歯科医院は午前だけ診療しています' },
    { s: 4, type: 'pick', k: 'q3', t: '歯みがきに使う水は足りていますか？', form: '3. 歯磨き用の水', who: '責任者に聞く・自分で見る', ask: '「歯みがきやうがいの水は、足りていますか」', see: '蛇口から水が出るか、給水の水があるか。', say: '責任者「給水車が来るので、だいたい足りています」', model: 'b' },
    { s: 4, type: 'pick', k: 'q4', t: '歯みがきをする場所は足りていますか？', form: '4. 歯磨き等の場所', who: '自分で見る', ask: '「歯みがきは、どこでしていますか」', see: '洗面所の数、行列、足の悪い方も行ける所か。', say: '洗面台は2つだけで、朝は行列になるそうです', model: 'c' },
    { s: 4, type: 'note', k: 'note_s2', ev: 'eval_s2', t: '水や場所について、書き足すことはありますか？', form: '特記事項（２）・評価（２）うがい水 and/or 洗面所', tip: '何がどう足りないか。', say: '洗面台が混み合い、高齢の方が使いにくいようです' },
    { s: 5, type: 'pick', k: 'q5', t: '大人の歯ブラシは足りていますか？', form: '5. 歯ブラシ（成人用）', who: '責任者に聞く・自分で見る', ask: '「歯ブラシがなくて困っている方はいますか」', see: '物資の置き場に、大人用が残っているか。', tip: STOCK_TIP, say: '大人用は、ほとんどの方に行き渡っています', model: 'b' },
    { s: 5, type: 'pick', k: 'q6', kids: 'bd_a', t: '子どもの歯ブラシは足りていますか？', form: '6. 歯ブラシ（乳幼児用）', who: '責任者に聞く・自分で見る', ask: '「子ども用の歯ブラシはありますか」', see: '物資の置き場に、子ども用があるか。', tip: '乳幼児がいない避難所では「不要」を選びます。', say: '責任者「子ども用は届いていません」', model: 'd' },
    { s: 5, type: 'pick', k: 'q7', t: '歯みがき剤は足りていますか？', form: '7. 歯磨き剤', who: '責任者に聞く・自分で見る', ask: '「歯みがき粉は足りていますか」', see: '物資の置き場に残っているか。', tip: STOCK_TIP, say: '歯みがき剤は、だいたい足りています', model: 'b' },
    { s: 5, type: 'pick', k: 'q8', t: 'うがい用のコップは足りていますか？', form: '8. うがい用コップ', who: '責任者に聞く・自分で見る', ask: '「うがいに使うコップは、一人ずつありますか」', see: '紙コップなどが残っているか。', tip: STOCK_TIP, say: '紙コップが、少なくなってきています', model: 'c' },
    { s: 5, type: 'pick', k: 'q9', t: '入れ歯を洗う薬は足りていますか？', form: '9. 義歯洗浄剤', who: '責任者に聞く・自分で見る', ask: '「入れ歯の洗浄剤はありますか」', see: '物資の置き場にあるか。', tip: '入れ歯の方がいない避難所では「不要」を選びます。', say: '責任者「入れ歯の洗浄剤は、ありません」', model: 'd' },
    { s: 5, type: 'pick', k: 'q10', t: '入れ歯を入れるケースは足りていますか？', form: '10. 義歯ケース', who: '責任者に聞く・自分で見る', ask: '「寝るとき、入れ歯はどこに置いていますか」', see: '物資の置き場にあるか。', tip: '入れ歯の方がいない避難所では「不要」を選びます。', say: '入れ歯を、ティッシュに包んでいる方がいます。ケースはありません', model: 'd' },
    { s: 5, type: 'note', k: 'note_s3', ev: 'eval_s3', t: '用具について、書き足すことはありますか？', form: '特記事項（３）・評価（３）清掃用具・義歯用品の確保割合', tip: '足りない物のだいたいの数や、今日渡した物。', say: '入れ歯のケースと洗浄剤が30個ずつ、子ども用の歯ブラシが15本足りません' },
    { s: 6, type: 'pick', k: 'q11', t: 'みなさん、歯みがきをしていますか？', form: '11. 歯みがき', who: '避難者・責任者に聞く', ask: '「歯みがきは、できていますか」', tip: DOING_TIP, say: '聞いた方の多くは、1日1回はみがいています', model: 'b' },
    { s: 6, type: 'pick', k: 'q12', t: '入れ歯の方は、入れ歯を洗っていますか？', form: '12. 義歯清掃', who: '避難者に聞く', ask: '「入れ歯は、外して洗えていますか」', tip: '入れ歯の方がいないときの選択肢は、用紙にありません。どう書くかは本部に確かめてください。', say: '人目が気になって、外して洗っていない方が多いようです', model: 'c' },
    { s: 6, type: 'pick', k: 'q13', kids: 'bd_a', t: '小さなお子さんの歯みがきを、大人が手伝っていますか？', form: '13. 乳幼児の介助', who: '保護者に聞く', ask: '「お子さんの仕上げみがきは、できていますか」', tip: '乳幼児がいない避難所では「不要」を選びます。', say: '保護者「仕上げみがきは、だいたいしています」', model: 'b' },
    { s: 6, type: 'pick', k: 'q14', kids: 'bd_d', t: '介護の必要な方の口の手入れを、だれかが手伝っていますか？', form: '14. 障害児者・要介護者の介助', who: '家族・介助する人に聞く', ask: '「歯みがきや入れ歯の手入れは、だれが手伝っていますか」', tip: 'あてはまる方がいない避難所では「不要」を選びます。', say: '家族「手が回らず、あまりできていません」', model: 'c' },
    { s: 6, type: 'note', k: 'note_s4', ev: 'eval_s4', t: '歯みがきや介助について、書き足すことはありますか？', form: '特記事項（４）・評価（４）歯や義歯の清掃・介助の確保割合', say: '夜も入れ歯を外せない方が、何人かいます' },
    { s: 7, type: 'pick', k: 'q15', num: 'q16_num', urgent: true, t: '歯や口に、痛みのある方はいますか？', form: '15. 痛みがある者・16. 人数', who: '避難者・責任者に聞く', ask: '「歯や口が痛い方はいませんか」', tip: COUNT_TIP, say: '3人の方が「歯が痛い」と話しました', model: 'a', modelNum: '3' },
    { s: 7, type: 'pick', k: 'q17', num: 'q18_num', t: '入れ歯をなくした方、壊れた方はいますか？', form: '17. 義歯紛失や義歯破折・18. 人数', who: '避難者・責任者に聞く', ask: '「入れ歯をなくした方、割れた方はいませんか」', tip: '「合わない」「ゆるい」だけの方は、ここに数えません。このあとの特記事項で「義歯不適合」を押してください。', say: 'なくした方が2人、割れた方が2人いました', model: 'a', modelNum: '4' },
    { s: 7, type: 'pick', k: 'q19', num: 'q20_num', t: '食べにくい方、飲み込みにくい方はいますか？', form: '19. 食事等で不自由な者（咀嚼や嚥下の機能低下等による）・20. 人数', who: '避難者・責任者に聞く', ask: '「配られた食事は、食べられていますか。むせることはありませんか」', tip: COUNT_TIP, say: '「おにぎりが硬くて食べにくい」という方が5人いました', model: 'a', modelNum: '5' },
    { s: 7, type: 'note', k: 'note_s5', ev: 'eval_s5', t: '困っている方について、書き足すことはありますか？', form: '特記事項（５）・評価（５）痛み、義歯問題、食事不自由', tip: '症状や、その場でした手当て。氏名は書きません。', say: '奥歯が痛い方が1人いて、応急対応をしました' },
    { s: 8, type: 'note', k: 'other_issues', t: 'ほかに伝えることはありますか？', form: 'その他の問題・他チームへの伝達事項', tip: '停電やトイレのこと、保健師さんや次のチームに伝えたいこと。', say: 'やわらかい食事を増やしてほしいと、保健師さんに伝えました' }
  ];
  /* 答えに合いそうな定型文（文は index.html の JDAT_PHRASES と同じもの） */
  const HINTS = [['q1', 'b', '近隣の歯科医院は休診中'], ['q2', 'b', '巡回歯科チームの訪問が必要'], ['q3', 'cd', 'うがい用の水が不足'], ['q5', 'cd', '成人用歯ブラシが不足'],
    ['q6', 'cd', '乳幼児用歯ブラシが不足'], ['q7', 'cd', '歯磨き剤が不足'], ['q8', 'cd', 'コップが不足'], ['q9', 'cd', '義歯洗浄剤が不足'], ['q10', 'cd', '義歯ケースが不足'],
    ['q12', 'cd', '義歯清掃が不十分'], ['q13', 'cd', '口腔ケアの介助が必要'], ['q14', 'cd', '口腔ケアの介助が必要']];

  const el = (tag, text = '', className = '') => { const e = document.createElement(tag); e.textContent = text; e.className = className; return e; };
  const button = (text, onClick, className) => { const b = el('button', text, className); b.type = 'button'; b.addEventListener('click', onClick); return b; };
  const state = () => buildCurrentStatePayload();
  const ef = (kind, key, val) => document.querySelector(`#easy-form-container [data-ef-${kind}="${key}"]${val === undefined ? '' : `[data-ef-val="${val}"]`}`);
  /* 記入する人は、トップページで登録した内容から入る。まだ入っていない記録のときだけ、質問にも出す */
  let PAGES = ALL;
  const choosePages = s => { PAGES = ALL.filter(p => p.type !== 'author' || !filled(s.fields.author_name)); };
  const sectionName = n => (n === 2 && !PAGES.some(p => p.type === 'author') ? '調べ方' : SECTIONS[n]);

  const half = v => v.replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 0xFEE0));
  const digits = v => half(v).replace(/\D/g, '');
  const filled = v => !!String(v || '').trim();

  /* 元の入力欄へ入れる。欄の連動（曜日・自動評価など）は元の処理がそのまま働く */
  function setText(key, value) {
    const e = ef('field', key);
    if (e.dataset.rich) { setFieldContent(e, value, ''); handleRichEditorInput(e); } else { e.value = value; e.dispatchEvent(new Event('input', { bubbles: true })); }
  }
  function choose(key, val) { // 元のボタンは、もう一度押すと外れるため、選んであれば押さない
    if (state().groups[key] !== val) ef('group', key, val).click();
  }

  function isAnswered(p, s) {
    const { fields: f, groups: g, checks: c = {} } = s;
    if (p.type === 'note') return true;
    if (p.type === 'place') return filled(f.shelter_name) && filled(f.municipality);
    if (p.type === 'when') return filled(f.eval_year) && filled(f.eval_month) && filled(f.eval_day);
    if (p.type === 'bd') return filled(f[`${p.k}_num`]) || g[`${p.k}_unit`] === '不明';
    if (p.type === 'info') return [1, 2, 3, 4, 5].some(i => c[`info_${i}`]);
    if (p.type === 'pick') return !!g[p.k] && !(p.num && g[p.k] === 'a' && !filled(f[p.num]));
    return filled(f[p.k]);
  }

  /* この質問の数に関わる、おかしい人数の知らせ（kensa.js）。全体の人数の質問では、ほかの数との食い違いも出す */
  const numberKey = p => (p.type === 'bd' ? `${p.k}_num` : p.type === 'info' ? 'info_evac_count' : p.num || p.k);
  const oddNumbers = p => (['num', 'bd', 'pick', 'info'].includes(p.type) ? okNumbers.ofSheet(state()).filter(i => p.k === 'evacuee_total' || i.keys.includes(numberKey(p))) : []);

  let at = 0;
  let onlyOpen = false; // 「書きもれを確かめる」から来たときは、まだの質問だけを回る
  let listing = false; // 「記入を見る」を開いている間
  let ctx = null; // home.js から受け取る { body, show, isPractice, sizeBox, askNumbers, renderHere }

  const optionText = b => b.textContent.trim().replace(/^[a-ex]\d?[.\s]\s*/, '');
  const options = key => [...document.querySelectorAll(`#easy-form-container [data-ef-group="${key}"]`)].map(b => [b.dataset.efVal, optionText(b)]);
  const answerText = (p, s) => {
    if (p.type === 'pick' && s.groups[p.k]) return options(p.k).find(([v]) => v === s.groups[p.k])[1] + (p.num && filled(s.fields[p.num]) ? `・約${s.fields[p.num]}人` : '');
    if (p.type === 'num' && filled(s.fields[p.k])) return `${s.fields[p.k]}人`;
    if (p.type === 'bd' && isAnswered(p, s)) return s.groups[`${p.k}_unit`] === '不明' ? '不明' : `約${s.fields[`${p.k}_num`]}${s.groups[`${p.k}_unit`] || ''}`;
    return '';
  };

  /* 1つずつの画面のまとまり。避難所と日時、内訳の4つ、区分の最後の質問と特記事項は、1画面にまとめて押す回数を減らす */
  const withPrev = (p, q) => !!q && p.s === q.s && ((p.type === 'when' && q.type === 'place') || (p.type === 'bd' && q.type === 'bd') || (p.type === 'note' && q.type === 'pick'));
  const stepsOf = () => PAGES.reduce((a, p, i) => { if (withPrev(p, PAGES[i - 1])) a[a.length - 1].push(i); else a.push([i]); return a; }, []);
  const stepAt = list => list.findIndex(x => x.includes(at));
  const oddIn = pages => pages.flatMap(oddNumbers).filter((x, n, a) => a.findIndex(y => y.text === x.text) === n); // 同じ知らせを重ねて出さない

  function go(i) {
    at = Math.max(0, i);
    render(true);
    land();
  }

  /* まとめた画面の途中の質問へ来たときは、その質問が見える所まで送る */
  function land() {
    const spot = !flowing && !listing && spots[at];
    if (!spot || !spot.isConnected) return;
    const more = spot.querySelector('details.st-note');
    if (more) more.open = true;
    if (spot.previousElementSibling && spot.previousElementSibling.classList.contains('st')) spot.scrollIntoView({ block: 'center' });
  }

  /* おかしい人数があれば、進む前に一度確かめる。止めはしない */
  function next() {
    const list = stepsOf();
    const pages = list[stepAt(list)].map(i => PAGES[i]);
    const fix = odd => {
      const p = pages.find(x => odd[0].keys.includes(numberKey(x))) || pages[0];
      const spot = spots[PAGES.indexOf(p)];
      const i = spot && spot.querySelector('.ez-num input');
      if (i) i.focus();
    };
    if (pages[0].type === 'place' && !ctx.isPractice(state())) {
      okContact.ask(state().fields.shelter_contact, () => { const i = ctx.body.querySelector('.ez-tel input'); if (i) i.focus(); }, move);
      return;
    }
    const odd = oddIn(pages);
    if (odd.length) ctx.askNumbers(odd, () => fix(odd), move); else move();
  }

  function move() {
    const list = stepsOf();
    const rest = list.slice(stepAt(list) + 1);
    if (!onlyOpen) return rest.length ? go(rest[0][0]) : ctx.show('check');
    const s = state();
    const i = rest.flat().find(n => !isAnswered(PAGES[n], s));
    return i === undefined ? ctx.show('check') : go(i);
  }

  function back() {
    const list = stepsOf();
    const n = stepAt(list);
    if (onlyOpen || n === 0) ctx.show(onlyOpen ? 'check' : 'menu'); else go(list[n - 1][0]);
  }

  function input(key, label, opts = {}) {
    const wrap = el('label', label);
    const i = el('input');
    i.type = 'text';
    i.value = state().fields[key] || '';
    if (opts.num) i.inputMode = 'numeric';
    i.addEventListener('input', () => setText(key, opts.num ? digits(i.value) : i.value));
    wrap.append(i);
    return wrap;
  }

  function numberBox(key, unit, after) {
    const row = el('label', '', 'ez-num');
    const i = el('input');
    i.type = 'text';
    i.inputMode = 'numeric';
    i.value = state().fields[key] || '';
    i.setAttribute('aria-label', '人数');
    i.addEventListener('input', () => { setText(key, digits(i.value)); if (after) after(); });
    i.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { if (flowing) i.blur(); else next(); } });
    row.append('約', i, el('span', unit));
    return row;
  }

  const opt = (text, on, onClick, extra = '') => {
    const b = button(text, onClick, `ez-opt ${extra}`);
    b.setAttribute('aria-pressed', String(!!on));
    return b;
  };

  /* 避難所の名前が、一覧と少しだけ違うときの知らせ。押すと、一覧の名前に直す */
  function nameAlert() {
    const { shelter_name: name, municipality: muni } = state().fields;
    if (!filled(name)) return [];
    const near = okNames.open(name, muni);
    if (!near.length && okArea.get() && !okArea.has(name, muni)) return [el('p', '本部が決めた避難所に、入っていない名前です。合っているか、確かめてください。', 'ez-alert')];
    if (!near.length) return filled(muni) && window.JDAT_SHELTERS && !okNames.similar(name, muni).length && !okNames.listed(name, muni) ? [el('p', '避難所の一覧にない名前です。ほかの班と同じ書き方か、確かめてください。', 'ez-alert')] : [];
    const box = el('div', '', 'ez-alert');
    box.setAttribute('role', 'alert');
    box.append(el('b', `⚠️ 「${name.trim()}」は、避難所の一覧の名前と少し違います`), el('div', '名前が違うと、別の避難所として数えてしまいます。もしかして、これですか？'),
      ...near.map(x => button(`${x.name}（${x.muni}）に直す`, () => { okPickName(x.name, x.muni); render(); }, 'hm-main')),
      button('どれも違う。このままでよい', () => { okNames.accept(muni, name); render(); }, 'hm-plain'));
    return [box];
  }

  /* 質問ごとの答える所 */
  const BODY = {
    place(p, s, practice) {
      const f = s.fields;
      const known = filled(f.shelter_name) && filled(f.municipality);
      const box = el('div');
      const spell = el('div', '', 'ez-spell');
      if (known) {
        const card = el('div', '', 'hm-box');
        card.append(el('b', f.shelter_name), el('div', f.municipality));
        box.append(card, spell);
        if (!practice) box.append(button('いいえ　→ 避難所を選び直す', () => openPicker('fill'), 'hm-plain'));
      } else box.append(button('避難所を一覧・近くから選ぶ', () => openPicker('fill'), 'hm-main'), spell);
      if (practice) return [box];
      const d = el('details');
      d.open = !known;
      d.append(el('summary', known ? '名前や市町村を直す' : '一覧にないときは、手で書く'), input('shelter_name', '避難所の名前'), input('municipality', '市町村'));
      const showSpell = () => spell.replaceChildren(...nameAlert());
      d.addEventListener('change', () => setTimeout(showSpell, 250)); // すぐ出すと、押しかけたボタンの位置がずれて空振りする
      showSpell();
      const tel = okShelterTel(f.shelter_name, f.municipality);
      const contact = input('shelter_contact', '避難所の連絡先（分かるときだけ）');
      contact.className = 'ez-tel';
      const note = el('p', '', 'ez-alert ez-contact');
      note.setAttribute('aria-live', 'polite');
      okContact.watch(contact.querySelector('input'), note);
      const parts = [box, d, contact, note];
      if (tel && String(f.shelter_contact || '').trim() === tel) parts.push(el('p', '公開されている施設の電話番号を、自動で入れました。古いことがあります。違うときは直してください。'));
      if (known) parts.push(button('この避難所の記録を消す', () => okAsk(`「${f.shelter_name}」の記録を消します。元には戻せません。`, () => {
        if (activeSheetId) confirmDeleteSheet(activeSheetId); else clearAllFields();
        ctx.show('places');
      }), 'hm-link'));
      return parts;
    },
    when(p, s) {
      const f = s.fields;
      const card = el('div', '', 'hm-box');
      card.append(el('b', isAnswered(p, s) ? `${f.eval_year}年${f.eval_month}月${f.eval_day}日（${f.eval_weekday || ''}）` : 'まだ入っていません'),
        el('div', filled(f.eval_hour) ? `${s.groups.ampm === 'PM' ? '午後' : '午前'} ${f.eval_hour}時${f.eval_min || '0'}分ごろ` : ''));
      const d = el('details', '', 'ez-when');
      const row = el('div', '', 'ez-row');
      [['eval_year', '年'], ['eval_month', '月'], ['eval_day', '日'], ['eval_hour', '時'], ['eval_min', '分']].forEach(([k, t]) => row.append(input(k, t, { num: true })));
      const half = el('div', '', 'ez-row');
      [['AM', '午前'], ['PM', '午後']].forEach(([v, t]) => half.append(opt(t, s.groups.ampm === v, () => { choose('ampm', v); render(); keepOpen(); })));
      d.append(el('summary', '日時を手で直す'), row, half);
      const keepOpen = () => { area().querySelector('details.ez-when').open = true; };
      return [card, button('今の日時にする', () => { fillCurrentDateTime(); render(); }, 'hm-plain'), d];
    },
    num: p => [numberBox(p.k, '人')],
    bd(p, s) {
      const num = `${p.k}_num`;
      const unit = `${p.k}_unit`;
      if (!flowing) {
        const box = numberBox(num, '', () => { const u = state().groups[unit]; if (!u || u === '不明') { choose(unit, '人'); marks(); } });
        box.querySelector('input').setAttribute('aria-label', `${p.b}の人数`);
        const pct = el('select');
        pct.setAttribute('aria-label', `${p.b}の単位`);
        [['人', '人'], ['%', '％']].forEach(([v, t]) => { const o = el('option', t); o.value = v; pct.append(o); });
        pct.addEventListener('change', () => { choose(unit, pct.value); render(); });
        box.lastChild.replaceWith(pct);
        const none = opt('0人', false, () => { choose(unit, '人'); setText(num, '0'); answered(); }, 'soft');
        none.setAttribute('aria-label', `${p.b}は、いない（0人）`);
        const dunno = opt('不明', false, () => { choose(unit, '不明'); answered(); }, 'soft');
        dunno.setAttribute('aria-label', `${p.b}の人数は、不明`);
        const marks = () => {
          const { fields: f, groups: g } = state();
          pct.value = g[unit] === '%' ? '%' : '人';
          none.setAttribute('aria-pressed', String(f[num] === '0' && g[unit] !== '不明'));
          dunno.setAttribute('aria-pressed', String(g[unit] === '不明'));
        };
        box.querySelector('input').addEventListener('input', marks); // 単位の選択では動かさない（選んだ値が戻ってしまうため）
        marks();
        return [box, none, dunno];
      }
      const row = el('div', '', 'ez-row');
      const units = [['人', '人'], ['%', '％（全体の）']].map(([v, t]) => {
        const b = opt(t, s.groups[unit] === v || (v === '人' && !['%', '不明'].includes(s.groups[unit])), () => { choose(unit, v); render(); });
        return b;
      });
      row.append(...units);
      const quick = el('div', '', 'ez-row');
      quick.style.marginTop = '10px';
      quick.append(opt('いない（0人）', s.fields[num] === '0', () => { choose(unit, '人'); setText(num, '0'); answered(); }, 'soft'),
        opt('不明', s.groups[unit] === '不明', () => { choose(unit, '不明'); answered(); }, 'soft'));
      return [numberBox(num, s.groups[unit] === '%' ? '％' : '人', () => { const u = state().groups[unit]; if (!u || u === '不明') choose(unit, '人'); }), row, quick];
    },
    info(p, s) {
      const c = s.checks || {};
      const list = el('div', '', 'ez-opts');
      [['info_1', '責任者等からの聞き取り'], ['info_2', '避難者等からの聞き取り'], ['info_3', '現場の観察'], ['info_4', '支援活動等を通じて把握'], ['info_5', 'その他']].forEach(([k, t]) => {
        list.append(opt(t, c[k], () => { ef('chk', k).click(); render(); }, 'box'));
        if (!c[k]) return;
        if (k === 'info_1') list.append(input('info_manager', '話を聞いた方の役職や氏名（分かるときだけ）'));
        if (k === 'info_2') list.append(input('info_evac_count', '話を聞いた人数（だいたい）', { num: true }));
        if (k === 'info_5') list.append(input('info_other', 'どんな方法ですか'));
      });
      return [list];
    },
    author(p, s, practice) {
      const f = s.fields;
      const card = el('div', '', 'hm-box');
      card.append(el('b', f.author_name || 'まだ入っていません'), el('div', f.author_org || ''), el('div', f.author_contact ? `連絡先：${f.author_contact}` : ''));
      if (practice) return [card];
      const me = readAuthors().list.find(a => a.id === readAuthors().current);
      const parts = [card];
      if (me && (me.name !== f.author_name || (me.contact || '') !== (f.author_contact || ''))) parts.push(button(me.name === f.author_name ? '登録した連絡先に直す' : `「${me.name}」を入れる`, () => { fillAuthor(true); render(); }, 'hm-main'));
      parts.push(button(me ? '記入者を変える・登録を直す' : '記入者を登録する', () => openAuthorDialog(), me ? 'hm-plain' : 'hm-main'));
      return parts;
    },
    pick(p, s) {
      const list = el('div', '', 'ez-opts');
      const now = s.groups[p.k];
      const kids = p.kids && s.fields[`${p.kids}_num`] === '0' && !now;
      const parts = [];
      if (kids) parts.push(el('p', '人数のところで「いない（0人）」と答えています。「不要」でよいか確かめてください。', 'hm-warn'));
      options(p.k).forEach(([v, t]) => {
        list.append(opt(t, now === v, () => {
          choose(p.k, v);
          if (p.num && v === 'a') { render(); const i = area().querySelector('.ez-num input'); if (i) { i.scrollIntoView({ block: 'center' }); i.focus({ preventScroll: true }); } } else answered();
        }, ['e', 'x'].includes(v) || t === '不明' ? 'soft' : ''));
        if (p.num && v === 'a' && now === 'a') list.append(numberBox(p.num, '人くらい'));
      });
      parts.push(list);
      return parts;
    },
    note(p, s) {
      const parts = [];
      const text = el('textarea');
      text.value = s.fields[p.k] || '';
      text.setAttribute('aria-label', p.form);
      const wanted = HINTS.filter(([q, v, t]) => s.groups[q] && v.includes(s.groups[q]) && JDAT_PHRASES[p.k].includes(t)).map(h => h[2]);
      const buttons = [];
      const mark = () => buttons.forEach(b => b.setAttribute('aria-pressed', String(text.value.includes(`${b.textContent}。`))));
      const phrases = list => {
        const box = el('div', '', 'ez-phr');
        list.forEach(t => {
          const b = button(t, () => { togglePhrase(p.k, t); text.value = state().fields[p.k] || ''; mark(); });
          if (t === FLAG) b.classList.add('ok-flag');
          buttons.push(b);
          box.append(b);
        });
        return box;
      };
      const first = [...new Set(wanted)];
      const FLAG = '（要チェック　問題あり）';
      if (first.length) parts.push(el('p', '答えに合いそうな文です。合っていれば押してください。'), phrases(first));
      parts.push(el('p', first.length ? 'ほかの文' : flowing ? '押すと、下の欄に文が入ります。' : p.ev ? '押すと、下の欄に文が入ります。' : '押すと、下の欄に文が入ります。なければ、そのまま「終わり」。'), phrases(JDAT_PHRASES[p.k].filter(t => t !== FLAG && !first.includes(t))));
      if (p.k === 'other_issues') parts.push(phrases([FLAG]), el('p', '暴力を受けたとき、身の危険を感じるときは、その場を離れて、すぐに110番してください。', 'ok-110'), el('p', '書きにくいこと（カスハラ、暴言、暴力など）があったときは、上の赤いボタンだけを押し、くわしいことは本部に直接伝えてください。', 'hm-sub'));
      text.addEventListener('input', () => { setText(p.k, text.value); mark(); });
      mark();
      parts.push(text, el('p', '文字を打つほかに、キーボードのマイクで話して入れることもできます。', 'hm-sub'),
        el('p', '避難者の氏名・生年月日・連絡先など、個人が分かる内容は書かないでください。', 'hm-warn'));
      if (p.ev && flowing) parts.push(evalBox(p, s));
      return parts;
    }
  };

  /* 区分の終わりに、自動で付いた評価を見せる。違うと思えば変えられる */
  function evalBox(p, s) {
    const box = el('div', '', 'hm-box');
    box.style.marginTop = '14px';
    const v = s.groups[p.ev];
    const manual = !!manualEvalOverrides[p.ev];
    const row = el('div', '', 'ez-mark');
    row.append(el('strong', v || '？'), el('span', v ? MARKS[p.ev][v] : '前の質問に答えると、自動で出ます'));
    box.append(el('b', v && !manual ? 'この区分の評価（答えから自動で付きました）' : 'この区分の評価'), row);
    const d = el('details');
    const list = el('div', '', 'ez-opts');
    Object.entries(MARKS[p.ev]).forEach(([m, t]) => list.append(opt(`${m}　${t}`, v === m, () => { choose(p.ev, m); render(); })));
    d.append(el('summary', '実際と違うときは、評価を変える'), list);
    if (manual) d.append(button('自動の評価に戻す', () => { resetEvalToAuto(p.ev); render(); }, 'hm-plain'));
    box.append(d);
    return box;
  }

  /* 選んでも次へは進まない。見直してから「次へ」を押してもらう */
  function answered() {
    render();
  }

  let helpOpen = false; // 「？」を開いた人には、閉じるまで次の質問でも開いておく

  function helpBox(rows) {
    const box = el('div', '', 'ez-help');
    rows.forEach(([t, v]) => {
      const d = el('div');
      d.append(el('b', t), v);
      box.append(d);
    });
    return box;
  }

  /* 聞き方などは「？」の中に畳む。数え方の決まり（人数を答える質問の「迷ったら」）は、数が変わるので出したままにする */
  function help(p) {
    const counting = p.type === 'num' || !!p.num;
    const rows = [['聞き方の例', p.ask], ['見る所', p.see], ['迷ったら', counting ? '' : p.tip]].filter(r => r[1]);
    const out = [];
    if (rows.length) {
      const d = el('details', '', 'ez-tips');
      d.open = helpOpen && !flowing;
      const sum = el('summary');
      sum.append(el('span', p.who || '迷ったら'), el('b', p.ask || p.see ? '？ 聞き方' : '？ ヒント'));
      sum.addEventListener('click', () => { if (!flowing) helpOpen = !d.open; });
      d.append(sum, helpBox(rows));
      out.push(d);
    } else if (p.who) out.push(el('p', p.who, 'ez-who'));
    if (counting && p.tip) out.push(helpBox([['数え方', p.tip]]));
    return out;
  }

  /* 「近くに、かかれる歯科はありますか？」に、近くの歯科医院を見るボタンを付ける。答えは自動では入れない */
  const shikaButton = (p, s) => (p.k === 'q1' ? [button('🦷 近くの歯科医院を見る（見本）', () => okShika.open(s.fields.shelter_name, s.fields.municipality), 'hm-plain ez-shika')] : []);

  /* 本人に聞く質問に、外国語の指さし画面を開くボタンを付ける。通訳が要るときは、特記事項（その他）に言葉を書ける */
  function interpreter(jp, push) {
    const text = `${jp}の通訳が必要`;
    if (push) {
      togglePhrase('other_issues', text);
      if (flowing) { refill(PAGES.findIndex(p => p.k === 'other_issues'), state()); markFlow(); } // 並べて書く画面では、下の欄も出し直す
    }
    return String(state().fields.other_issues || '').includes(`${text}。`);
  }
  const gaikokuButton = p => (okGaikoku.asks(p.k) ? [button('🌐 外国語で聞く（見本）', () => okGaikoku.open(p.k, interpreter), 'hm-plain ez-gai')] : []);

  function modelText(p) {
    if (p.type !== 'pick') return p.model + (['num', 'bd'].includes(p.type) ? '人' : '');
    return options(p.k).find(([v]) => v === p.model)[1] + (p.modelNum ? `・約${p.modelNum}人` : '');
  }

  /* ここまでに書いた内容を、1枚で見る。押した質問へ移れる */
  function renderList() {
    const s = state();
    const left = PAGES.filter(p => !isAnswered(p, s)).length;
    const title = el('h1', 'ここまでの記入', 'ez-q');
    title.tabIndex = -1;
    const parts = [title, el('p', left ? `あと${left}問あります。直したい所や、まだの所を押すと、その質問へ移ります。` : '全部の質問に答えました。直したい所を押すと、その質問へ移ります。')];
    let i = 0;
    window.okEasy.answers(s).forEach(([name, rows, mark, meaning], n) => {
      const list = el('div', '', 'ez-jump');
      list.append(el('h2', `${n + 1}　${name}`));
      rows.forEach(([form, answer, free]) => {
        const q = ALL[i++];
        const done = isAnswered(q, s);
        const b = button('', () => { listing = false; if (!PAGES.includes(q)) PAGES = ALL; go(PAGES.indexOf(q)); }, done ? '' : 'yet');
        b.append(el('small', form), el('b', filled(answer) ? answer : free ? 'なし' : 'まだ'));
        if (!done && filled(answer)) b.append(el('small', '人数がまだです'));
        list.append(b);
      });
      if (mark) list.append(el('p', `評価　${mark}　${meaning || 'まだ付いていません'}`, 'ez-ok'));
      parts.push(list);
    });
    const nav = el('div', '', 'ez-nav');
    nav.append(button('← 質問に戻る', () => { listing = false; render(true); }, 'hm-main'));
    ctx.body.replaceChildren(...parts, nav);
    ctx.body.oninput = null;
    document.body.classList.add('ok-easy');
    ctx.renderHere();
  }

  /* ===== タブレット：全部の質問を1枚に並べ、上から下へ流しながら答える =====
     広い画面では初めからこの形。スマホでも「全部の質問を並べて書く」で選べる。「1問ずつにする」で戻る。質問・答え・自動の評価は1問ずつの画面と同じ */
  const ONE_KEY = 'toyama_plus_saishi_2_1_one_v1'; // 書き方を自分で選んだ人の印。1＝1問ずつ、all＝並べて書く
  const wide = () => innerWidth >= 700 && Math.min(screen.width, screen.height) >= 600;
  const all = () => { // 並べて書くか。選んでいなければ、広い画面だけ並べる
    let v = null;
    try { v = localStorage.getItem(ONE_KEY); } catch (e) { /* 読めないときは、画面の広さで決める */ }
    return v ? v === 'all' : wide();
  };
  const SHORT = ['はじめに', '人数', '調べ方', '受診', '水・場所', '用具', '介助', '困り事', '伝達']; // 上に1列で並べる短い名前
  let flowing = false; // 今、流して書く画面か
  let cards = []; // 質問の順のまとまり
  let cur = 0; // 今さわっている質問
  let spots = {}; // 1つずつの画面に出ている質問。[PAGES の番号] → 場所
  const area = () => (flowing ? cards[cur] : spots[cur] && spots[cur].isConnected ? spots[cur] : ctx.body);

  function useOne(on) {
    try { localStorage.setItem(ONE_KEY, on ? '1' : 'all'); } catch (e) { /* 覚えられなくても切り替わる */ }
    onlyOpen = false;
    listing = false;
    at = flowing ? cur : at;
    flowing = false;
    render(true);
    land();
  }

  function fillCard(i, s) {
    const card = cards[i];
    const p = PAGES[i];
    const practice = ctx.isPractice(s);
    const head = el('div', '', 'fl-head');
    head.append(el('h3', p.t), el('small', p.form));
    const parts = [head];
    if (practice && p.say) {
      const say = el('div', '', 'ez-say');
      say.append(el('b', '練習：こんな様子だったとします（架空）'), p.say);
      parts.push(say);
    }
    parts.push(...help(p), ...shikaButton(p, s), ...gaikokuButton(p), ...BODY[p.type](p, s, practice));
    const alertBox = el('div', '', 'fl-alert');
    alertBox.setAttribute('aria-live', 'polite');
    parts.push(alertBox);
    if (practice && p.model && isAnswered(p, s)) parts.push(el('div', answerText(p, s).replace('約', '') === modelText(p).replace('約', '') ? `見本と同じです：${modelText(p)}` : `見本の答え：${modelText(p)}`, 'ez-ok'));
    if (p.urgent) parts.push(el('p', '息苦しい、声が出しにくい、つばを飲み込めない、口が開かず首や口の底まで腫れている、血が止まらない方がいたら、すぐ医療チーム・救急へ。', 'hm-warn'));
    card.replaceChildren(...parts);
    if (p.type === 'note') foldNote(card);
    const num = card.querySelector('.ez-num');
    if (num) (num.closest('.ez-opts') || num).after(alertBox);
  }

  /* 特記事項は、文のボタンが多くて長くなるので、答えに合いそうな文だけを出し、ほかは畳む */
  function foldNote(card) {
    const lists = [...card.querySelectorAll(':scope > .ez-phr')].filter(x => !x.querySelector('.ok-flag'));
    const rest = lists[lists.length - 1];
    const label = rest && rest.previousElementSibling;
    if (!rest || label.tagName !== 'P') return;
    const d = el('details', '', 'fl-more');
    label.before(d);
    label.remove();
    d.append(el('summary', lists.length > 1 ? 'ほかの文から選ぶ' : 'よく使う文から選ぶ'), rest);
    if (rest.querySelector('[aria-pressed="true"]')) d.open = true;
  }

  /* 開いていた所と、押したボタンを保ったまま作り直す */
  function refill(i, s) {
    const card = cards[i];
    const name = b => b.textContent;
    const open = [...card.querySelectorAll('details[open] > summary')].map(name);
    const had = card.contains(document.activeElement) && document.activeElement.tagName === 'BUTTON' && name(document.activeElement);
    fillCard(i, s);
    card.querySelectorAll('details').forEach(d => { if (open.includes(name(d.querySelector('summary')))) d.open = true; });
    const b = had && [...card.querySelectorAll('button')].find(x => name(x) === had);
    if (b) b.focus({ preventScroll: true });
  }

  /* 答えの有無の印、人数の知らせ、残りの数 */
  function markFlow() {
    const s = state();
    PAGES.forEach((p, i) => {
      const ok = isAnswered(p, s);
      cards[i].classList.toggle('done', ok && (p.type !== 'note' || filled(s.fields[p.k])));
      cards[i].classList.toggle('yet', !ok);
      const box = cards[i].querySelector('.fl-alert');
      const odd = oddNumbers(p);
      box.className = `fl-alert${odd.length ? ` ez-alert${odd.some(x => x.level === 'bad') ? ' bad' : ''}` : ''}`;
      box.replaceChildren(...odd.map(x => el('p', `⚠️ ${x.text}`)));
    });
    ctx.body.querySelectorAll('.fl-jump button').forEach((b, n) => {
      const left = PAGES.filter(p => p.s === n && !isAnswered(p, s)).length;
      b.classList.toggle('done', !left && PAGES.some(p => p.s === n && (p.type !== 'note' || filled(s.fields[p.k]))) && (n < SECTIONS.length - 1 || filled(s.fields.other_issues)));
      b.setAttribute('aria-label', `${sectionName(n)}へ移る（${left ? `あと${left}問` : '済み'}）`);
    });
    const left = PAGES.filter(p => !isAnswered(p, s)).length;
    ctx.body.querySelector('.fl-left').textContent = left ? `あと${left}問` : '全部書けました';
    ctx.body.querySelector('.fl-next').hidden = !left;
    ctx.body.querySelector('.fl-end').className = `fl-end ${left ? 'hm-plain' : 'hm-main'}`;
  }

  const toCard = i => { cur = i; cards[i].scrollIntoView({ block: 'start' }); };

  function buildFlow(moved) {
    const s = state();
    flowing = true;
    cards = PAGES.map((p, i) => {
      const c = el('section', '', `fl-q fl-${p.type}`);
      const here = () => { cur = i; };
      ['pointerdown', 'focusin', 'click'].forEach(t => c.addEventListener(t, here, true));
      c.addEventListener('input', () => {
        const n = PAGES.findIndex(x => x.s === p.s && x.ev);
        if (p.type !== 'note' && n !== -1) refill(n, state()); // 人数で自動の評価が変わる
        markFlow();
      });
      return c;
    });
    cards.forEach((c, i) => fillCard(i, s));
    const title = el('h1', '避難所で書く', 'ez-q');
    title.tabIndex = -1;
    const top = el('div', '', 'ez-top');
    top.append(title, button('1問ずつにする', () => useOne(true), 'ez-look'));
    const jump = el('nav', '', 'fl-jump');
    jump.setAttribute('aria-label', '区分へ移る');
    const parts = [top, el('p', `上から順に、流しながら答えてください。${ctx.isPractice(s) ? '練習中です（本部には送られません）。' : '自動で保存します。'}`, 'hm-sub'),
      el('p', '避難者の氏名・生年月日・連絡先など、個人が分かる内容は書かないでください。', 'hm-warn'), jump];
    SECTIONS.forEach((name, n) => {
      const h = el('h2', `${n + 1}　${sectionName(n)}`, 'fl-sec');
      jump.append(button(SHORT[n], () => h.scrollIntoView({ block: 'start' })));
      parts.push(h, ...cards.filter((c, i) => PAGES[i].s === n));
    });
    const size = el('details', '', 'ez-size');
    size.append(el('summary', '文字の大きさを変える'), ctx.sizeBox);
    const nav = el('div', '', 'ez-nav');
    const find = button(wide() ? '次の「まだ」へ ↓' : '次の「まだ」↓', () => {
      const now = state();
      const open = PAGES.map((p, i) => i).filter(i => !isAnswered(PAGES[i], now));
      if (!open.length) return;
      const line = cards[0].getBoundingClientRect().top; // 今見えている所より下の「まだ」を先に
      const view = ctx.body.parentElement.getBoundingClientRect().top + 200;
      toCard(open.find(i => cards[i].getBoundingClientRect().top > view && line <= view) ?? open[0]);
    }, 'fl-next hm-main');
    nav.append(el('b', '', 'fl-left'), find, button(wide() ? '書きもれを確かめる →' : '確かめる →', () => ctx.show('check'), 'fl-end hm-plain'));
    ctx.body.replaceChildren(...parts, size, nav);
    ctx.body.oninput = null;
    document.body.classList.add('ok-easy', 'ok-flow');
    ctx.renderHere();
    const bar = ctx.body.parentElement.querySelector('.hm-here');
    ctx.body.style.setProperty('--fltop', `${bar.offsetHeight}px`);
    markFlow();
    if (at > 0) toCard(at); else if (moved === true) ctx.body.parentElement.scrollTop = 0;
  }

  function renderFlow(moved) {
    if (!flowing || !cards.length || !cards[0].isConnected || moved === true) { buildFlow(moved); return; }
    const s = state();
    const home = ctx.body.parentElement;
    const before = cards[cur].getBoundingClientRect().top;
    const redo = PAGES.map((p, i) => i).filter(i => {
      const p = PAGES[i];
      return i === cur || p.kids || ['place', 'when', 'author'].includes(p.type) || (p.ev && p.s === PAGES[cur].s);
    });
    redo.forEach(i => refill(i, s));
    ctx.renderHere();
    markFlow();
    home.scrollTop += cards[cur].getBoundingClientRect().top - before; // 押した所が動かないように
  }

  window.addEventListener('resize', () => { // 回したとき。文字を打つキーボードが出たときは変えない
    if (!document.body.classList.contains('ok-easy') || all() === flowing) return;
    if (flowing) at = cur;
    flowing = false;
    render(true);
  });

  function render(moved) {
    if (all()) { listing = false; renderFlow(moved); return; }
    flowing = false;
    document.body.classList.remove('ok-flow');
    if (listing) { renderList(); return; }
    const s = state();
    const list = stepsOf();
    const n = stepAt(list);
    const pages = list[n].map(i => PAGES[i]);
    const p = pages[0];
    const practice = ctx.isPractice(s);
    const mine = list.filter(x => PAGES[x[0]].s === p.s);
    const bd = p.type === 'bd';
    const top = el('div', '', 'ez-top');
    top.append(el('b', `${p.s + 1}　${sectionName(p.s)}`), button('📋 記入を見る', () => { listing = true; render(); ctx.body.parentElement.scrollTop = 0; ctx.body.querySelector('h1').focus({ preventScroll: true }); }, 'ez-look'));
    const bar = el('progress');
    bar.max = list.length;
    bar.value = n + 1;
    bar.setAttribute('aria-label', '進みぐあい');
    const title = el('h1', bd ? 'それぞれ、何人ですか？' : p.type === 'place' ? 'この避難所と日時で合っていますか？' : p.t, 'ez-q');
    title.tabIndex = -1;
    const form = p.type === 'place' ? '避難所等の名称・市町村名・連絡先、評価年月日・時間' : p.form;
    const parts = [top, bar, el('div', `この区分 ${mine.indexOf(list[n]) + 1}/${mine.length}　全体 ${n + 1}/${list.length}画面　${practice ? '練習中（本部には送られません）' : '自動で保存'}`, 'hm-sub'), title, ...(bd ? [] : [el('p', `用紙の項目：${form}`, 'ez-form')])];
    const sayBox = list => {
      const say = el('div', '', 'ez-say');
      say.append(el('b', '練習：こんな様子だったとします（架空）'), ...list.map(t => el('div', t)));
      return say;
    };
    const same = x => el('div', answerText(x, s).replace('約', '') === modelText(x).replace('約', '') ? `見本と同じです：${modelText(x)}` : `見本の答え：${modelText(x)}`, 'ez-ok');
    if (bd) {
      if (practice) parts.push(sayBox(pages.map(x => x.say)));
      const d = el('details', '', 'ez-tips');
      d.open = helpOpen;
      const sum = el('summary');
      sum.append(el('span', p.who), el('b', '？ 聞き方'));
      sum.addEventListener('click', () => { helpOpen = !d.open; });
      d.append(sum, helpBox(pages.map(x => [x.b, x.ask])));
      parts.push(d, el('p', 'だいたいで大丈夫です。「人」を押すと、％でも書けます。', 'hm-sub'));
    }
    /* 作り直す前に、開いてあった所（書き足す・日時を直す）を覚えておく */
    const keep = moved === true ? [] : ['st-note', 'ez-when'].filter(c => ctx.body.querySelector(`details.${c}[open]`));
    spots = {};
    const alertBox = el('div');
    alertBox.setAttribute('aria-live', 'polite');
    const fill = i => {
      const x = PAGES[i];
      const box = spots[i];
      const inner = [];
      if (x.type === 'note' && pages.length > 1) {
        const old = box.querySelector('details.st-note');
        const open = old ? old.open : keep.includes('st-note') || filled(s.fields[x.k]);
        const now = state();
        const wanted = new Set(HINTS.filter(([q, v, t]) => now.groups[q] && v.includes(now.groups[q]) && JDAT_PHRASES[x.k].includes(t)).map(h => h[2])).size;
        const d = el('details', '', 'st-note');
        d.open = open;
        d.append(el('summary', filled(now.fields[x.k]) ? '✏️ 書き足した文' : wanted ? `✏️ 書き足す（答えに合いそうな文が${wanted}つあります）` : '✏️ 書き足す（なければ、そのまま次へ）'),
          el('p', `用紙の項目：${x.form.replace(/・評価.*$/, '')}`, 'ez-form'), ...(practice && x.say ? [sayBox([x.say])] : []), ...help(x), ...BODY.note(x, now, practice));
        if (now.groups[x.ev] || isAnswered(pages[0], now) || i === at) inner.push(evalBox(x, now));
        inner.push(d);
      } else {
        if (bd) inner.push(el('b', x.b, 'st-name'));
        else if (pages.length > 1 && x.type !== 'pick') inner.push(el('h2', x.type === 'when' ? '調べた日時' : '避難所'));
        if (!bd) {
          if (practice && x.say) inner.push(sayBox([x.say]));
          inner.push(...help(x), ...shikaButton(x, s), ...gaikokuButton(x));
        }
        inner.push(...BODY[x.type](x, s, practice));
        if (practice && x.model && isAnswered(x, s)) inner.push(same(x));
        if (x.urgent) inner.push(el('p', '息苦しい、声が出しにくい、つばを飲み込めない、口が開かず首や口の底まで腫れている、血が止まらない方がいたら、すぐ医療チーム・救急へ。', 'hm-warn'));
      }
      box.replaceChildren(...inner);
    };
    list[n].forEach(i => {
      const box = el('section', '', `st${bd ? ' st-bd' : ''}`);
      spots[i] = box;
      ['pointerdown', 'focusin', 'click'].forEach(t => box.addEventListener(t, () => { cur = i; }, true));
      fill(i);
      parts.push(box);
    });
    const checkNumbers = () => {
      const odd = oddIn(pages);
      alertBox.className = odd.length ? `ez-alert${odd.some(i => i.level === 'bad') ? ' bad' : ''}` : '';
      const had = alertBox.childElementCount;
      if (bd && !had) (spots[cur] && list[n].includes(cur) ? spots[cur] : spots[list[n][list[n].length - 1]]).after(alertBox); // 内訳では、打っている行のすぐ下に出す
      alertBox.replaceChildren(...odd.map(i => el('p', `⚠️ ${i.text}`)));
      if (odd.length && !had) alertBox.scrollIntoView({ block: 'nearest' }); // 小さい画面でも、出た知らせが見えるように
    };
    parts.push(alertBox);
    const last = n > 0 && !onlyOpen && PAGES[list[n - 1].filter(i => PAGES[i].type !== 'note').pop()];
    const before = last && last.type !== 'bd' && answerText(last, s);
    if (before) parts.push(el('p', `前の答え：${last.form.replace(/・\d+\. 人数$/, '')} → ${before}（違うときは「戻る」）`, 'hm-sub'));
    const size = el('details', '', 'ez-size');
    size.append(el('summary', '文字の大きさ・並べ方を変える'), ctx.sizeBox, button('全部の質問を並べて書く（慣れた方向け）', () => useOne(false), 'hm-plain'));
    parts.push(size);
    const nav = el('div', '', 'ez-nav');
    const end = n === list.length - 1;
    const forward = button('', next, 'hm-main');
    /* 数や文字を打っている間も、ボタンの文を答えの有無に合わせる */
    const label = () => {
      const now = state();
      const ok = pages.every(x => isAnswered(x, now));
      forward.textContent = end && !onlyOpen ? '終わり　→ 書きもれを確かめる' : ok ? (p.type === 'place' ? 'はい　→ 次へ' : '次へ →') : 'あとで答える →';
      forward.className = ok ? 'hm-main' : 'hm-plain ez-later';
    };
    label();
    nav.append(button(onlyOpen ? '一覧へ' : '← 戻る', back, 'hm-plain'), forward);
    ctx.body.replaceChildren(...parts, nav);
    const num = !bd && ctx.body.querySelector('.ez-num');
    if (num) num.after(alertBox); // 知らせは、数の欄のすぐ下に出す
    checkNumbers();
    if (keep.includes('ez-when')) ctx.body.querySelector('details.ez-when').open = true;
    ctx.body.oninput = e => {
      label();
      checkNumbers();
      const note = pages.length > 1 && list[n].find(i => PAGES[i].type === 'note');
      if (note && !spots[note].contains(e.target)) fill(note); // 人数で自動の評価が変わる
    };
    document.body.classList.add('ok-easy');
    ctx.renderHere();
    if (moved === true) {
      ctx.body.parentElement.scrollTop = 0;
      title.focus({ preventScroll: true });
    }
  }

  window.okEasy = {
    attach(c) { ctx = c; },
    render,
    /* 書き始めは最初の質問から、続きは最初の「まだ」の質問から。key があれば、その質問から */
    start(key) {
      useAutoEval();
      listing = false;
      flowing = false;
      const s = state();
      onlyOpen = !!key;
      if (key === 'author_name') PAGES = ALL; else choosePages(s);
      const open = PAGES.findIndex(p => !isAnswered(p, s));
      const begun = PAGES.some(p => ['num', 'bd', 'pick', 'info'].includes(p.type) && isAnswered(p, s));
      at = key ? Math.max(0, PAGES.findIndex(p => p.k === key || p.ev === key || p.num === key || `${p.k}_unit` === key || (p.type === 'bd' && `${p.k}_num` === key) || (p.type === 'info' && key === 'info_evac_count') || (p.type === 'place' && ['municipality', 'shelter_contact'].includes(key)))) : !begun ? 0 : open === -1 ? 0 : open;
    },
    /* まだ答えていない質問。[入力欄の名前, 質問] */
    open(s) { return ALL.filter(p => !isAnswered(p, s)).map(p => [p.k, p.t]); },
    /* 書いた記録を読むための一覧。[区分, [[項目, 答え（なければ空）]], 評価の記号, 評価の意味] */
    answers(s) {
      const f = s.fields;
      const c = s.checks || {};
      const more = {
        place: () => [f.shelter_name, f.municipality, f.shelter_contact].filter(filled).join('　'),
        when: p => (isAnswered(p, s) ? `${f.eval_year}年${f.eval_month}月${f.eval_day}日${filled(f.eval_hour) ? ` ${s.groups.ampm === 'PM' ? '午後' : '午前'}${f.eval_hour}時${f.eval_min || '0'}分ごろ` : ''}` : ''),
        info: () => [['責任者等', f.info_manager], ['避難者等', filled(f.info_evac_count) ? `約${f.info_evac_count}人` : ''], ['現場の観察'], ['支援活動等'], ['その他', f.info_other]].filter((x, i) => c[`info_${i + 1}`]).map(([t, v]) => (filled(v) ? `${t}（${v}）` : t)).join('、'),
        author: () => [f.author_name, f.author_org].filter(filled).join('　'),
        note: p => f[p.k] || ''
      };
      return SECTIONS.map((name, i) => {
        const pages = ALL.filter(p => p.s === i);
        const ev = (pages.find(p => p.ev) || {}).ev;
        const mark = ev && s.groups[ev];
        return [name, pages.map(p => [p.form, more[p.type] ? more[p.type](p) : answerText(p, s), p.type === 'note']), ev ? mark || '？' : '', mark ? MARKS[ev][mark] : ''];
      });
    },
    sectionOpen(ev, s) { const n = PAGES.find(p => p.ev === ev); return !!n && PAGES.some(p => p.s === n.s && !isAnswered(p, s)); },
    /* 始める質問まで送る（画面を出した後に home.js から呼ぶ） */
    arrive() { if (!flowing) land(); else if (at > 0) toCard(at); },
    leave() { flowing = false; document.body.classList.remove('ok-easy', 'ok-flow'); ctx.body.oninput = null; }
  };
})();
