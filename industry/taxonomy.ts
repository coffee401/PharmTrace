// 分类 key 用于网址、接口与订阅。多学科论文按主要研究问题选一类，其他方向用标签交叉检索。
export const CATEGORIES = [
  { key: "formulation", tagColor: "indigo", label: "制剂与处方", section: "制剂与处方", guide: "剂型、处方设计、难溶性药物增溶、固体分散体与释药行为。侧重体内暴露或等效性时选生物药剂学。" },
  { key: "delivery", tagColor: "turquoise", label: "药物递送", section: "药物递送", guide: "递送载体、靶向分布、跨屏障递送及新给药途径。仅在背景提及递送不归此类。" },
  { key: "biopharmaceutics", tagColor: "orange", label: "生物药剂学", section: "生物药剂学", guide: "药物吸收、溶出与渗透、制剂药动学、生物利用度、生物等效性、体内外相关性或模型评价。" },
  { key: "materials", tagColor: "violet", label: "辅料与材料", section: "辅料与材料", guide: "辅料、聚合物、脂质等材料的功能、药用适配性和相互作用。若核心是用材料实现递送，归药物递送。" },
  { key: "manufacturing", tagColor: "green", label: "工艺与质量", section: "工艺与质量", guide: "制剂生产、工艺放大、质量源于设计、过程分析、质量控制与标准研究。" },
  { key: "stability", tagColor: "purple", label: "稳定性与表征", section: "稳定性与表征", guide: "固态性质、晶型、物理化学稳定性、降解、储存、包装相容性与表征技术。" },
] as const satisfies ReadonlyArray<{ key: string; tagColor: string; label: string; feedLabel?: string; section: string; guide: string; commentary?: true }>;

// 日报额外统计首次出现且有一手材料的制剂原始研究。仅在同一研究有多份索引记录时对齐分类。
export const RELEASE: { category: string; tag: string; unit: string; leadCategory?: string } | null =
  { category: "formulation", tag: "原始研究", unit: "篇制剂原始研究", leadCategory: "delivery" };

export const PLAIN_TERMS: readonly string[] = ["doi", "pmid", "pmcid", "pubmed"];

// 与 prompts/content-understanding.md 和 prompts/selection-score.md 保持一致。
export const ITEM_TYPES = ["research_paper", "systematic_review", "review", "methods_paper", "correction", "opinion_analysis", "other"] as const;
export const COMMENTARY_TAGS: readonly string[] = ["学术评论"];
export const CATEGORY_TAGS = ["原始研究", "系统综述", "综述", "方法研究", "更正与撤稿", "学术评论", "其他"] as const;
export const TOPIC_TAGS = [
  "口服制剂", "缓控释", "固体分散体", "脂质纳米粒", "脂质体", "纳米递送", "核酸递送", "微针", "经皮给药", "吸入制剂",
  "溶出", "渗透", "药动学", "生物利用度", "生物等效性", "体内外相关性", "辅料", "水凝胶", "聚合物",
  "质量源于设计", "连续制造", "冻干", "3D 打印", "晶型", "无定形", "稳定性", "表征", "体外研究", "动物研究", "人体研究", "计算模拟",
] as const;
export const ENTITY_TAGS = ["FDA", "EMA", "USP", "NMPA", "ICH", "AAPS", "PMDA", "EDQM"] as const;
export const TAG_SYNONYMS: Readonly<Record<string, string>> = {
  论著: "原始研究", 研究论文: "原始研究", "research article": "原始研究", review: "综述", "systematic review": "系统综述",
  "meta-analysis": "系统综述", 荟萃分析: "系统综述", 勘误: "更正与撤稿", 撤稿: "更正与撤稿", 述评: "学术评论",
  lnp: "脂质纳米粒", lnps: "脂质纳米粒", 脂质纳米颗粒: "脂质纳米粒", liposome: "脂质体", liposomes: "脂质体",
  hydrogel: "水凝胶", microneedles: "微针", "solid dispersion": "固体分散体", "amorphous solid dispersion": "固体分散体",
  "3d printing": "3D 打印", "3D打印": "3D 打印", lyophilization: "冻干", qbd: "质量源于设计", dissolution: "溶出",
  pharmacokinetics: "药动学", 药代动力学: "药动学", 药物动力学: "药动学", bioavailability: "生物利用度", bioequivalence: "生物等效性", ivivc: "体内外相关性",
};
export const TAG_DISPLAY: Readonly<Record<string, string | null>> = { 其他: null, "体内外相关性": "体内外相关", "更正与撤稿": "出版更正与撤稿" };

