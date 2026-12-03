# 第三方组件与许可清单

> 盘点日期：2026-11-15 ｜ 依据：`pnpm-lock.yaml`、已安装依赖的 `package.json`、仓库内随附的许可文本
> **本文件是事实盘点与待办清单，不是法律意见。** 开源发布前必须由法务逐项确认；
> 本轮只补齐文档与工具，**没有改动任何 `LICENSE` / `EULA.md` 条款或著作权主体**。

---

## 1. 总览与数据来源

| 项 | 数值 | 来源 |
|---|---|---|
| SBOM 组件总数 | 1990 | `pnpm sbom` → `sbom/oa-web-sbom.cdx.json`（CycloneDX 1.5） |
| 带许可声明 | 1895（95.2%） | 从 `node_modules/.pnpm/<pkg>/node_modules/<pkg>/package.json` 回填 |
| 无许可声明 | 95 | 多为平台二进制包，见 §5 |
| 高频许可 | MIT 1541 / ISC 128 / Apache-2.0 89 / BSD-2-Clause 50 / BSD-3-Clause 33 | 同上 |
| `public/umoteam-editor-external/` 跟踪文件 | 0（166 个已于 2026-11-24 移出仓库，见 §3.2） | `git ls-files` |
| `public/vendor/` 跟踪文件 | 0（406 个在本机，被 `.gitignore` 忽略，见 §3.1） | `git ls-files` / `find` |

`scripts/gen-sbom.mjs` 原先把 `pnpm-lock.yaml` 解析成 SBOM，但 lockfile **不含 license 字段**，
导致 1990 个组件全部没有许可信息、下游无法做合规检查。2026-11-15 已补上从已安装依赖
回填 `license` / `licenses` 的能力；未安装依赖时静默跳过，离线解析 lockfile 仍可用。

复现：

```bash
pnpm install --frozen-lockfile
pnpm sbom                       # 输出 sbom/oa-web-sbom.cdx.json
git ls-files public/umoteam-editor-external | wc -l
```

---

## 2. 主许可与许可主体（历史记录：2026-11-15 确认主体，协议已于 2026-11-30 更换）

> **注（2026-11-30）**：本节记录的是 2.x 时期的历史变更，其中的 `LicenseRef-DDSoft-2.1` 已被《思软开放许可协议 1.0》（`LicenseRef-SiRuan-Open-1.0`）取代。当前条款以仓库根目录 [`LICENSE`](./LICENSE) 为准，本节保留仅为留痕。

所有者于 2026-11-15 确认：**本软件著作权主体为广东思软信息科技有限公司**。据此已统一：

| 文件 | 当时变更后的状态（2.x 时期） |
|---|---|
| `LICENSE` | 甲方（许可方 / 著作权人）改为广东思软信息科技有限公司；加 `SPDX-License-Identifier: LicenseRef-DDSoft-2.1`；原始作者保留署名权 |
| `EULA.md` | 甲方同时为著作权人（原「经原始著作权人授权」表述已更正）；全文「甲方及作者所有 / 甲方依授权」统一；衍生作品提交对象为甲方 |
| `package.json` | `"author"` → 广东思软信息科技有限公司；`"license"` → `LicenseRef-DDSoft-2.1`，SBOM / 合规扫描可识别 |
| `NOTICE` / `README.md` | 署名、著作权归属与衍生作品提交对象同步指向甲方 |

**许可方案说明（以下为 2.x 时期的历史描述，已失效）**：当时项目使用自定义「DDSoft 开源使用许可协议 v2.1」，非 OSI 标准许可，SPDX 为 `LicenseRef-DDSoft-2.1`。
**自 2026-11-30 起，主许可已改为《思软开放许可协议 1.0》（`LicenseRef-SiRuan-Open-1.0`）**：授权范围以 MIT 许可证为蓝本，附加界面标识保留条件。上表的 `license` 字段取值与协议名称均为历史值，现以仓库根目录 [`LICENSE`](./LICENSE) 与 `package.json` 为准。

