<script setup lang="ts">
/**
 * 部门级统一只读预览（Flyfish File Viewer）
 *
 * - 带鉴权拉取文件 → 以 File 喂给 @file-viewer/vue3
 * - 默认失败只向上抛事件，由宿主降级（避免错误态闪一下）
 * - autoFallback=false 时在本地展示错误与重试
 */
/**
 * 20261012-chenweihua：显式引入虚拟模块，替代插件对 HTML 的全局注入。
 *
 * fileViewerRenderers 插件默认 inject: true，会把本模块作为 <script type="module">
 * 写进 index.html 入口，于是全站每个页面首屏都要下载整套 renderer（67 个文件
 * 3929KB）。现已关闭注入，改由本文件import：本组件是 defineAsyncComponent 懒加载的，
 * 因此这 3.9MB 只在真正要用 Flyfish 预览时才下载，全局注册行为本身没有变化。
 */
import 'virtual:file-viewer-renderers';
import { computed, onUnmounted, ref, shallowRef, watch } from 'vue';
import { NButton, NEmpty, NSpin } from 'naive-ui';
import { FileViewer } from '@file-viewer/vue3';
import officePreset from '@file-viewer/preset-office';
import type { FileViewerDiagnostic } from '@file-viewer/core';
import type { FileViewerOptions } from '@file-viewer/vue3';
import { getToken } from '@/store/modules/auth/shared';
import { takeFlyfishPrefetch } from './flyfish-prefetch';
import { isBrowserNativePdf, resolvePreviewFileUrl } from './resolve-file-url';

const props = withDefaults(
  defineProps<{
    /** 原始 fileHref 或完整 URL */
    url: string;
    /** 文件名（含扩展名，用于选渲染器） */
    fileName: string;
    height?: number | string;
    /**
     * true（默认）：失败只 emit，不渲染错误空态（宿主会立刻卸载）
     * false：本地展示错误与重试按钮
     */
    autoFallback?: boolean;
  }>(),
  {
    height: 600,
    autoFallback: true
  }
);

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
  (e: 'unsupported'): void;
}>();

defineOptions({ name: 'DeptFileViewer' });

const loading = ref(false);
const errorMessage = ref('');
const fileRef = shallowRef<File | null>(null);
let loadSeq = 0;
let failedOut = false;
let abortCtrl: AbortController | null = null;

const heightStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height || '600px';
  return { height: h };
});

/**
 * 20261110-chenweihua：PDF 单独调观感。
 *
 * <p>viewer 级工具栏（搜索 / 缩放 / 下载 / 打印 / 导出 HTML / 主题）与 pdf.js 渲染器
 * 自带的那条（导航开关 / ‹ 1 5 › / − 缩放 + / ↺ 旋转）功能重叠，两套上下并排就是
 * 截图里「页面不协调」的第一来源；且 PDF 的下载在弹窗标题栏已有入口，重复更没必要。</p>
 *
 * <p>只对 PDF 关 viewer 级工具栏：docx / xlsx / pptx 没有自带工具栏，关掉就全没了。</p>
 */
const isPdf = computed(() => isBrowserNativePdf(props.fileName));

