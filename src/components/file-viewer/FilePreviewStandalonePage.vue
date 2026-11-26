<script setup lang="ts">
/**
 * 20261106-chenweihua：全站文件预览的独立窗口页（路由 /file-preview）。
 *
 * <p>20261126-chenweihua：业务侧点文件重新统一为「新浏览器标签页打开」（用户要求：
 * 预览/编辑不要盖住当前页面），openFilePreview 优先 window.open 到这里；
 * 站内弹层只作 blob:/data: 地址与弹窗被拦截时的兜底。外链、历史书签直链也仍可用。</p>
 *
 * <p><b>为什么单独做一页</b>：整页只有预览本身，
 * 没文件名/通道标签那条标题栏。这里复用 CascadeFilePreviewModal 的引擎级联
 * （图片 → 浏览器自带 PDF → open-file-viewer → Flyfish → OnlyOffice/mini-office →
 * kk → 下载），只是把外壳切成 standalone：没标题块，整屏就是预览本身；
 * 右上角悬浮一个「关闭」按钮，点了直接关掉本浏览器标签页（20261126-chenweihua）。</p>
 *
 * <p><b>为什么参数全走 query</b>：新窗口是独立页面，拿不到原页面的内存态，
 * 文件 ID / 文件名 / 地址 / 大小只能由打开方拼进 URL 带过来。</p>
 */
