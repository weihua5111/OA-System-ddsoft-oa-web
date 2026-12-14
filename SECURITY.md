# 安全策略

## 漏洞报告

如果你发现了安全漏洞，请不要通过公开 Issue 提交。

请发送邮件至 [**czyweihua@vip.qq.com**](mailto:czyweihua@vip.qq.com)，描述：

- 漏洞类型与影响范围
- 复现步骤
- 建议的修复方案（如有）

我们将在收到报告后 72 小时内确认并跟进。

## 威胁模型（开源前必读）

本项目是**纯前端**应用，产物里的任何内容都可被访问者读取、修改和重放。因此：

- 前端的一切校验（路由守卫、按钮权限、隐藏菜单、字段只读）都只是**交互约束**，不是安全边界。
- 身份、租户、权限必须以**服务端验签后的 token** 为唯一依据；后端不得信任 `X-User-Id`、前端传入的 `tenantId`、`clientid` 等客户端可控值。
- 密钥、口令、AK/SK 一律**不得**进入前端：`VITE_` 前缀变量会被 Vite 内联进公开 JS，等同于公开发布。需要保密的能力（第三方 API 密钥、Webhook 校验）必须由后端代理。

## 安全注意事项

- **接口加密链路已退役**：`VITE_APP_ENCRYPT` / `VITE_APP_RSA_PRIVATE_KEY` 等已从代码与模板移除。历史方案把 RSA 私钥放进浏览器，属架构性缺陷，**不要重新启用**；传输安全由 TLS（HTTPS + HSTS）保障。
- **`.env` 中的示例密钥只用于本地演示**，生产必须整对轮换，且不得复用仓库中出现过的任何值。
- **CSP**：`index.html` 的 meta CSP 由 `build/plugins/html.ts` 在构建期收敛；生产建议改由网关下发响应头 CSP（支持 `frame-ancestors`），并用 `Content-Security-Policy-Report-Only` 先观察再收紧。
- **WebSocket**：`/ws-redis`（Redis Web CLI）等命令执行级通道必须由后端做独立高权限校验 + 命令白名单 + 审计日志；生产默认关闭，前端隐藏按钮不构成防护。
- **SQL 控制台**：同上，属命令执行级能力，后端必须强制高权限与 DDL 白名单，且默认关闭。
- **导出文件**：CSV 导出已对 `= + - @ \t \r` 开头的单元格加 `'` 前缀（防公式注入）；新增导出通道请复用 `src/utils/csv.ts`。

## 已登记的风险接受（Risk Register）

以下问题在开源前审计中被确认存在，但受**跨 major 升级成本**或**上游无修复版本**限制，暂以缓解措施 + 定期复核的方式接受：

| 项 | 影响 | 缓解措施 | 复核条件 |
|---|---|---|---|
| `fabric@6.x` SVG 序列化 XSS（GHSA 1113328 / 1123703） | 画布内容导出 SVG 时可能携带脚本 | 全部 SVG 出口（`useCanvasExport.getSVGData()`、两个 `ExportSVG.vue` 的 `v-html`）统一经 `sanitizeRichTextHtml`（DOMPurify）消毒 | 升级 `fabric@7.4+` 后移除；新增任何 `toSVG()` 出口必须先接入消毒 |
| `xlsx`（SheetJS）原型污染，官方停止 npm 发版 | 解析恶意表格 | 已改用 `exceljs`；残留副本经构建期 alias 剥离 + 扩展名/Content-Type 门禁三层隔离 | 上游恢复发版或彻底移除 `@open-file-viewer/*` 依赖 |
| `new Function` 表单代码编辑器（`FormCreate` 的 `FnEditor`） | 设计者写入的 JS 会被执行 | **2026-11-15 起生产 CSP 默认 `script-src 'self'`（无 `unsafe-eval`）**，该能力在未显式开启开关的部署中被浏览器直接禁用；仅设计态可见、需表单设计权限；渲染态由 `formCreateRuleSecurity` 剥离函数字符串；`Struct` 与 avue 配置器已走 `safeEvaluator` 受限求值 | 后续改为受限求值或后端沙箱；彻底移除后可删掉 `VITE_CSP_UNSAFE_EVAL` 开关 |
| `VITE_CSP_UNSAFE_EVAL=Y`（**默认关闭**） | 生产 CSP 放行 `'unsafe-eval'`，XSS 可用 `eval` 绕过 CSP 其它限制 | 仅当部署方确实需要「表单设计器自定义函数」时才允许开启；构建时打印告警；`FnEditor.vue` 在严格 CSP 下给出可操作提示而非白屏 | **开启即视为风险接受，必须在本表登记部署方、域名与原因**；建议把设计器部署在独立内网域名，主站保持严格 |

**CSP 现状（2026-11-15，审计 H1 收尾；2026-12-14 更新）**：`index.html` 的 `script-src` 改为构建期
占位符 `__CSP_SCRIPT_EXTRA__`（`build/plugins/html.ts`）。`--mode prod` 默认产物为 `script-src 'self'`；
dev/test 保留两个 unsafe-* 供 Vite HMR，但这些值不进发布产物。首帧内联脚本已外置为
`public/boot/first-paint.js` / `public/boot/loading-brand.js`。`style-src 'unsafe-inline'` 保留，
用于内联 loading 样式与 Flyfish shadow DOM 的 `data:` 样式表，不构成脚本注入面。
（2026-12-14：轻量预览入口 `preview.html` 已整体删除，外部访客与登录用户统一走主应用入口，
该开关不再有「访客入口永不读取」这一层隔离。）
网关强制 CSP 模板见 `deploy/nginx/security-headers.conf`（含 `Content-Security-Policy` 头与注释说明）。
灰度切换的分步流程原先记录在 `docs/20261017-安全部署指南.md` §11.6，该目录属本地工作文档、
未随仓库发布，因此公开版没有对应的分步文档——按上述模板逐网关启用即可。

## 依赖与供应链

- `pnpm-lock.yaml` 必须入库，CI 使用 `--frozen-lockfile`。
- CI 的 SCA 门禁为**硬卡点**（`node scripts/check-audit.mjs --strict`），生产链新增 high/critical 直接失败；例外必须在 `scripts/check-audit.mjs` 的 `EXCEPTIONS` 中登记原因与复核条件。
- 提交前密钥扫描：`pnpm check:secrets`（全量）/ `node scripts/check-secrets.mjs --staged`（暂存区，已接入 pre-commit）。
- 依赖清单（SBOM）：`pnpm sbom` 生成 CycloneDX 文件，随 Release 附出。生成器会从已安装包回填 `license` 字段，覆盖率记录在 SBOM 的 `oa-web:license-coverage` 属性中；**发布前请在实际构建平台上重跑**（平台相关二进制包在未安装的平台上读不到许可）。
- 第三方许可盘点与待办见 `THIRD_PARTY_LICENSES.md`，署名入口见 `NOTICE`。其中 `public/umoteam-editor-external/` 下的静态副本**尚未随附许可文本**，属开源前必须处理项（审计 B6）。
