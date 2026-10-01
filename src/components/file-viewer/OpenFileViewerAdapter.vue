<script setup lang="ts">
/**
 * 最优先预览通道：Open File Viewer（okeyba @open-file-viewer/*，npm 包，0.1.40）
 *
 * 链路定位：图片原生 → 【open-file-viewer】 → Flyfish(@file-viewer/vue3) → kkFileView → 下载
 *
 * - 带鉴权拉取文件 → 以 File 喂给 OpenFileViewer 渲染
 * - 打开时的预取池（flyfish-prefetch，URL→File 缓存）优先命中，避免重复下载
 * - 渲染前用 isPreviewSupported 预判插件是否有渲染路径，不受支持直接抛 unsupported
 * - 渲染期 @load/@error/@unsupported 逐一映射；失败只向上抛事件，由宿主沿降级链切换
 * - 组件不承载本地重试 UI（宿主会在失败瞬间切下一档，避免错误态闪屏）
 */
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue';
import { NSpin } from 'naive-ui';
import { OpenFileViewer } from '@open-file-viewer/vue';
import {
  archivePlugin,
  audioPlugin,
  drawingPlugin,
  emailPlugin,
  epubPlugin,
  imagePlugin,
  isPreviewSupported,
  ofdPlugin,
  officePlugin,
  pdfPlugin,
  textPlugin,
  videoPlugin,
  xmindPlugin,
  xpsPlugin
} from '@open-file-viewer/core';
import type { PreviewPlugin } from '@open-file-viewer/core';
import '@open-file-viewer/core/style.css';
import pdfWorkerSrc from 'pdfjs-dist/build/pdf.worker.mjs?url';
import { getToken } from '@/store/modules/auth/shared';
import { takeFlyfishPrefetch } from './flyfish-prefetch';
import { resolvePreviewFileUrl } from './resolve-file-url';

const props = withDefaults(
  defineProps<{
    /** 原始 fileHref 或完整 URL */
    url: string;
    /** 文件名（含扩展名，用于插件匹配与展示） */
    fileName: string;
    height?: number | string;
  }>(),
  {
    height: 600
  }
);

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
  (e: 'unsupported'): void;
}>();

defineOptions({ name: 'OpenFileViewerAdapter' });

const loading = ref(false);
const fileRef = shallowRef<File | null>(null);
const failedOut = ref(false);
let loadSeq = 0;
let abortCtrl: AbortController | null = null;
let loadTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * 最优先但非独占：下载/预判整体超时后主动抛降级（宿主切 Flyfish/kk），
 * 避免网络挂起时用户一直等 loading。参考 kk 通道 7000ms，给足 15s。
 */
const LOAD_TIMEOUT_MS = 15_000;

// 插件组合保持稳定引用，避免渲染重建触发 OpenFileViewer 内部重置；
// 不启用 cad/model3d/gis 等重型插件与 CAD 动态 peer，相关格式交给降级链
const plugins: PreviewPlugin[] = [
  imagePlugin(),
  textPlugin(),
  pdfPlugin({ workerSrc: pdfWorkerSrc }),
  officePlugin(),
  videoPlugin({ controlsList: 'nodownload' }),
  audioPlugin(),
  drawingPlugin(),
  archivePlugin(),
  emailPlugin(),
  epubPlugin(),
  xpsPlugin(),
  ofdPlugin(),
  xmindPlugin()
];

const heightStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height || '600px';
  return { height: h };
});

function buildAuthHeaders(): HeadersInit {
  const headers: Record<string, string> = {};
  const token = getToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  const clientId = import.meta.env.VITE_APP_CLIENT_ID;
  if (clientId) {
    headers.clientid = String(clientId);
  }
  return headers;
}

function emitFailure(kind: 'error' | 'unsupported', err: Error) {
  if (failedOut.value) return;
  failedOut.value = true;
  fileRef.value = null;
  if (kind === 'unsupported') {
    emit('unsupported');
  } else {
    emit('error', err);
  }
}

function clearLoadTimer() {
  if (loadTimer) {
    clearTimeout(loadTimer);
    loadTimer = null;
  }
}

/** 带鉴权下载目标文件为 File；失败抛错，由上层统一降级 */
async function downloadFile(href: string, seq: number): Promise<File | null> {
  const res = await fetch(href, {
    method: 'GET',
    headers: buildAuthHeaders(),
    credentials: 'include',
    signal: abortCtrl?.signal
  });
  if (seq !== loadSeq) return null;
  if (!res.ok) {
    throw new Error(`下载失败 HTTP ${res.status}`);
  }
  const blob = await res.blob();
  if (seq !== loadSeq) return null;

  // 常见：网关把 401 HTML 当成 blob 返回
  const contentType = (res.headers.get('content-type') || blob.type || '').toLowerCase();
  if (contentType.includes('text/html') && blob.size < 4096) {
    throw new Error('文件下载失败（可能未登录或无权限）');
  }

  const name = props.fileName || 'preview.bin';
  return new File([blob], name, {
    type: blob.type || 'application/octet-stream'
  });
}

