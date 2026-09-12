# 部门统一文件预览

## 默认

`FilePreviewHost`：点文件预览，浮层可下载。

## 过大文件（可配置）

超过上限 **不在线预览**，只提示下载：

| 配置 | 位置 | 默认 |
|------|------|------|
| `kkfileview.preview.max-file-size` | 后端 `application.yml`（字节） | `52428800`（50MB） |
| `VITE_FILE_PREVIEW_MAX_MB` | 前端 `.env` | `50` |

登录后以后台 `/file/preview/status/kk` 的 `maxFileSize` 为准覆盖前端 env。

业务调用可传 `fileSize`：`openFilePreview({ ..., fileSize })`；DOM 可用 `data-file-size`。

## kk 未启动

以后台 `status/kk` 为准，跳过 kk，直走 Flyfish（未超大小时）。

## 链路

图片 → kk → Flyfish → 下载；过大则直接下载提示。