**当时遗留待议事项（已随 2.x 一并废止，此处仅留痕）**：自定义协议中的赔偿 / 违约金、衍生作品回交与备案条款是否适用于开源版用户；EULA 第十九条「与 LICENSE 冲突时以 EULA 为准」的冲突处理。

---

## 3. 随仓库分发的静态资源

### 3.1 已随附许可文本的静态资源（仅在**内部发布包**中分发）

> **核验口径（2026-12-03 更正）**：下表这些 `public/vendor/` 路径整体被 `.gitignore:130` 忽略，
> **公开仓库里一个文件都没有**：`git ls-files public/vendor | wc -l` = 0、
> `find public/vendor -type f | wc -l` = 406（本机存在）、`git log --all --oneline -- public/vendor` 无记录。
> 因此这些许可文本是随**发布包 / 内部制品库**分发的，与 §3.2 的编辑器资源同属仓外交付物；
> 若后续把 `public/vendor/` 纳入公开仓库或 Release 附件，必须按本表把许可文本一并带出并在 `NOTICE` 列明。

| 目录 | 随附文本 |
|---|---|
| `public/vendor/pdf/cmaps/` | `LICENSE` |
| `public/vendor/pdf/standard_fonts/` | `LICENSE_FOXIT`、`LICENSE_LIBERATION` |
| `public/vendor/pdf/wasm/` | `LICENSE_JBIG2`、`LICENSE_OPENJPEG`、`LICENSE_PDFJS_JBIG2`、`LICENSE_PDFJS_OPENJPEG`、`LICENSE_PDFJS_QCMS`、`LICENSE_QCMS` |
| `public/vendor/ppt/` | `LICENSE`、`NOTICE`、`NOTICE.md` |

### 3.2 **授权不明 / 需重点处理**（审计 B6）—— 2026-11-24 已随仓库解耦，公开版不再分发

原记录：`public/umoteam-editor-external/` 曾有 166 个被 git 跟踪的文件，其中 `libs/` 下 126 个是第三方库的静态副本，
**整个目录内没有任何 `LICENSE` / `NOTICE` / `COPYING` 文本**：

| 子目录 | 文件数 | 原说明 |
|---|---|---|
| `libs/katex/` | 81 | 含 `fonts/`、`contrib/`；20261126 已从上游 `katex` 包补入 `LICENSE`（MIT，Khan Academy 及贡献者），KaTeX 字体同属 MIT 覆盖 |
| `libs/imgly/background-removal-data/` | 26 | 无扩展名的模型 / 权重分片，来源与再分发授权完全不明 |
| `libs/echarts/` | 15 | 含 `extension/`，需补 Apache-2.0 许可文本 |
| `libs/flowchart/` | 2 | 来源未标注 |
| `libs/mammoth/` | 1 | 来源未标注 |
| `libs/plantuml/` | 1 | 来源未标注 |
| `icons/file/` | 若干 | 文件类型图标，来源与设计授权未标注 |

**处置结果（已落地，非建议）**：提交 `38d5ef06f`（2026-11-24 `chore(repo): 移出 .work/.qoder-cn 与第三方编辑器资源`）
一次性移除了这 166 个文件，并把 `/public/umoteam-editor-external/` 写进 `.gitignore`。
该目录约 115MB，改由发布包 / 内部制品库单独提供，因此**公开仓库不再构成对这些第三方资源的再分发**，
上述许可缺口随之下架——`imgly/background-removal-data` 的最高风险项同时消解。

核验：

```bash
git ls-files public/umoteam-editor-external | wc -l        # 期望 0
git show --stat --format="" 38d5ef06f -- public/umoteam-editor-external | tail -1
```