// 仅当机构本身是研究主体时标注。期刊、索引服务和引用某指南都不能据此取得作者身份。
export const ENTITIES: Record<string, { name: string; displayTag: string | null; aliases: string[]; orgNames?: string[]; otherNames?: string[]; ownerOnly?: true }> = {
  fda: { name: "FDA", displayTag: "FDA", aliases: ["FDA", "美国食品药品监督管理局", "U.S. Food and Drug Administration"], orgNames: ["FDA", "U.S. FDA"] },
  ema: { name: "EMA", displayTag: "EMA", aliases: ["EMA", "欧洲药品管理局", "European Medicines Agency"], orgNames: ["EMA"] },
  usp: { name: "USP", displayTag: "USP", aliases: ["USP", "美国药典", "United States Pharmacopeia"], orgNames: ["USP"] },
  nmpa: { name: "国家药监局 / NMPA", displayTag: "NMPA", aliases: ["NMPA", "国家药监局", "国家药品监督管理局", "NMPA / 国家药监局"], orgNames: ["国家药监局", "NMPA"] },
  ich: { name: "ICH", displayTag: "ICH", aliases: ["ICH", "国际人用药品注册技术协调会"], orgNames: ["ICH"] },
  aaps: { name: "AAPS", displayTag: "AAPS", aliases: ["AAPS", "American Association of Pharmaceutical Scientists", "美国药学科学家协会"], orgNames: ["AAPS"] },
  pmda: { name: "PMDA", displayTag: "PMDA", aliases: ["PMDA", "Pharmaceuticals and Medical Devices Agency"], orgNames: ["PMDA"] },
  edqm: { name: "EDQM", displayTag: "EDQM", aliases: ["EDQM", "欧洲药品质量管理局"], orgNames: ["EDQM"] },
};

export const IDENTITY_LEXICON: ReadonlyArray<{ id: string; name: string; patterns: RegExp[] }> = [
  { id: "fda", name: "FDA", patterns: [/\bfda\b|美国食品药品监督管理局|food and drug administration/i] },
  { id: "ema", name: "EMA", patterns: [/\bema\b|欧洲药品管理局|european medicines agency/i] },
  { id: "usp", name: "USP", patterns: [/\busp\b|美国药典|united states pharmacopeia/i] },
  { id: "nmpa", name: "NMPA", patterns: [/\bnmpa\b|国家药监局|国家药品监督管理局/i] },
  { id: "ich", name: "ICH", patterns: [/\bich\b|国际人用药品注册技术协调会/i] },
  { id: "aaps", name: "AAPS", patterns: [/\baaps\b|美国药学科学家协会|american association of pharmaceutical scientists/i] },
  { id: "pmda", name: "PMDA", patterns: [/\bpmda\b|pharmaceuticals and medical devices agency/i] },
  { id: "edqm", name: "EDQM", patterns: [/\bedqm\b|欧洲药品质量管理局/i] },
];
export const PUBLISHER_DOMAINS: ReadonlyArray<{ entityId: string; domains: readonly string[] }> = [
  { entityId: "fda", domains: ["fda.gov"] },
  { entityId: "ema", domains: ["ema.europa.eu"] },
  { entityId: "usp", domains: ["usp.org"] },
  { entityId: "nmpa", domains: ["nmpa.gov.cn"] },
  { entityId: "ich", domains: ["ich.org"] },
  { entityId: "aaps", domains: ["aaps.org"] },
  { entityId: "pmda", domains: ["pmda.go.jp"] },
  { entityId: "edqm", domains: ["edqm.eu"] },
];
export const IDENTITY_CONTEXT_ALIASES: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [
  { entityId: "fda", pattern: /@US_FDA\b/i },
  { entityId: "ema", pattern: /@EMA_News\b/i },
];

// 机构名只是辅助线索。不能因为制剂、药物或剂型相同就把两篇独立研究合并。
export const GROUPING_PACK = {
  entities: IDENTITY_LEXICON.flatMap(({ id, patterns }) => patterns.map((pattern) => ({ id, pattern }))),
  productFamilies: [],
  hostSurfaces: [],
  benchmarks: [],
  researchOrgs: Object.keys(ENTITIES),
  rollingUrlPrefixes: [],
} as const;
