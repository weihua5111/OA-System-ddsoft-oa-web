# 部门统一文件预览

## 默认

`FilePreviewHost`：点文件预览，浮层可下载。

## 预览链路

图片（原生 NImage） → open-file-viewer(@open-file-viewer/*) → Flyfish(@file-viewer/vue3) → kkFileView → 下载；过大则直接下载提示。

- **open-file-viewer 最优先**：okeyba 新库，纯前端解析预览（office/pdf/文本/媒体/压缩包/邮件等宽泛类型），渲染前以 `isPreviewSupported` 精确判定；失败或类型不支持时逐级降级
- **Flyfish 作为第二通道**：open-file-viewer 失败/关闭时的纯前端解析预览（office preset 类型），无后端转换依赖
- **kk 作为最后降级**：open-file-viewer、Flyfish 均失败或类型不在支持范围内时，若后台 kk 可用则降级 kkFileView
- **kk 状态**：以后台 `/file/preview/status/kk` 为准，未启动则跳过 kk 直落下载提示
- **前端开关**：`VITE_OPEN_FILE_VIEWER_ENABLED=N` 跳过 open-file-viewer 直走 Flyfish/kk/下载；`VITE_FILE_VIEWER_ENABLED=N` 跳过 open-file-viewer 与 Flyfish 直走 kk/下载

## 过大文件（可配置）

超过上限 **不在线预览**，只提示下载：

| 配置                               | 位置                           | 默认               |
| ---------------------------------- | ------------------------------ | ------------------ |
| `kkfileview.preview.max-file-size` | 后端 `application.yml`（字节） | `52428800`（50MB） |
| `VITE_FILE_PREVIEW_MAX_MB`         | 前端 `.env`                    | `50`               |

登录后以后台 `/file/preview/status/kk` 的 `maxFileSize` 为准覆盖前端 env。

业务调用可传 `fileSize`：`openFilePreview({ ..., fileSize })`；DOM 可用 `data-file-size`。

## kk 未启动

以前台 `VITE_OPEN_FILE_VIEWER_ENABLED`/`VITE_FILE_VIEWER_ENABLED` 与后台 `status/kk` 为准：open-file-viewer/Flyfish 始终可走；kk 不可用则
前两档失败后直接落下载提示。
