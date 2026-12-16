# 药剂学文献行业包

研究方向采用六个互补的入口。每篇文献只分一个主要方向，其余研究对象和方法用标签提供交叉检索。

| 主方向 | 判断依据 |
|---|---|
| 制剂与处方 | 剂型、处方设计、释药行为 |
| 药物递送 | 载体、分布、给药途径 |
| 生物药剂学 | 吸收、暴露、体内外相关性 |
| 辅料与材料 | 组分功能和相容性 |
| 工艺与质量 | 制造、放大、标准及质量评价 |
| 稳定性与表征 | 固态、降解与理化性质 |

实时论文检索读取 `packages/backend/src/publication/papers.ts`，无需模型。以下配置面向可选的数据库、采集与编辑流程，未启用时不会对实时结果打分。当前期刊信源的查询条件见 [sources.json](sources.json)。相关性和文献类型只能在实际收到的记录上判断。编辑规则支持更正、撤稿和关注声明，不代表当前信源完整收录这类通知。

- [taxonomy.ts](taxonomy.ts) 和 [topics.json](topics.json) 维护方向、机构及文献类型。英文展示词见 [english.ts](english.ts)。
- [prompts](prompts/) 中的编辑规则要求区分体外、动物与人体证据，保留对照、负面发现及局限。只有标题时不推测摘要。相同主题不足以合并独立论文。
- [selection.ts](selection.ts) 沿用框架的分数门槛和信源类门槛。它们尚未用药剂学样本校准，不代表证据等级。评分只用于可选的编辑流程。
- [gold.example.jsonl](gold.example.jsonl)、[relation-gold.example.jsonl](relation-gold.example.jsonl) 和 [story-digest-eval.example.jsonl](story-digest-eval.example.jsonl) 均为合成示例，供检查输入格式和理解标注方式。它们不进入读者文献库，也不用于声称准确率。

启用模型前，按[校准说明](../docs/selection.md)用独立标注的文献评估查准率和查全率，分别检查跨方向研究、阴性结果、预印本和重复索引。
