# 验收与复查

本版从空索引真实联网运行，未用之前精选示例充数。日期、源覆盖、重复、影响因子、摘要许可和译文失败数量见 [本次运行验收](RUN.md)。该结果不是查全率，也不是已经在你的 GitHub Actions 上运行成功。

- 实际 ZIP 解包后检查索引、构建静态文件和独立 HTML；核对两套页面、数据、关于页插画和分享入口。
- 独立 HTML、模拟站点根路径和 GitHub Pages 子路径各走一次，测试窄屏、系统减少动效、标题展开、按日周月、分享复制、About 返回和时间说明实际日期范围。
- 单测、授权边界、聚合冲突、离线时间线的人工受控用例属于测试脚本，**不是网站输入、论文样本或演示文献**。

在已解包目录可复查：

```sh
python -m unittest discover -s tests -v
python scripts/check.py
python scripts/build.py --single
python -m pip install playwright
python -m playwright install chromium
python tests/fresh_browser_smoke.py
python tests/reading_review_guards.py
python tests/month_review.py
python tests/manual_update.py
python tests/timeline_guards.py
python tests/about_smoke.py
python tests/time_note_smoke.py
python tests/share_guards.py
```

未实际操作 GitHub 仓库、Pages 或账户。定时触发、仓库保密、权限与持久归档只有你实际部署后才能确认。源出错或限量时点「信源与覆盖范围」查看详细情况；不能因为页面能打开，便判断两源都完整刷新。
