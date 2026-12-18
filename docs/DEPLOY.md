# 安布雷拉｜GitHub Pages 部署

这是一份给您自己部署用的说明。**目前没有替您上传、建仓或公开站点。**

- **离线预览**：解压后打开单文件 HTML，就能浏览随包的真实采集索引。不需要 GitHub，不自动更新。
- **临时私密预览**：用于验收界面，不等于已部署或定时运行。
- **GitHub Pages**：只有配置 Actions 后才会定时刷新。**私有仓库不等于私有网站**。如果不接受公开，先确认账户计划、组织政策及 Pages 访问控制；不能核实就继续用离线版。[Pages 的可用范围](https://docs.github.com/en/pages/getting-started-with-github-pages/about-github-pages) · [网站可见性](https://docs.github.com/en/pages/getting-started-with-github-pages/changing-the-visibility-of-your-github-pages-site)

## 1. 上传源文件

选一个您有权限的空仓库，例如 `umbrella`，默认分支用 `main`。**不要上传 ZIP 本身**。解压后，把项目内部文件和文件夹放入仓库**根目录**，不要多套一层「安布雷拉」目录。

必须确认这些路径能在 GitHub 仓库页面点开：

```
index.html
refresh.js
app.js
styles.css
assets/about-timeline.webp
requirements-translate.txt
.github/workflows/umbrella.yml
config/
data/feed.js
scripts/
tests/
docs/
```

- **推荐：GitHub Desktop（Windows / Mac）。** 登录后克隆指定仓库，将解压后的源文件复制进克隆目录，别覆盖 `.git`。在 Changes 中确认工作流和索引文件，提交到 `main`，再 Push origin。
- **只用浏览器。** 仓库 **Add file → Upload files** 上传普通文件和目录。Windows 拖拽若漏了 `.github`，用 **Add file → Create new file**，名称填完整的 `.github/workflows/umbrella.yml`，将包内同名文件全文粘贴进去，再提交到 `main`。确认没有变成 `umbrella.yml.txt`。 [GitHub 上传文件说明](https://docs.github.com/en/repositories/working-with-files/managing-files/adding-a-file-to-a-repository)
- 不必提交生成的 `site/` 和离线 HTML。保留随包的 `data/feed.js` 作为第一份真实索引。它由空库查询公开来源生成，未放手工示例；初始出处与限量见项目内 docs/RUN.md。以后升级时不要用旧包快照覆盖服务器上的新索引。

## 2. 启用 Pages 并手动首跑

1. 仓库 **Settings → Pages → Build and deployment → Source** 选择 **GitHub Actions**。不要选 **Deploy from a branch**，也不要另建一个模板工作流。[官方说明](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)
2. 确认 **Actions** 已启用。首次如遇 GitHub 授权或环境审批，先核实发布范围、仓库和请求权限。找不到工作流时，检查 `main` 默认分支和 `.github/workflows/umbrella.yml`。
3. 在 **Actions → Umbrella · 文献更新与发布 → Run workflow** 选择 `main`，`days` 用默认 **4**，不勾选「只核查期刊 JIF」。代码推送会发布随包索引，但**不会联网刷新**；手动或定时运行才刷新。[手动运行说明](https://docs.github.com/en/actions/how-tos/manage-workflow-runs/manually-run-a-workflow)
4. 当次运行应依次完成 **build → archive → deploy**。点 deploy 的环境链接，或到 **Settings → Pages → Visit site**。在网站「信源与覆盖范围」核对时间、来源成功状态与上次成功时间。页面能开并不表示所有来源都更新成功。

## 3. 日常运行与故障排查

- 每天 **北京时间 05:17、16:17 检索，00:37、11:37 补译** 触发，遇排队可能延迟，不保证准点。公开仓库 60 天无活动，定时工作流可能暂停；可重新启用并手动补跑。首跑用 4 天，临时扩大可选 1–31 天，仍受来源上限影响。这和另外的 09:00 论文推送无关。[GitHub 定时规则](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows#schedule)
- `build` 测试、更新和生成静态目录 `site/`；`archive` 仅把 `data/feed.js` 和 `config/metrics.json` 正常写回 `main`，不强推；`deploy` 发布静态产物。普通代码推送跳过刷新与归档。若来源失败，已有数据通常会保留，详见站内状态。不要在正式索引上用 `--seed` 重置。
- **影响因子**：北京时间每月 8 日 09:41 另跑 JIF 核查。要立即尝试，只勾选 Run workflow 的「只核查期刊 JIF」即可，不需重新抓论文或新增密钥。自动范围限于五本有条件的 MDPI 期刊，其余人工核验，见 [更新说明](JIF.md)。
- **看哪一段日志：** 先找 Actions 当次运行首个失败步骤。build 错误查测试、采集或构建；archive 的 403／分支保护错误，检查归档任务的 `contents: write` 是否被组织或分支规则禁止；deploy 错误，查 Pages Source、`github-pages` 环境审批及 `pages: write`、`id-token: write` 权限。不要为省事关闭保护或提交个人令牌；组织不允许则用已获准的专用仓库。[Pages 权限和产物](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages)
- **默认不需要密钥或收费 API。** 不提交私有文稿、付费 PDF、个人备份或密钥。`TRANSLATION_PROVIDER`、`DEEPL_AUTH_KEY` 和 `CONTACT_EMAIL` 都可留空；看懂 README 所述的数据去向与用途后，才设置可选项。公开部署不会自动采集所有微信和 X‑MOL 报道，也不同步各设备的收藏。

## 以后可以复制给 Codex 的提示

把 ZIP 和下面这段一起交给未来要用的 Codex，方括号换成您自己的选项。Windows／Mac 可以在已授权的环境中解压 ZIP；云端需要能读到附件且获准访问目标仓库。如果缺权限，让您确认后再继续。**现在不用执行。**

```text
请用我提供的「安布雷拉」源码 ZIP 帮我部署 GitHub Pages。目标仓库：[完整的 OWNER/REPO]；默认分支 main。仓库：[使用指定的空仓库／先确认是否新建]；仓库可见性：[Public / Private]；网站范围：[允许公开／必须私密]。

先解压检查 README、.github/workflows/umbrella.yml、data/feed.js、assets/about-timeline.webp，核对目标归属、网站实际可见性、分支保护与权限。先把拟执行的动作和发布范围报给我，未经确认不要新建、推送、发布、改可见性或放宽安全规则。若无法保证我要求的私密性，暂停。用我现有的 GitHub 授权，必要时让我亲自登录，不索要或保存明文密钥；不覆盖已有内容，不强推。

获得确认后，把源文件按原路径上传到 main（不传 ZIP），将 Settings → Pages 的 Source 设为 GitHub Actions；在 main 手动运行「Umbrella · 文献更新与发布」，days 用 4，不勾选「只核查期刊 JIF」。核对 build、archive、deploy 与站内信源状态。如果我批准验收 JIF，另手动运行并勾选该项；不因核查失败覆盖已知指标，也不用非官方镜像。最后给我 Pages URL、首次运行链接、实际发布范围和是否完成刷新；若只有部分来源成功，说清楚。

随包索引来自真实公开来源，不得补填演示论文、虚拟日期或未核实报道。页面与工作流即使可打开，也不要把部分成功表述为查全。
```
