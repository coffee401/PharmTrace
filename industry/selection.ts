// 两次独立评分相加，达到对应门槛的两倍才进入候选。以下沿用上游默认值，尚未用药剂学样本校准。
// 校准时使用站主独立标注的资料，按 docs/selection.md 评估查准率和查全率。
export const SELECTION = {
  thresholds: { T1: 60, T1_5: 65, T2: 76 } as Record<string, number>,
  // 不因期刊影响因子、机构声誉或开放获取状态改变门槛。
  classes: {
    multidisciplinary: { label: "综合性学术信源", threshold: 70 },
    secondary: { label: "二次文献解读", threshold: 76 },
  } as Record<string, { label: string; threshold: number }>,
  understandFloor: 50,
  browseFloor: 40,
} as const;
