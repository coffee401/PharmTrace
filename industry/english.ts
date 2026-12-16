import type { CATEGORIES } from "./taxonomy.ts";

type CategoryKey = (typeof CATEGORIES)[number]["key"];

export const CATEGORY_EN: Record<CategoryKey, { label: string; feedLabel: string; section: string }> = {
  formulation: { label: "Formulation", feedLabel: "Formulation", section: "Formulation" },
  delivery: { label: "Drug delivery", feedLabel: "Drug delivery", section: "Drug delivery" },
  biopharmaceutics: { label: "Biopharmaceutics", feedLabel: "Biopharmaceutics", section: "Biopharmaceutics" },
  materials: { label: "Excipients and materials", feedLabel: "Excipients and materials", section: "Excipients and materials" },
  manufacturing: { label: "Manufacturing and quality", feedLabel: "Manufacturing and quality", section: "Manufacturing and quality" },
  stability: { label: "Stability and characterization", feedLabel: "Stability and characterization", section: "Stability and characterization" },
};

export const TAG_EN: Record<string, string> = {
  原始研究: "Original research", 系统综述: "Systematic reviews", 综述: "Reviews", 方法研究: "Methods",
  更正与撤稿: "Corrections and retractions", 出版更正与撤稿: "Corrections and retractions", 体内外相关: "In vitro–in vivo correlation", 学术评论: "Commentary", 其他: "Other",
  "口服制剂": "Oral formulations",
  "缓控释": "Modified release",
  "固体分散体": "Solid dispersions",
  "脂质纳米粒": "Lipid nanoparticles",
  "脂质体": "Liposomes",
  "纳米递送": "Nanodelivery",
  "核酸递送": "Nucleic acid delivery",
  "微针": "Microneedles",
  "经皮给药": "Transdermal delivery",
  "吸入制剂": "Inhaled formulations",
  "溶出": "Dissolution",
  "渗透": "Permeability",
  "药动学": "Pharmacokinetics",
  "生物利用度": "Bioavailability",
  "生物等效性": "Bioequivalence",
  "体内外相关性": "In vitro–in vivo correlation",
  "辅料": "Excipients",
  "水凝胶": "Hydrogels",
  "聚合物": "Polymers",
  "质量源于设计": "Quality by design",
  "连续制造": "Continuous manufacturing",
  "冻干": "Lyophilization",
  "3D 打印": "3D printing",
  "晶型": "Polymorphism",
  "无定形": "Amorphous solids",
  "稳定性": "Stability",
  "表征": "Characterization",
  "体外研究": "In vitro studies",
  "动物研究": "Animal studies",
  "人体研究": "Human studies",
  "计算模拟": "Computational modeling",
};

export const TOPIC_EN: Record<string, { name: string; definition: string }> = {
  "fda": { name: "FDA", definition: "Research on dosage form quality and bioequivalence involving the FDA." },
  "ema": { name: "EMA", definition: "Formulation assessment and regulatory science involving the EMA." },
  "usp": { name: "USP", definition: "Excipient quality, analytical methods and compendial standards involving USP." },
  "nmpa": { name: "NMPA", definition: "Pharmaceutical research and product assessment involving the NMPA." },
  "ich": { name: "ICH", definition: "Research on stability, quality and manufacturing in relation to ICH guidelines." },
  "aaps": { name: "AAPS", definition: "Research and academic discussions involving AAPS." },
  "pmda": { name: "PMDA", definition: "Dosage form and quality evaluation research involving PMDA." },
  "edqm": { name: "EDQM", definition: "Drug quality and standards research involving EDQM." },
  "solid-dispersions": { name: "Solid dispersions", definition: "Drug dispersion in solid matrices, dissolution and physical stability." },
  "lipid-carriers": { name: "Lipid carriers", definition: "Formulation and delivery studies of liposomes and lipid nanoparticles." },
  "nano-delivery": { name: "Nanodelivery", definition: "Delivery, tissue distribution and evaluation of nanocarriers." },
  "nucleic-acids": { name: "Nucleic acid delivery", definition: "Carriers and dosage forms for nucleic acids." },
  "oral": { name: "Oral formulations", definition: "Oral dosage forms, modified release and in vitro drug release." },
  "skin": { name: "Transdermal delivery", definition: "Microneedles, patches and delivery across the skin barrier." },
  "inhalation": { name: "Inhaled formulations", definition: "Formulation properties and assessment of inhaled delivery." },
  "absorption": { name: "Dissolution and absorption", definition: "Dissolution, permeability and in vitro–in vivo correlation." },
  "bioavailability": { name: "Bioavailability", definition: "Drug exposure, bioavailability and bioequivalence across formulations." },
  "excipients": { name: "Excipients and polymers", definition: "Suitability and compatibility of excipients, polymers and hydrogels." },
  "quality": { name: "Pharmaceutical manufacturing", definition: "Quality by design, continuous manufacturing, lyophilization and 3D printing." },
  "solid-state": { name: "Stability and characterization", definition: "Polymorphism, degradation and physicochemical properties during storage." },
  "original-research": { name: "Original research", definition: "Papers reporting new data or independent replication." },
  "reviews": { name: "Reviews", definition: "Narrative reviews, systematic reviews and meta-analyses." },
  "methods": { name: "Methods", definition: "Research developing and validating analytical or assessment methods." },
  "corrections": { name: "Corrections and retractions", definition: "Journal corrections, retractions and expressions of concern." },
  "commentary": { name: "Commentary", definition: "Academic discussion of study design, results and applicability." },
};

export const TOPIC_GROUP_EN: Record<string, { name: string; blurb: string }> = {
  company: { name: "Institutions", blurb: "Papers where the institution is a primary subject" },
  field: { name: "Research areas", blurb: "Browse by dosage form, delivery route, material or research question" },
  genre: { name: "Article types", blurb: "Research, reviews, methods and publication notices" },
};

export const RELEASE_UNIT_EN = { one: "original formulation study", many: "original formulation studies" };
