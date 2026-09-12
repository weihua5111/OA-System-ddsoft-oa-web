# 部门统一文件预览（Flyfish File Viewer）

基于 [@file-viewer/vue3](https://doc.file-viewer.app/guide/quickstart-vue3) + `@file-viewer/preset-office`。

## 定位：降级容错，不是互斥开关

已接入：

- 文件库 `file-library/.../preview`
- 文件管理 `filemanager/filemanager`
- 文库 `filemanager/library`

推荐链路：

1. **优先 kkFileView**（`KkFileViewPreview`，含超时 / 同源错误页 / 软健康检查）
2. **kk 不通时**再降级 `DeptFileViewer`
3. 仍失败 → 业务页旧客户端预览或下载

```vue
<script setup>
import { DeptFileViewer, KkFileViewPreview } from '@/components/file-viewer';
</script>
```

## 开关含义

`VITE_FILE_VIEWER_ENABLED`：**是否允许降级到 file-viewer**（默认开启）。

## 构建

`vite` 已注册 `fileViewerRenderers({ copyAssets: true })`。
