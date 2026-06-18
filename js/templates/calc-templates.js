// パラメトリック計算問題テンプレート集
// 各テンプレートは generate() を持ち、ランダム数値の問題インスタンスを返す。

function rand(min, max, step = 1) {
  const n = Math.floor((max - min) / step) + 1;
  return min + Math.floor(Math.random() * n) * step;
}
function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}
function fmt(n) {
  return Number(n).toLocaleString('ja-JP');
}

export const TEMPLATES = {
  // 連結会計：評価差額・非支配株主持分・のれん
  'consolidation-eval-nci-goodwill': {
    label: '連結会計（評価差額・非支配株主持分・のれん）',
    generate() {
      // パラメータ生成（整数解になるよう千円の倍数で構成）
      const capital   = rand(10000, 30000, 1000);   // S社資本金
      const retained  = rand(1000, 5000, 1000);     // S社利益剰余金
      const assetUp   = rand(2000, 5000, 500);      // 資産時価評価増
      const liabUp    = pick([0, 500, 1000, 1500]); // 負債時価評価増
      const evalDiff  = assetUp - liabUp;
      const ratio     = pick([60, 70, 75, 80]);
      const modEq     = capital + retained + evalDiff; // 修正後資本

      // 持分按分が整数になるよう ratio を補正
      const denom = ratio === 75 ? 4 : (ratio === 60 || ratio === 80 ? 5 : 10);
      const adjMod = Math.round(modEq / denom) * denom;
      const adjDelta = adjMod - modEq;
      const adjRetained = retained + adjDelta; // 端数を利益剰余金で吸収

      const modEqFinal = capital + adjRetained + evalDiff;
      const premium = rand(2000, 10000, 500);
      const parentShare = Math.round(modEqFinal * ratio / 100);
      const acquisitionCost = parentShare + premium;
      const nci = modEqFinal - parentShare;
      const goodwill = acquisitionCost - parentShare;

      // 子会社 B/S
      const liabBook = rand(25000, 45000, 1000);
      const assetBook = liabBook + capital + adjRetained;
      const assetFair = assetBook + assetUp;
      const liabFair  = liabBook + liabUp;

      // 親会社 B/S（整合する形で）
      const parentCap = rand(40000, 80000, 5000);
      const parentRet = rand(15000, 30000, 1000);
      const parentLiab = rand(40000, 70000, 5000);
      const parentOther = parentLiab + parentCap + parentRet - acquisitionCost;

      const preamble =
`20X1年3月1日にP株式会社は、S株式会社の発行済株式の${ratio}％を${fmt(acquisitionCost)}千円で取得し、S株式会社を子会社とした。同日における両社の貸借対照表は次のとおり。
なお、支配獲得時におけるS社の資産の時価は${fmt(assetFair)}千円、負債の時価は${fmt(liabFair)}千円である。

【P社B/S（単位:千円）】
  S社株式        ${fmt(acquisitionCost)}     ／ 諸負債        ${fmt(parentLiab)}
  その他諸資産   ${fmt(parentOther)}     ／ 資本金        ${fmt(parentCap)}
                                ／ 利益剰余金    ${fmt(parentRet)}

【S社B/S（単位:千円）】
  諸資産         ${fmt(assetBook)}     ／ 諸負債        ${fmt(liabBook)}
                                ／ 資本金        ${fmt(capital)}
                                ／ 利益剰余金    ${fmt(adjRetained)}

全面時価評価法を適用すること。`;

      return {
        preamble,
        fields: [
          {
            label: '問1 評価差額（千円）',
            answer: evalDiff,
            formula: `(資産時価 ${fmt(assetFair)} − 負債時価 ${fmt(liabFair)}) − (資産簿価 ${fmt(assetBook)} − 負債簿価 ${fmt(liabBook)}) ＝ ${fmt(evalDiff)} 千円`,
          },
          {
            label: '問2 非支配株主持分（千円）',
            answer: nci,
            formula: `修正後S社資本 (${fmt(capital)} + ${fmt(adjRetained)} + ${fmt(evalDiff)} = ${fmt(modEqFinal)}) × ${100 - ratio}% ＝ ${fmt(nci)} 千円`,
          },
          {
            label: '問3 のれん（千円）',
            answer: goodwill,
            formula: `取得原価 ${fmt(acquisitionCost)} − 修正後資本 ${fmt(modEqFinal)} × ${ratio}% (=${fmt(parentShare)}) ＝ ${fmt(goodwill)} 千円`,
          },
        ],
      };
    },
  },

  // 固定資産の減損会計
  'impairment-loss': {
    label: '固定資産の減損会計（減損損失の測定）',
    generate() {
      // BV を 100の倍数で生成 → 割引前CF と 回収可能価額が BV を下回る前提
      const bv = rand(80000, 200000, 1000);
      // 認識：割引前将来CF合計 < BV
      const cfShortfall = rand(10000, 40000, 1000);
      const undiscountedCF = bv - cfShortfall;
      // 正味売却価額・使用価値（いずれも BV 未満）
      const nsp = bv - rand(20000, 50000, 1000);
      const viu = bv - rand(15000, 45000, 1000);
      const recoverable = Math.max(nsp, viu);
      const loss = bv - recoverable;
      // 減損後の残存耐用年数
      const remainYears = pick([4, 5, 8, 10]);
      const annualDep = recoverable / remainYears;
      // remainYears で割り切れるよう微調整
      const recoverableAdj = Math.round(recoverable / remainYears) * remainYears;
      const lossAdj = bv - recoverableAdj;
      const annualDepAdj = recoverableAdj / remainYears;

      const preamble =
`X社が保有する建物（帳簿価額 ${fmt(bv)} 千円）について、当期末に減損の兆候が認められた。次の資料に基づき各金額を答えなさい。

【資料】
  ・割引前将来キャッシュ・フローの合計：${fmt(undiscountedCF)} 千円
  ・正味売却価額：${fmt(nsp)} 千円
  ・使用価値：${fmt(viu)} 千円
  ・減損処理後の残存耐用年数：${remainYears} 年（残存価額ゼロ・定額法）

なお、減損損失の認識・測定の判定はすべて当該建物単独で行う。`;

      return {
        preamble,
        fields: [
          {
            label: '問1 回収可能価額（千円）',
            answer: recoverableAdj,
            formula: `回収可能価額 ＝ max(正味売却価額 ${fmt(nsp)}, 使用価値 ${fmt(viu)}) ＝ ${fmt(recoverable)} 千円（端数調整後 ${fmt(recoverableAdj)}）`,
          },
          {
            label: '問2 減損損失（千円）',
            answer: lossAdj,
            formula: `割引前CF ${fmt(undiscountedCF)} ＜ 帳簿価額 ${fmt(bv)} ⇒ 認識する。減損損失 ＝ 帳簿価額 ${fmt(bv)} − 回収可能価額 ${fmt(recoverableAdj)} ＝ ${fmt(lossAdj)} 千円`,
          },
          {
            label: '問3 減損処理後の年間減価償却費（千円）',
            answer: annualDepAdj,
            formula: `減損後帳簿価額 ${fmt(recoverableAdj)} ÷ 残存耐用年数 ${remainYears}年 ＝ ${fmt(annualDepAdj)} 千円`,
          },
        ],
      };
    },
  },

  // 税効果会計（将来減算一時差異）
  'tax-effect-basic': {
    label: '税効果会計（課税所得・法人税等・繰延税金資産）',
    generate() {
      // 法定実効税率は割り切れる値を使う（30%, 40%）
      const rate = pick([30, 40]);
      // 一時差異増加 → rate 適用後が整数になるよう調整
      const tempIncrease = rand(2000, 8000, 100) * 10; // 1000の倍数化
      // 永久差異
      const addback = rand(1000, 5000, 100) * 10; // 損金不算入（交際費等）
      const deduct  = pick([0, 1000, 2000, 3000]); // 益金不算入（受取配当金等）
      // 税引前当期純利益（課税所得が正になる範囲）
      const profit = rand(30000, 80000, 1000);

      const taxableIncome = profit + addback - deduct + tempIncrease;
      const corpTax = Math.round(taxableIncome * rate / 100);
      const dta = Math.round(tempIncrease * rate / 100);
      // 損益計算書上の法人税等合計
      const taxAdj = -dta; // 法人税等調整額（マイナスは利益にプラス）
      const totalTaxOnPL = corpTax + taxAdj;

      const preamble =
`X社の当期に関する次の資料に基づき、各金額を答えなさい。法定実効税率は ${rate}％ とする。

【資料】
  1. 税引前当期純利益：${fmt(profit)} 千円
  2. 損金不算入額（交際費等）：${fmt(addback)} 千円（永久差異）
  3. 益金不算入額（受取配当金等）：${fmt(deduct)} 千円（永久差異）
  4. 当期に新たに発生した将来減算一時差異：${fmt(tempIncrease)} 千円
     （期首一時差異残高はゼロとする）

なお、税効果会計を適用する。`;

      return {
        preamble,
        fields: [
          {
            label: '問1 課税所得（千円）',
            answer: taxableIncome,
            formula: `税引前 ${fmt(profit)} ＋ 加算 ${fmt(addback)} − 減算 ${fmt(deduct)} ＋ 一時差異 ${fmt(tempIncrease)} ＝ ${fmt(taxableIncome)} 千円`,
          },
          {
            label: `問2 法人税等（千円）`,
            answer: corpTax,
            formula: `課税所得 ${fmt(taxableIncome)} × ${rate}% ＝ ${fmt(corpTax)} 千円`,
          },
          {
            label: '問3 繰延税金資産（千円）',
            answer: dta,
            formula: `将来減算一時差異 ${fmt(tempIncrease)} × ${rate}% ＝ ${fmt(dta)} 千円（借方：繰延税金資産／貸方：法人税等調整額）`,
          },
          {
            label: '問4 P/L上の「法人税、住民税及び事業税」差引後の税金費用（千円）',
            answer: totalTaxOnPL,
            formula: `法人税等 ${fmt(corpTax)} ＋ 法人税等調整額 (−${fmt(dta)}) ＝ ${fmt(totalTaxOnPL)} 千円  ＝ (税引前 ${fmt(profit)} ＋ ${fmt(addback)} − ${fmt(deduct)}) × ${rate}％`,
          },
        ],
      };
    },
  },

  // ファイナンス・リース（借手・利子込み法 ＆ 利子抜き法の基本）
  'finance-lease-basic': {
    label: 'ファイナンス・リース取引（借手・取得価額と減価償却）',
    generate() {
      // リース期間・年間リース料（整数で割り切れる構成）
      const years = pick([4, 5, 6, 8]);
      const annualPay = rand(1200, 3000, 100); // 千円
      const totalPay = annualPay * years;
      // 見積現金購入価額（総額より小さく、years で割り切れる）
      // 利息相当 = 総額 × 5〜15%
      const intRatePct = pick([5, 8, 10, 12, 15]);
      const interestTotal = Math.round(totalPay * intRatePct / 100);
      // years で割り切れるよう調整
      const intAdj = Math.round(interestTotal / years) * years;
      const cashPurchase = totalPay - intAdj; // 見積現金購入価額
      const annualDep = cashPurchase / years; // 残存価額ゼロ・リース期間定額法
      const annualInterestAvg = intAdj / years;

      const preamble =
`X社（借手）は次のファイナンス・リース取引（所有権移転外）を開始した。借手における計算につき各金額を答えなさい。

【資料】
  ・リース期間：${years} 年
  ・年間リース料：${fmt(annualPay)} 千円（毎期末後払い、計 ${years} 回）
  ・リース料総額：${fmt(totalPay)} 千円
  ・見積現金購入価額：${fmt(cashPurchase)} 千円（貸手の計算利子率は不明）
  ・リース資産は残存価額ゼロ、リース期間を耐用年数とする定額法で減価償却する。`;

      return {
        preamble,
        fields: [
          {
            label: '問1 リース資産・リース債務の計上額（千円）',
            answer: cashPurchase,
            formula: `貸手の計算利子率が不明 ＆ 見積現金購入価額が判明 ⇒ ${fmt(cashPurchase)} と ${fmt(totalPay)} の いずれか低い方 ＝ ${fmt(cashPurchase)} 千円`,
          },
          {
            label: '問2 支払利息相当額の総額（千円）',
            answer: intAdj,
            formula: `リース料総額 ${fmt(totalPay)} − リース資産計上額 ${fmt(cashPurchase)} ＝ ${fmt(intAdj)} 千円`,
          },
          {
            label: '問3 1年あたりの減価償却費（千円）',
            answer: annualDep,
            formula: `${fmt(cashPurchase)} ÷ ${years}年（リース期間定額法・残存ゼロ）＝ ${fmt(annualDep)} 千円`,
          },
          {
            label: '問4 利息相当額を定額法で配分する場合の1年あたり支払利息（千円）',
            answer: annualInterestAvg,
            formula: `${fmt(intAdj)} ÷ ${years}年 ＝ ${fmt(annualInterestAvg)} 千円`,
          },
        ],
      };
    },
  },
};
