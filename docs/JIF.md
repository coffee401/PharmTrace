# v2.1.0 · 年度指标的自动匹配

每日文献更新和月度官网复核后运行 `python scripts/annual_metrics.py`。按校验过的 ISSN 匹配 [ShowJCR](https://github.com/hitfyd/ShowJCR) 年度表，只持久化站内论文和监测期刊涉及的记录。客户端遇到库外期刊会尝试读取同一公开表，核对版本哈希后再匹配，查询不会把论文或个人条件发给表格提供方。

同年度官网值优先，汇编记录单列为参考。跳过无具体数值、标识冲突及无 ISSN 的参考记录。来源不可用时保留已有匹配，年度由数据列确定。期刊目录按影响因子降序时缺值排末尾。只有官网目录中的部分刊物支持按月自动读取官网。以下为早期版本的配置和验收记录。

# 影响因子：年度指标，按月核查

- **JIF 是期刊指标，不是单篇论文质量**。卡片显示数据年度和来源，例如 2026 年发布的 JCR 可报告 2025 JIF。不拿发布日期、CiteScore、JCI、SJR 或五年影响因子补缺。
- 用校验过的 ISSN 和纸本／电子别名匹配已收录和新论文。刊名和 ISSN 矛盾时不给值。缺值表示本站未核实，不表示该刊没有 JIF。
- [自动目录](../config/metrics-sources.json) 只覆盖五本 MDPI 的公开 Imprint：Pharmaceutics、Pharmaceuticals、Pharmacy、Gels、Nanomaterials。定期仅读取公开数值事实和刊名、ISSN、年度，不保存网页内容；检查 [站点条款](https://www.mdpi.com/about/termsofuse/) 与每次实时 [robots](https://www.mdpi.com/robots.txt)。域名、路径、刊名、ISSN、指标与年度须同时匹配；访问受限或页面变化时保留可信旧值并标注原因，不绕登录、防护或限流。
- [期刊指标表](../config/metrics.json) 也保留已人工核实官方来源、明确数据年的条目。Wiley、Frontiers、Ovid 的站点条款有限制；本版不自动读取这些站点，也未把 Springer、Nature 等其他出版商接入自动核查。没有实时查询或复刻 JCR，禁止使用非官方镜像冒充依据。
- [Clarivate Journals API](https://developer.clarivate.com/apis/wos-journal) 需要单独的付费许可与 API 凭证。本版没接入该接口，也不需要 JIF 密钥。若以后需要大范围自动更新，须事先确认许可覆盖自动读取和目标受众展示；机构订阅不等于公开再发布许可。

## 验证记录与部署

本轮测试在原有 29 篇、没有添加任何论文的索引副本完成。单刊首试在 MDPI Imprint 实核 Pharmaceutics 的 2025 JIF 为 6.9。五刊扩展运行自动完成 Pharmacy 2.2、Pharmaceuticals 5.7、Gels 6.4，均明确为 2025；随后以更严格的机器人规则和精确刊名二次复核，三笔再次确认。同次 Pharmaceutics 官网请求未完成，保留 6.9；Nanomaterials 本轮未取得有效页，仍记待核，不假称自动确认。新增六本手工核验刊和三本自动核验刊，当前表中共 39 本有核验值，40 本纳入手动或自动跟进；非全库。

部署后 GitHub 工作流的月任务在北京时间**每月 8 日 09:41**尝试核实（UTC `41 1 8 * *`），不重跑论文；论文任务每天北京时间 **05:17、16:17** 单独运行。也可在 **Actions → Umbrella · 文献更新与发布 → Run workflow** 勾选「只核查期刊 JIF」。不勾选则正常更新论文；GitHub 可能排队。

`python scripts/refresh_metrics.py` 仅更新 JIF 表及索引的 JIF 字段和核查状态，不动题录日期、题名、英文摘要、DOI 或检索信源。遇到网络失败、年份没写明、旧于已核数据、数字冲突时保留可信旧值；失败不改上次成功日。两个任务在同一个队列，正常快进写入，只归档数据表和索引后发布；不需要 PAT。部署设置见 [中文部署说明](DEPLOY.md)。云端试跑不代表已经在个人 GitHub 部署。

网站「信源与覆盖范围」可查看核查结果；论文详情的 JIF 可点击来源。单文件 HTML 是离线快照，不会联网刷新。