const viewerOptions = computed<FileViewerOptions>(() => {
  const options: FileViewerOptions = {
    preset: officePreset,
    rendererMode: 'replace',
    theme: 'light',
    styleIsolation: 'shadow',
    locale: 'zh-CN',
    toolbar: { position: 'bottom-right' },
    search: { enabled: true },
    onDiagnostic: (diagnostic: FileViewerDiagnostic) => {
      if (diagnostic.level !== 'error') return;
      const msg = diagnostic.message || '预览失败';
      if (/unsupported|不支持|install/i.test(msg) || diagnostic.code?.includes('unsupported')) {
        emitFailure('unsupported', new Error(msg));
        return;
      }
      emitFailure('error', new Error(msg));
    },
    hooks: {
      onLoadComplete: () => {
        emit('load');
      }
    }
  };

  if (!isPdf.value) return options;

  // 只留 pdf.js 那条工具栏（它有翻页、缩放、旋转，且样式正常）
  options.toolbar = false;
  /**
   * 「页面导航」缩略图栏默认展开：渲染器按「容器宽度 > 720 就展开」决定，
   * 弹窗里几乎必然展开，白吃掉左侧一条宽度。改成默认收起，用户点工具栏
   * 最左那个图标随时还能打开。
   */
  options.pdf = { defaultNavigationVisible: false };
  /**
   * 按容器宽度适配：不显式给 fit 时，渲染器首屏用的是「挂载瞬间拿到的宽度」，
   * 那一刻容器宽度还没算出来，就退化成按整个浏览器窗口宽度缩放（截图里的 202%），
   * 页面比可视区宽，右边直接被裁掉。
   * resize 用 until-interaction：容器尺寸变化时继续自动跟随，用户手动缩放后就不再抢。
   */
  options.fit = { mode: 'width', resize: 'until-interaction', padding: 16 };

  return options;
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
  if (failedOut) return;
  failedOut = true;
  if (!props.autoFallback) {
    errorMessage.value = err.message;
  } else {
    // 不写 errorMessage，避免卸载前闪 NEmpty
    errorMessage.value = '';
    fileRef.value = null;
  }
  if (kind === 'unsupported') {
    emit('unsupported');
  } else {
    emit('error', err);
  }
}

async function loadSource() {
  const seq = ++loadSeq;
  failedOut = false;
  fileRef.value = null;
  errorMessage.value = '';
  abortCtrl?.abort();
  abortCtrl = new AbortController();

  const href = resolvePreviewFileUrl(props.url);
  if (!href) {
    loading.value = false;
    emitFailure('error', new Error('文件地址为空'));
    return;
  }

  loading.value = true;
  try {
    // 命中打开时的 Flyfish 预取 → 零等待渲染
    const pref = await takeFlyfishPrefetch(props.url, props.fileName);
    if (seq !== loadSeq) return;
    if (pref) {
      fileRef.value = pref;
      return;
    }

    const res = await fetch(href, {
      method: 'GET',
      headers: buildAuthHeaders(),
      credentials: 'include',
      signal: abortCtrl.signal
    });
    if (seq !== loadSeq) return;

    if (!res.ok) {
      throw new Error(`下载失败 HTTP ${res.status}`);
    }

    const blob = await res.blob();
    if (seq !== loadSeq) return;

    // 常见：网关把 401 HTML 当成 blob 返回
    const contentType = (res.headers.get('content-type') || blob.type || '').toLowerCase();
    if (contentType.includes('text/html') && blob.size < 4096) {
      throw new Error('文件下载失败（可能未登录或无权限）');
    }

    const name = props.fileName || 'preview.bin';
    fileRef.value = new File([blob], name, {
      type: blob.type || 'application/octet-stream'
    });
  } catch (err) {
    if (seq !== loadSeq) return;
    if (err instanceof DOMException && err.name === 'AbortError') return;
    const message = err instanceof Error ? err.message : '文件加载失败';
    emitFailure('error', err instanceof Error ? err : new Error(message));
  } finally {
    if (seq === loadSeq) {
      loading.value = false;
    }
  }
}

function handleRetry() {
  loadSource();
}

function handleFallbackClick() {
  emitFailure('error', new Error(errorMessage.value || '预览失败'));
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
});
</script>

<template>
  <div class="dept-file-viewer" :style="heightStyle">
    <NSpin :show="loading" class="dept-file-viewer__spin">
      <FileViewer
        v-if="fileRef && !errorMessage"
        :key="`${fileName}-${fileRef.size}`"
        :file="fileRef"
        :filename="fileName"
        :options="viewerOptions"
        class="dept-file-viewer__engine"
      />
      <NEmpty v-else-if="errorMessage && !autoFallback" :description="errorMessage">
        <template #extra>
          <div class="dept-file-viewer__actions">
            <NButton size="small" @click="handleRetry">重试</NButton>
            <NButton size="small" type="primary" @click="handleFallbackClick">改用其它预览</NButton>
          </div>
        </template>
      </NEmpty>
      <!-- autoFallback 失败时保持空白转圈结束态，等宿主切下一档 -->
      <div v-else-if="!fileRef && !loading && autoFallback" class="dept-file-viewer__placeholder" />
    </NSpin>
  </div>
</template>

<style scoped>
.dept-file-viewer {
  width: 100%;
  min-height: 320px;
  position: relative;
}

.dept-file-viewer__spin {
  height: 100%;
  width: 100%;
}

.dept-file-viewer__spin :deep(.n-spin-content) {
  height: 100%;
}

.dept-file-viewer__engine {
  display: block;
  height: 100%;
  width: 100%;
  min-height: 320px;
}

.dept-file-viewer__actions {
  display: flex;
  gap: 8px;
  justify-content: center;
}

.dept-file-viewer__placeholder {
  height: 100%;
  min-height: 320px;
}
</style>
