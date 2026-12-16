# 站点

PharmTrace 的站名、文案、品牌、页面和模块都在此目录。修改步骤见 [把它改成你的行业](../docs/customize.md)。

| 文件 | 内容 |
|---|---|
| `site.ts` | 站名、行业词、出刊时间、首页和关于页文案、分享图文字、条目与日报周报月报上的说法、公开接口的分类、备案号 |
| `models.ts` | 具名的模型和每一步默认用哪个（没写的步骤用 `.env` 里配的那一个） |
| `brand/` | 图标、Logo（`Logo.tsx`）、分享图和海报上的字标（`wordmark.svg`、`wordmark-dark.svg`，可选）、日报周报月报的报头字（`nameplates/`）、关于页的二维码（`contact/`，可选） |
| `pages/` | 使用规则、隐私说明（本机试用草案，公开上线前需由站主确认） |
| `public/` | 发布在网站根目录的固定文件（站名、地址等占位符替换后发布）：`robots.txt`、`manifest.webmanifest`、`openapi-v1.json`，以及可选的 `.well-known/security.txt` |
| `changelog.json` | 更新日志 |
| `modules/` | 启用哪些模块：`index.ts`、`server.ts`、`web.ts` 三份清单，列出仓库根目录 `modules/<名字>/` 里要用的模块，见 [架构](../docs/architecture.md#模块) 的“模块” |

## 品牌资源

在仓库根目录安装依赖后，运行 `node site/brand/generate.mjs`。脚本读取 `site.ts` 中的站名、行业词、`brand/logo.svg` 的图标和仓库内置的 Noto Sans SC 字体，生成各尺寸 PNG、favicon、分享字标和报头。页面组件使用 `brand/Logo.tsx`，图标由 `/logo.svg` 提供。
