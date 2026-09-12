# 文件库预览页

本页工具栏（收藏 / 下载 / 日志）保留；**在线预览**走全站统一入口：

```ts
import { openFilePreview } from '@/components/file-viewer';
openFilePreview({ fileId, fileName, fileHref });
```

链路与下载按钮见 `src/components/file-viewer/README.md`。