import { computed, onUnmounted, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { NButton, NSpin } from 'naive-ui';
import { fileContentBlob } from '@/service/api/filemanager';
import { fetchMiniSaveDocument } from '@/service/api/office/mini';
import { CascadeFilePreviewModal, fileNameFromPath, resolvePreviewFileUrl } from '@/components/file-viewer';
import { isFileTooLargeForOnlinePreview, tooLargePreviewMessage } from './preview-limits';

const route = useRoute();
const router = useRouter();

/**
 * 20261126-chenweihua：「关闭」= 关掉本浏览器标签页（用户要求：新窗口打开的，
 * 关闭就是把标签页关了）。本页由 window.open 开出，脚本开出的窗口允许 close；
 * 地址栏直链等场景 close 会被浏览器拒绝，稍后检测窗口仍在就退回系统首页，
 * 保证「关闭」永远有反应，而不是点了没动静。
 */
function closeWindow() {
  window.close();
  window.setTimeout(() => {
    if (!window.closed) router.push({ name: 'root' });
  }, 120);
}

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
// 20261126-chenweihua：新建场景由后端 /mini/create 带回的引擎意图，透传给级联做兜底判定
const engineHint = computed(() => queryText('engineHint') || null);
const fileSize = computed(() => {
  const n = Number(queryText('fileSize'));
  return Number.isFinite(n) && n > 0 ? n : null;
});
// 与弹窗模式同一套大小限制：超限时只提示下载，不挂载在线引擎
const skipOnline = computed(() => isFileTooLargeForOnlinePreview(fileSize.value));
const skipReason = computed(() => (skipOnline.value ? tooLargePreviewMessage(fileSize.value) : ''));

/**
 * 20261126-chenweihua：byId=1 时在本窗口按 fileId 取真实字节。
 *
 * <p>文件管理器的 fileHref 历史数据口径不一（切片上传写的下载地址后端没有路由、
 * 拷贝/模板文件落在 /tmp），直拉必然 404 —— 原先这一步在打开方页面做（取 blob 喂弹层），
 * 但 blob: 地址跨标签页无效，所以改由本窗口自己取：带鉴权的下载接口拿 Blob →
 * 本窗口的 blob: 地址 → 交给预览引擎；取不到再退回 query 里的原地址。
 * 字节就绪前不挂引擎，避免引擎拿着空地址先跑一遍失败级联。</p>
 */
const blobUrl = ref('');
const bytesReady = ref(false);
// 连续换文件（同页改 query）时，先发出的慢请求可能后返回，只认最后一次
let bytesSeq = 0;

watch(
  () => [fileId.value, queryText('byId')] as const,
  async ([id, byId]) => {
    bytesSeq += 1;
    const seq = bytesSeq;
    if (blobUrl.value) {
      URL.revokeObjectURL(blobUrl.value);
      blobUrl.value = '';
    }
    if (byId !== '1' || !id) {
      bytesReady.value = true;
      return;
    }
    bytesReady.value = false;
    try {
      const res = await fileContentBlob(id);
      if (seq !== bytesSeq) return;
      const blob = res?.data;
      if (blob instanceof Blob && blob.size > 0) blobUrl.value = URL.createObjectURL(blob);
    } catch {
      // 取不到字节不报错：退回原地址，由级联继续兜底（kk / 下载）
    }
    bytesReady.value = true;
  },
  { immediate: true }
);

onUnmounted(() => {
  // 离开本页释放 blob 地址，避免整份文件字节常驻内存
  if (blobUrl.value) URL.revokeObjectURL(blobUrl.value);
});

// 本窗口取到的字节优先；没有再退回打开方带来的地址
const effectiveHref = computed(() => blobUrl.value || fileHref.value);
const effectiveViewerUrl = computed(() => blobUrl.value || viewerUrl.value);

/**
 * 20261126-chenweihua：脑图「保存」—— 按 fileId 覆盖写回原文件。
 *
 * <p>打开方注入的保存回调（onSaveMindMap）是函数，跨标签页传不过来；
 * 而落盘通道 PUT /fe/file/office/mini/document/{fileId} 本身与页面无关，
 * 本窗口拿着 fileId 就能走同一条接口，语义与文件管理器里完全一致
 * （编辑权限校验、版本号+1、旧内容归档）。没有 fileId 时明确告知，不静默。</p>
 */
async function handleSaveMindMap(blob: Blob) {
  if (!fileId.value) {
    window.$message?.warning('当前场景未配置保存目标，可用「导出 SVG」保存到本地');
    return;
  }
  const { data } = await fetchMiniSaveDocument(fileId.value, blob, '在线编辑脑图');
  // 接口封装在失败时返回 data=null（skipGlobalError），这里必须显式提示，否则用户以为已保存
  if (!data) {
    window.$message?.error('脑图保存失败');
    return;
  }
  window.$message?.success(`已保存到原文件${data.versionNum ? `（版本 ${data.versionNum}）` : ''}`);
}

/**
 * 20261126-chenweihua：脑图「另存为」在新标签页里不落盘。
 *
 * <p>另存为要把副本上传回「打开方当前所在目录」，依赖文件管理器页内的分片上传队列
 * 与目录上下文，独立窗口没有这些；明确告知并指引导出下载，而不是静默什么都不做。
 * 弹窗被拦截回退站内弹层时，打开方注入的另存为回调仍完整可用。</p>
 */
function handleSaveMindMapAs() {
  window.$message?.warning('新标签页暂不支持另存为副本，可用工具栏「导出」下载到本地');
}

/**
 * 20261106-chenweihua：兜底下载。
 *
 * <p>标题栏已去掉，通道全不可用时那个「下载文件」按钮是唯一的下载入口，
 * 所以这里必须自己实现下载，不能依赖弹窗里的 download 事件消费方。</p>
 */
function handleDownload() {
  const url = effectiveViewerUrl.value || resolvePreviewFileUrl(effectiveHref.value);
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
    v-if="bytesReady"
    :show="true"
    standalone
    :file-name="fileName"
    :file-href="effectiveHref"
    :viewer-url="effectiveViewerUrl"
    :file-id="fileId"
    :mode="mode"
    :engine-hint="engineHint"
    :skip-online="skipOnline"
    :skip-reason="skipReason"
    @download="handleDownload"
    @save-mindmap="handleSaveMindMap"
    @save-mindmap-as="handleSaveMindMapAs"
  />
  <div v-else class="bytes-loading">
    <NSpin size="large" />
  </div>
  <!--
 20261126-chenweihua：悬浮「关闭」按钮。预览引擎铺满整屏，按钮固定在右上角、
       层级压过 NModal（naive-ui 弹层 z-index 约 2000+），不占内容区布局 
-->
  <NButton class="standalone-close" size="small" data-no-file-preview @click="closeWindow">关闭</NButton>
</template>

<style scoped>
.bytes-loading {
  display: flex;
  align-items: center;
  justify-content: center;
  height: 100vh;
}

.standalone-close {
  position: fixed;
  top: 8px;
  right: 12px;
  z-index: 10000;
  opacity: 0.85;
}
</style>