/** 预判当前插件组合是否有渲染路径，避免挂载后展示内置错误/下载面板再闪切 */
async function checkSupported(file: File, seq: number): Promise<boolean> {
  try {
    const supported = await isPreviewSupported(file, plugins, {
      fileName: file.name
    });
    if (seq !== loadSeq) return false;
    if (!supported) {
      const ext = (file.name.split('.').pop() || '').toUpperCase();
      emitFailure('unsupported', new Error(`格式不受支持：${ext || file.name}`));
      return false;
    }
    return true;
  } catch (err) {
    if (seq !== loadSeq) return false;
    const message = err instanceof Error ? err.message : '预览引擎判断失败，已降级';
    emitFailure('error', err instanceof Error ? err : new Error(message));
    return false;
  }
}

async function loadSource() {
  const seq = loadSeq + 1;
  loadSeq = seq;
  failedOut.value = false;
  fileRef.value = null;
  abortCtrl?.abort();
  abortCtrl = new AbortController();

  const href = resolvePreviewFileUrl(props.url);
  if (!href) {
    emitFailure('error', new Error('文件地址为空'));
    return;
  }

  loading.value = true;
  clearLoadTimer();
  loadTimer = setTimeout(() => {
    if (seq !== loadSeq) return;
    // 下载/预判整体超时：主动让位降级链，避免用户一直看 loading
    loadSeq += 1;
    abortCtrl?.abort();
    loading.value = false;
    clearLoadTimer();
    emitFailure('error', new Error('预览加载超时，已切换备用方案'));
  }, LOAD_TIMEOUT_MS);

  try {
    // 命中打开时的预取池（URL→File，与引擎无关）→ 零等待，避免二次下载
    const pref = await takeFlyfishPrefetch(props.url, props.fileName);
    if (seq !== loadSeq) return;
    const file = pref ?? (await downloadFile(href, seq));
    if (!file || seq !== loadSeq) return;
    const ok = await checkSupported(file, seq);
    if (ok) {
      clearLoadTimer();
      fileRef.value = file;
    }
  } catch (err) {
    if (seq !== loadSeq) return;
    if (err instanceof DOMException && err.name === 'AbortError') return;
    const message = err instanceof Error ? err.message : '文件加载失败';
    emitFailure('error', err instanceof Error ? err : new Error(message));
  } finally {
    if (seq === loadSeq) {
      loading.value = false;
      clearLoadTimer();
    }
  }
}

function handleLoad() {
  emit('load');
}

function handleError(error: Error) {
  emitFailure('error', error || new Error('预览失败'));
}

function handleUnsupported() {
  emitFailure('unsupported', new Error('格式不受支持'));
}

watch(
  () => [props.url, props.fileName] as const,
  () => {
    loadSource();
  },
  { immediate: true }
);

onUnmounted(() => {
  loadSeq += 1;
  abortCtrl?.abort();
  abortCtrl = null;
  fileRef.value = null;
  clearLoadTimer();
});
</script>

<template>
  <div class="open-file-viewer-adapter" :style="heightStyle">
    <NSpin :show="loading" class="open-file-viewer-adapter__spin">
      <OpenFileViewer
        v-if="fileRef"
        :key="`${fileName}-${fileRef.size}`"
        :file="fileRef"
        :file-name="fileName"
        width="100%"
        :height="heightStyle.height"
        fit="contain"
        theme="light"
        toolbar
        :plugins="plugins"
        class="open-file-viewer-adapter__engine"
        @load="handleLoad"
        @error="handleError"
        @unsupported="handleUnsupported"
      />
      <!-- 失败/降级瞬间保持空白，等宿主切下一档，避免错误态闪屏 -->
      <div v-else-if="!loading" class="open-file-viewer-adapter__placeholder" />
    </NSpin>
  </div>
</template>

<style scoped>
.open-file-viewer-adapter {
  width: 100%;
  min-height: 320px;
  position: relative;
}

.open-file-viewer-adapter__spin {
  height: 100%;
  width: 100%;
}

.open-file-viewer-adapter__spin :deep(.n-spin-content) {
  height: 100%;
}

.open-file-viewer-adapter__engine {
  display: block;
  height: 100%;
  width: 100%;
  min-height: 320px;
}

.open-file-viewer-adapter__placeholder {
  height: 100%;
  min-height: 320px;
}
</style>
