// 只修正明显的夸大措辞，保留研究对象、数值和不确定性。
export const READER_WORDING: ReadonlyArray<readonly [RegExp, string]> = [
  [/重磅|炸裂|震撼发布|颠覆性突破|划时代突破|革命性突破/u, "删除宣传措辞，保留原文有证据的结果和边界"],
];