遗留影响（属于可用性而非许可问题，见 `.gitignore` 中该目录条目上方的注释）：clone 后若未补上该目录，
`src/components/custom/umo-doc-editor.vue` 与 `FcUmoEditor.vue` 的编辑器静态资源会 404。
如后续选择「构建期从 npm 包拷贝」重新引入，需按 §3.1 的口径随副本一并落 LICENSE 文本。

---

## 4. npm 依赖中需法务核对的许可声明

以下来自 SBOM 实际数据（包内 `license` 字段原文），**不是结论**：

| 组件 | 版本 | 包内声明 | 待办 |
|---|---|---|---|
| `@iconify-json/gridicons` | 1.2.5 | `GPL-2.0-only` | 图标数据集；确认是否被打进公开产物，若是需评估 copyleft 义务 |
| `bpmn-js` | 18.31.1 | `SEE LICENSE IN LICENSE` | 读取随包 LICENSE（bpmn.io 自有许可），确认再分发条件 |
| `@tiptap/extension-table-of-contents` | 3.20.0 | `SEE LICENSE IN LICENSE.md` | 同上 |
| `jszip` | 3.10.2 | `(MIT OR GPL-3.0-or-later)` | 双许可，明确选用 MIT 并在文档中记录 |
| `rgbcolor` | 1.0.1 | `MIT OR SEE LICENSE IN FEEL-FREE.md` | 双许可，同上 |
| `@umoteam/*`、`@file-viewer/*`、`@open-file-viewer/*` | 见 SBOM | MIT / Apache-2.0 | 非官方 scope、来源较冷门；确认包来源可信、版本固定、允许再分发 |

`@file-viewer/*` 系列多为 Apache-2.0，其 NOTICE 义务需在发布时逐项核对（见根目录 `NOTICE`）。

---

## 5. 无许可声明的 95 个组件

主要是 `@esbuild/*@0.28.2`、`@napi-rs/canvas-*@1.1.1` 等**平台相关二进制包**：
当前开发机是 Windows，其它平台的包并未安装，因此读不到它们的 `package.json`。

处理建议：在**实际发布构建平台**上执行 `pnpm install --frozen-lockfile && pnpm sbom`
重新生成 SBOM，覆盖率会进一步提升；仍缺失的再逐一确认上游许可。
这 95 个包多数是构建期工具链依赖，不会进入浏览器产物，但仍应在 SBOM 中留痕。

---

## 6. 开源前 Checklist

- [x] 主体与 SPDX id 已统一（2026-11-15，见 §2）；许可方案与 EULA 适用范围仍建议律师复核
- [x] 逐项核对 §3.2 的静态资源：已随 2026-11-24 `38d5ef06f` 整体移出仓库并 gitignore，公开版不再分发（含 `imgly/background-removal-data`）
- [ ] 核对 §4 的 copyleft / 自定义许可组件是否随产物分发，并明确双许可的选用
- [ ] 在发布构建平台重新 `pnpm sbom`，把生成的 CycloneDX 文件随 Release 附出
- [ ] 补 `NOTICE` 署名清单（Apache-2.0 组件 + `public/vendor/ppt/NOTICE`；后者属内部发布包，见 §3.1）
- [ ] 确认没有商业授权模板（如 `TEM013*` 目录）、付费 SDK 或未授权素材被打进 `public/`
- [ ] 确认根目录截图 / 预览图（`_pv_*.png`）与 `dist/` 均未进入公开仓库（`.gitignore` 已覆盖）

---

## 7. 相关文件

- `NOTICE`：第三方署名入口
- `THIRD_PARTY_LICENSES.md`：本文件
- `LICENSE` / `EULA.md`：项目主许可（**待法务确认**）
- `scripts/gen-sbom.mjs`：SBOM 生成器（含许可回填）
- `SECURITY.md`：威胁模型、风险接受登记表与依赖门禁说明
- `docs/20261113-开源前独立安全审计报告-第二轮.md`：B6 的原始证据
