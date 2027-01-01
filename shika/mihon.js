/* 見本：架空の歯科医院。本物の歯科医院の名前・場所・診療状況は入れていない。
   本番では、県歯科医師会が用意する「診療状況一覧」（1行が1つの医院）を、この形で渡す：
   { no:医院番号, name:医院名, hosp:病院歯科か, muni:市町村, addr:住所, tel:電話番号, lat, lon, now:'full'(診療中)|'part'(一部だけ)|'closed'(休診。直れば再開)|'long'(当分休診。全壊・半壊など)|''(未確認), memo:ひとこと, at:確認した日時(ミリ秒), how:確認の方法, usual:普段の診療 }
   見本では、どの避難所を選んでも画面を試せるように、選んだ場所のまわりに並べる */
window.okShikaData = function (lat, lon, muni) {
  const H = 3600000;
  const now = Date.now();
  /* 名前, 病院歯科か, 離れている距離km, 向き(度), 状況, ひとこと, 何時間前, 確認の方法, 普段の診療 */
  let fixed = {}; // 本部用の画面（iin/）で直した内容。この端末の中だけ
  try { fixed = JSON.parse(localStorage.getItem('toyama_plus_saishi_2_1_iin_v1')) || {}; } catch (e) { /* 初めの見本のまま */ }
  return [
    ['見本A歯科医院', false, 0.4, 40, 'full', '', 2, '医院がフォームで回答', '月〜土（木は休み）'],
    ['見本B歯科医院', false, 0.7, 200, '', '', 0, '', '月〜土'],
    ['見本C歯科医院', false, 1.1, 310, 'part', '急患だけ。午前中', 3, '医院がLINEで返信', '月〜金'],
    ['見本D歯科医院', false, 1.6, 120, 'closed', '断水のため', 5, '医院がLINEで返信', '月〜土'],
    ['見本E病院　歯科口腔外科', true, 2.3, 75, 'part', '入院中の方と急患だけ', 4, '県歯科医師会が電話で確認', '月〜金'],
    ['見本F歯科医院', false, 2.9, 250, 'part', '断水のため、急患だけ', 50, '医院がフォームで回答', '月〜土'],
    ['見本G歯科医院', false, 3.8, 15, '', '', 0, '', '月〜金'],
    ['見本H歯科医院', false, 4.6, 165, 'full', '車いすで入れます', 72, '医院がフォームで回答', '月〜土（水は休み）'],
    ['見本I病院　歯科', true, 6.9, 285, '', '', 0, '', '月〜金'],
    ['見本J歯科医院', false, 8.2, 100, 'long', '建物が半壊', 70, '県歯科医師会が電話で確認', '月〜土']
  ].map(([name, hosp, km, deg, state, memo, ago, how, usual], i) => {
    const r = deg * Math.PI / 180;
    const c = { no: `見本${String(i + 1).padStart(3, '0')}`, name, hosp, muni, addr: '（架空の住所）', tel: '（架空の番号）', now: state, memo, at: state ? now - ago * H : 0, how, usual,
      lat: lat + km * Math.cos(r) / 111.2, lon: lon + km * Math.sin(r) / (111.2 * Math.cos(lat * Math.PI / 180)) };
    return { ...c, ...fixed[c.no], again: Number(fixed.again) || 0 };
  });
};
window.okShikaData.sample = true;
