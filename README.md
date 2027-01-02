# 安布雷拉 · 药剂学文献追踪 v2.1.5

[打开网站](https://coffee401.github.io/PharmTrace/) · [查看定时更新和部署记录](https://github.com/coffee401/PharmTrace/actions/workflows/umbrella.yml)

[v2.1.5 更新说明](CHANGELOG.md) · [期刊和主题配置](config/)

**日常阅读**　「最新发表」优先按在线发表日排列。「最近更新」可以找到此前已经发表但最近才发现的论文。点卡片看中英文题名、可用的作者摘要和两种日期。日历支持过去的日期，空白日期可选「补查当天」。同一浏览器再次打开有更新的索引后，可查看上次打开之后新增的论文。

**按周期回顾**　周回顾按天补读，月回顾按期刊或方向整理，年回顾可点月份进入月回顾。时间范围沿用当前的检索、关注及筛选条件。缺少月日的记录不会被强行归到元旦。

**期刊与关注**　在「期刊」按全称、简称或 ISSN 搜索，点刊名进入单刊时间线，点关注加入「我的关注」。用首页的 ＋ 添加研究方向和关键词。关注条件自动筛选当前及后续发布的站内论文，仅存在此浏览器。

**检索与收藏**　键入关键词先筛选当前论文。回车或点击联网搜索后会查询 PubMed 和 Crossref，按日期合并结果。单刊视图可以联网查本刊。展开论文点「整理收藏」添加文件夹和笔记，可按当前收藏结果导出 RIS 或 BibTeX。换设备前可去阅读设置导出记录。

**手动更新**　点击后由浏览器直接请求 PubMed 和 Crossref，查询近两天核心期刊及部分题名关键词。「补查当天」改用指定的发表日期。快查只发送预设检索条件，不发送阅读笔记和个人检索词。每批最多检查 100 条，结果按 DOI 或 PMID 去重，只在当前浏览器补充。清除浏览器数据会丢失本机补充。正式索引下次收录同篇时使用正式版本。需提前更新全站时，请在 [GitHub 工作流](https://github.com/coffee401/PharmTrace/actions/workflows/umbrella.yml) 运行 Run workflow。

本仓库已由原 PharmTrace 切换为安布雷拉独立静态版本，保留旧版 Git 历史。浏览器保存的旧版笔记、收藏不会自动迁移。GitHub Pages 的同一域名共享浏览器存储，请勿粘贴敏感内容或含凭据的链接。

**离线使用**　下载源码后运行 `python scripts/build.py --single`，然后双击生成的 `安布雷拉-Coffee401版-真实抓取-离线预览.html`。离线文件不自动更新。也可直接打开项目根目录的 `index.html`，保留同目录的资源文件。

**真实抓取版**：取消独立图标和动态标签页图标。打开站点时「安布雷拉」播放一次；点站名可重播，不会重置当前阅读位置或筛选。跟随系统减少动态效果设置，也可在「阅读设置」手动关闭。

## 关于与署名

站点署名为 **Coffee401**。从页脚进入「关于」，作者信息与项目用途会单独显示；可通过「返回时间线」或浏览器后退回到之前的阅读视图。独立 HTML 和 GitHub Pages 子路径都使用同一个关于页与本地插画，不加载第三方资源。插画以 WebP 随源码交付，单文件预览内嵌同一份。页中不放个人经历或联系方式。

## 用 1 分钟核对功能

1. **校对一篇。** 在 [本次运行验收](docs/RUN.md) 找本轮核过的 DOI，搜索后只出现一张论文卡；点标题可看到摘要或明确的原文入口，论文卡右上角的「分享」可复制链接或卡片文字。系统支持时也可调起分享面板，由你自己决定发给谁。
2. **时间说明。** 日期视图旁打开说明，查看当前索引跨度，区别发表日、首次收录日和已核时分。跨度不表示历史查全；只有年或月的资料不硬填 1 日。
3. **原文和中文。** 中文优先时，允许公开翻译且已有译文的作者摘要默认显示标注「中文摘要（未核机译）」的译文，可一键核对原文。英文摘要缺译时在本机即时补译，发现数值或术语疑点时提示核对。没有可转载摘要就给原文入口；阅读设置可全局切回原文。
4. **回顾一周或一个月。** 自然周从周一到周日；自然月按月历排列。切换最近更新可找原先发表、这次才入库的记录。主题与期刊可搜索、多选，同时可指定收录路径、只看有报道、未读或开放全文。
5. **保存。** 点书签收藏，筛选页可把当前结果导出为 RIS。已读与收藏的本机备份不含 PDF 或你自行粘贴的摘要。

本版从 **0 篇** 启动，未预先加入手工论文、导读或报道。随包的页是这次真实获取后的静态快照，不会自行联网刷新。实际条数、检索窗口、双源去重和机器翻译状态见 [本次运行验收](docs/RUN.md)。缺 JIF 标为暂缺，筛选可选择保留；没有报道的状态也不表示没有其他渠道报道。

## 在其他 GitHub 仓库部署副本

[独立中文部署说明（含未来可复制给 Codex 的提示）](docs/DEPLOY.md) · [只复制提示文字](docs/交给Codex的部署提示.txt)

**不要直接上传 ZIP。** 新建空仓库，默认分支用 `main`。下列步骤由仓库所有人操作。GitHub Pages 通常对外公开，私有仓库也不一定意味着站点私密；先确认计划、可见范围与 Actions 额度。不要把私有文稿、受限 PDF、令牌、个人微信或个人阅读备份放进仓库。

1. 解压，把**目录里的文件与文件夹**上传到仓库根目录，保证 `index.html` 和 `.github/workflows/umbrella.yml` 直接在对应位置，不能再多套一层项目目录。用 GitHub Desktop 或 Git 上传可避免漏掉隐藏目录。若浏览器漏传 `.github`，用 GitHub 的 **Add file → Create new file**，名称输入 `.github/workflows/umbrella.yml`，粘贴包内同名文件全文。切勿改成 `.txt`。生成的 `site/` 和预览 HTML 均非运行所必需。
2. 仓库 **Settings → Pages → Build and deployment → Source** 选 **GitHub Actions**。确保 Actions 已开启，仓库策略允许工作流使用指定的 GitHub 官方 Actions，并允许归档任务写入 `main` 上的 `data/feed.js`。若分支保护禁止机器人提交，请使用支持该策略的独立站点仓库；不要为此关闭组织的保护规则。
3. 打开 **Actions → Umbrella · 文献更新与发布 → Run workflow**，选 `main`，首次用默认 4 天。代码 push 只发布当前数据，不触发外部检索；**手动运行或定时运行才会刷新**。若上传时 Pages 尚未配置，先按上一步配置，再运行。
4. 等待 build、archive、deploy 结束。点 deploy 的环境 URL 或 **Settings → Pages → Visit site**。打开「收录与更新」核对生成时间、各来源、完整度及上次成功时间。异常时会保留已有论文；部分成功不等于全部检索成功。
5. 自动刷新计划为 **每天北京时间 05:17、16:17 检索，00:37、11:37 补译**。GitHub 可能排队，且任务耗时取决于 API 与翻译量，不承诺准点。长期无活动的公开仓库可能被暂停定时任务；可在 Actions 中重新启用并手动补跑。临时加大回看窗口可在手动运行时选择 1 至 31 天，但高流量时仍受来源上限约束。

[GitHub Pages 自定义工作流](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [定时事件与限制](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule) · [工作流配置](.github/workflows/umbrella.yml)

## 摘要、导读和筛选不是一回事

标题现在点开卡片详情，不会先跳到外站；详情里仍有明确的原文按钮。 作者摘要、译文和导读分开标识；当次可在站内阅读的摘要数，以 [本次运行验收](docs/RUN.md) 为准。没有可转载摘要仍可循出处；网站不擅自翻译或传播限原文及无权再发的正文。见 [摘要权限、本机保存与兼容说明](docs/ABSTRACTS.md)。

- 「研究方向」与「学术期刊」会分别显示当前索引所包含的论文数与监测目录。目录中的「0」表示当前索引未发现匹配记录，**不等于没有发表**。80 本监测刊不是目录全集；论文按主题查询仍可能来自目录外。检索和筛选不会更改后台订阅。想增加后台术语或期刊，修改 [config/topics.json](config/topics.json) 的词组或规范 ISSN／别名，查正反例后执行 GitHub 手动更新。
- 「发现方式」分为 PubMed、Crossref、人工补录；论文出处看期刊和原文，相关报道另筛，并保留其媒体出处。三者不是同一个“信源”。

## 自动更新与机译

- **自动检索**：[PubMed](https://pubmed.ncbi.nlm.nih.gov/) 主题和核心刊、[Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/) 出版方交存记录。期刊名单含 15 本核心、65 本交叉，另做不限期刊的 PubMed 主题检索。12 方向、210 条短语可以按需编辑。默认回查 4 天并补录 90 天内迟收稿；PubMed 单次上限 2,400 条，Crossref 每组每个窗口至多 600 条，触顶与超时会在信源面板提示。回放结果见[验收说明](docs/QA.md)，不是全网覆盖保证。
- **JIF 年度核查**：对允许自动读取的期刊按月尝试更新明确年度的 JIF；遇到失败保留旧值。其它期刊仍按官网逐条人工核验。可手动单独核查，不抓论文。详见 [影响因子范围与实测](docs/JIF.md)。
- **摘要可读性**：当天收录时若来源返回摘要，记录读者可打开的来源页；只有明确允许再发布和翻译的摘要才能收录全文。人工导读必须可回到依据，自动采集不凭题目生成研究结论。国内报道链接仍独立展示。
- **新文自动阅读线索**：GitHub 的手动或定时更新会对确认可再发布和改写的英文摘要做本地规则分析，指出研究对象、读数和证据边界，并链接摘要与句序。自动线索标注待人工复核，不替代摘要译文；未核许可、语言或线索不足就不给。已有人工中文导读优先。此功能无需 API 或额外模型，也不把题名、用户信息或摘要交给第三方。运行方式见 [自动阅读线索](docs/AUTO-READING.md)。
- **后台自动翻译**使用 [HY-MT1.5-1.8B](https://huggingface.co/tencent/HY-MT1.5-1.8B-GGUF) 和 [llama.cpp](https://github.com/ggml-org/llama.cpp/releases/tag/b9000)。每天北京时间 05:17、16:17 随论文刷新，00:37、11:37 继续补译。最多分为四组并行处理，统一核对原文后归档。GitHub Actions 核对两个文件的 SHA-256 后在运行器内推理，无需翻译 API 密钥或打开网站。每轮先检查已有译文，再交错处理缺译和旧机译。版本变化会触发分批重译。失败保留可用版本或原文，下一轮重试。收录时间与翻译时间分别记录。
- **阅读和联网检索**每页最多显示 7 个有结果的日期分组（同一天的论文不拆分），列表顶部和底部均提供上一页、页码和下一页，支持输入页码直接跳转。翻页保留筛选、已读和收藏，联网检索继续向数据库请求下一批仍需点击。临时补查与收藏匹配站内 DOI 或 PMID 后复用译文，尚未入库的记录由支持翻译功能的浏览器补译，沿用[专业术语表](config/pharma-terms.json)检查。临时检索内容不会送到 GitHub 翻译。
- **隐私**：浏览器本地保存收藏、已读与偏好；不收集阅读行为。禁止存储时退回当前页面内存。不同浏览器、设备、域名或离线文件不自动同步，迁移前先备份。若配置 Actions Secret `CONTACT_EMAIL`，此联系方式仅作为 API 请求参数向 NCBI 与 Crossref 标识调用方，不写入页面；默认不提供。外部跳转或主动使用外部翻译时，第三方将按所选操作收到对应地址或文本。

## 维护入口

| 想调整的内容 | 文件 |
| --- | --- |
| 选刊、主题词与英中术语 | [topics.json](config/topics.json) · [glossary.json](config/glossary.json) |
| 自己要补录的论文、导读和报道（本版为空） | [curated.json](config/curated.json) · [extra.json](config/extra.json) · [recent.json](config/recent.json) · [reports.json](config/reports.json) |
| 有年份、ISSN 和公开出处的期刊指标 | [metrics.json](config/metrics.json) |
| 布局、交互、站名动效 | [index.html](index.html) · [styles.css](styles.css) · [app.js](app.js) |
| 刷新 / 合并 / 翻译 / 构建 / 校验 | [scripts/](scripts/) · [tests/](tests/) |
| 设计规划、数据流程、验证和限制 | [设计与维护](docs/DESIGN.md) · [来源核对](docs/SOURCES.md) · [报道覆盖](docs/REPORTING.md) · [验收说明](docs/QA.md) |

### 本地刷新（可选，使用 Python 3.12）

以下命令用于在 Windows x64 或 Ubuntu x64 使用 Python 3.12 复现自动任务。首次使用会下载约 1.1 GB 的模型。Windows 上如 `python` 不可用可用 `py -3.12`。

```sh
python -m unittest discover -s tests -v
python scripts/neural.py
python scripts/update.py --days 4 --skip-translation
python scripts/translate_archive.py
python scripts/check.py
python scripts/build.py --single
```

`--skip-translation` 可只更新元数据。**本版未投放任何精选样本，不要在正式索引上运行 `--seed`**。要安全演练，可把项目解压到独立工作目录，再使用 `python scripts/update.py --days 1 --limit 12 --output verify.js`，不要覆盖自己的正式索引。如需恢复，使用 Git 中上一个有效版本的 `data/feed.js` 后重新执行校验。

### 归属与许可

此项目为独立编写的静态实现，参考 [AIHOT](https://github.com/KKKKhazix/AIHOT) 的聚合与回看思路，不是其官方分支。第三方论文、新闻、译文及模型权属各异，见 [来源核对](docs/SOURCES.md) 与 [第三方说明](NOTICE.md)。

## 阅读与更新

- 顶部可切换双语、中文和原文。译题按论文标识和原题匹配。展开论文可查原题。普通机译经过术语、数字、剂量单位和缩写等规则检查。这些规则不能确保语义准确。检查未通过时保留原题，后台下次更新时重试。译题不作为引用标题。
- 周、月、年回顾根据当前筛选结果重新计算。单篇论文可命中多个主题，只有核心刊来源、未命中专题词的记录单列。词组按包含该词组的题名数统计，可点击筛选。联网检索时只统计已加载并合并的记录。
- 站内键入不发送检索词。回车或点击联网搜索后查询 PubMed 和 Crossref，按发表时间排列。手动查新和按天补查保留在本机。点击更新时间可查看该批次的检索范围与翻译结果。在线版打开收录面板时检查发布版本，页面前台开启时每五分钟检查一次。发现新版本后可选择载入。
- 每次全站检索按多个查询窗口分页抓取，在时间与数量预算内轮转。默认 PubMed 最多处理 9,600 个去重编号，Crossref 每组每个日期窗口最多 2,400 条。遇到上限、超时或缺少记录时报告部分完成，保留已获取记录。
- 每次全站检索同时读取 MIT News、Michigan News、The Harvard Gazette 和 EMBL News 的公开订阅。仅保留与论文 DOI 或 PMID 精确对应的新闻标题、日期、链接等元数据。自动关联不计作独立采写或人工核实。来源失败时保留历史有效链接。单次运行 `python scripts/enrich.py --news` 可单独更新报道，`python scripts/translate_archive.py` 会重试翻译，不会刷新论文检索时间。
