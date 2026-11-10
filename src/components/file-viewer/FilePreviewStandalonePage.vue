<script setup lang="ts">
/**
 * 20261106-chenweihua：全站文件预览的独立窗口页（路由 /file-preview）。
 *
 * <p>20261110-chenweihua：业务侧点文件已统一改为站内弹层，openFilePreview 不再往这里开窗。
 * 本页只作「直链落地」保留 —— 外链、历史书签、手动拼的 /file-preview?fileHref=... 仍能打开。</p>
 *
 * <p><b>为什么单独做一页</b>：整页只有预览本身，
 * 没文件名/通道标签那条标题栏。这里复用 CascadeFilePreviewModal 的引擎级联
 * （图片 → 浏览器自带 PDF → open-file-viewer → Flyfish → OnlyOffice/mini-office →
 * kk → 下载），只是把外壳切成 standalone：没标题块、没关闭按钮，整屏就是预览本身，
 * 关窗口交给用户关浏览器标签页。</p>
 *
 * <p><b>为什么参数全走 query</b>：新窗口是独立页面，拿不到原页面的内存态，
 * 文件 ID / 文件名 / 地址 / 大小只能由打开方拼进 URL 带过来。</p>
 */
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { CascadeFilePreviewModal, fileNameFromPath, resolvePreviewFileUrl } from '@/components/file-viewer';
import { isFileTooLargeForOnlinePreview, tooLargePreviewMessage } from './preview-limits';

const route = useRoute();

/** query 值可能是 string | string[]，统一取第一个非空字符串 */
function queryText(key: string): string {
  const raw = route.query[key];
  const value = Array.isArray(raw) ? raw[0] : raw;
  return String(value ?? '');
}

const fileHref = computed(() => queryText('fileHref'));
// 显式文件名优先；没带扩展名时退回从存储路径推断，否则各引擎判不出类型
const fileName = computed(() => queryText('fileName').trim() || fileNameFromPath(fileHref.value) || '文件');
// 打开方已算好的鉴权地址（如 IM 的静态签名地址）优先使用，否则按存储路径重新归一
const viewerUrl = computed(() => queryText('viewerUrl') || resolvePreviewFileUrl(fileHref.value));
const fileId = computed(() => queryText('fileId') || null);
// 打开模式由调用方指定：右键「编辑」进来是 edit（引擎可写），默认只读
const mode = computed<'view' | 'edit'>(() => (queryText('mode') === 'edit' ? 'edit' : 'view'));
const fileSize = computed(() => {
  const n = Number(queryText('fileSize'));
  return Number.isFinite(n) && n > 0 ? n : null;
});
// 与弹窗模式同一套大小限制：超限时只提示下载，不挂载在线引擎
const skipOnline = computed(() => isFileTooLargeForOnlinePreview(fileSize.value));
const skipReason = computed(() => (skipOnline.value ? tooLargePreviewMessage(fileSize.value) : ''));

/**
 * 20261106-chenweihua：兜底下载。
 *
 * <p>标题栏已去掉，通道全不可用时那个「下载文件」按钮是唯一的下载入口，
 * 所以这里必须自己实现下载，不能依赖弹窗里的 download 事件消费方。</p>
 */
function handleDownload() {
  const url = viewerUrl.value || resolvePreviewFileUrl(fileHref.value);
  if (!url) {
    window.$message?.warning('文件地址不存在');
    return;
  }
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.value || 'file';
  link.target = '_blank';
  link.rel = 'noopener';
  // 避免下载动作被全站自动预览再次拦截（同 open-file-preview.ts 的处理）
  link.setAttribute('data-no-file-preview', '');
  link.setAttribute('data-download-only', '');
  link.click();
}
</script>

<template>
  <CascadeFilePreviewModal
    :show="true"
    standalone
    :file-name="fileName"
    :file-href="fileHref"
    :viewer-url="viewerUrl"
    :file-id="fileId"
    :mode="mode"
    :skip-online="skipOnline"
    :skip-reason="skipReason"
    @download="handleDownload"
  />
</template>
