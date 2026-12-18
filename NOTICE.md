# 第三方内容与归属

站点署名为 Coffee401；下列来源、论文、第三方代码和模型仍分别归各权利人。 关于页插画是为站点新生成的静态素材，不包含论文配图，也未引用或外链图片库。

- 独立前端和采集器参考了 [AIHOT](https://github.com/KKKKhazix/AIHOT) 的组织思路，未复制其代码、字体、Logo 或新闻数据。其 [MIT 许可](https://github.com/KKKKhazix/AIHOT/blob/main/LICENSE) 与 [项目标识说明](https://github.com/KKKKhazix/AIHOT/blob/main/NOTICE) 归原作者。
- 文献元数据来自 [PubMed / NCBI](https://www.ncbi.nlm.nih.gov/home/about/policies/) 与 [Crossref](https://www.crossref.org/documentation/retrieve-metadata/rest-api/)。请遵守来源的使用要求。论文标题、研究内容、原始摘要与中文报道各归其权利人。开放许可摘要的作者、原文和许可链接在每篇详情；[来源说明](docs/SOURCES.md) 和 [本次运行验收](docs/RUN.md) 区分元数据、授权摘要与机器译文。未打包出版方图片、付费 PDF、受限摘要全文或账户信息。
- JIF 是期刊层面的 Journal Impact Factor，源自 Clarivate 的 Journal Citation Reports。网站仅列已核对的公开期刊页面数据及年份，不分发 JCR 数据库、不代表 Clarivate 或期刊认可本产品。
- 离线翻译用 [Argos Packages 索引](https://github.com/argosopentech/argospm-index) 发布的 [English → Chinese 1.9](https://argos-net.com/v1/translate-en_zh-1_9.argosmodel)。模型包 README 标记原 OPUS 模型采用 [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)，归属 Jörg Tiedemann 与 Santhosh Thottingal，*OPUS-MT — Building open translation services for the World*，EAMT 2020。运行时下载并进行完整性核对，不将模型或权重放在 ZIP、前端与 Git 历史中。本站使用了专用术语词表和简化的句段处理，并非原作者官方译文。
- 本地运行依赖 [CTranslate2](https://github.com/OpenNMT/CTranslate2)、[SentencePiece](https://github.com/google/sentencepiece)、[NumPy](https://numpy.org/) 和 [PyYAML](https://pyyaml.org/)；浏览器测试使用 [Playwright](https://playwright.dev/python/)。这些依赖均单独安装，没有捆绑浏览器或第三方二进制程序。
- 本站仅为文献查阅工具，不作医疗建议、系统综述完整性证明或个别论文质量评价。


## v2.1.0 新增的数据来源与本机翻译

- 标注「参考」的年度数值取自 [ShowJCR](https://github.com/hitfyd/ShowJCR) 的 JCR 年度表（项目采用 GPL-3.0）。数值为期刊层面的事实，指标归相关权利方所有。汇编可能与后续修订有差异。本站未接入 Clarivate 官方在线接口。
- 备用英译简中语言包使用 [Mozilla Translations](https://github.com/mozilla/translations) 的 en → zh-Hans 2.2 模型和 [Bergamot Translator](https://github.com/browsermt/bergamot-translator) 0.4.9，依照 [MPL 2.0](https://www.mozilla.org/MPL/2.0/) 分发。可在上述项目取得源代码，模型及构建包的原始下载路径和哈希见 [构建脚本](scripts/build_reader.py)。引擎和模型在浏览器本机运行。
