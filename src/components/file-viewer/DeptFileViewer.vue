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
/**
 * 20261110-chenweihua：显式导入 vue3 包自带的 viewer 外壳（chrome）CSS。
 *
 * <p>本项目 index.html 的 CSP 原本只有 `style-src 'self' 'unsafe-inline'`，不含 data:。
 * 而 @file-viewer/vue3 在 shadow 模式下把整套外壳样式挂成
 * `<link rel="stylesheet" href="data:text/css;base64,...">`，该请求被 CSP 直接拒绝，
 * 于是 `.file-viewer{display:flex;height:100%}` → `.viewer-stage{flex:1}` →
 * `.content{height:100%}` 这条高度链整段丢失：工具栏退化成左上角一串裸按钮，
 * PDF 容器塌陷成白屏。渲染器自身的样式走 inline `<style>`（'unsafe-inline' 放行），
 * 所以才会出现「PDF 内核正常、外壳没样式」的怪象。</p>
 *
 * <p>库在 shadow 注入处留了官方兜底：遍历 document.styleSheets，把带
 * [data-v-66c481e2] 的规则以 inline `<style>` 复制进 shadow。因此这里只需让规则
 * 先落到主文档——选择器全部带 scope 属性、@keyframes 名也带 scope 后缀，
 * 匹配不到 OA 的任何 light DOM 元素，不会污染页面；且随本懒加载组件成块，
 * 不进全站首屏。</p>
 *
 * <p>20261110：style-src 已补 data:（那条 base64 链接由库构建时固化、注入处无 guard，
 * 应用侧改不掉，只能由 CSP 放行），本导入仍保留——它让外壳样式有「同源 link + inline
 * 兜底」两条路，即使某套部署的网关响应头（优先级高于 meta）漏掉 data: 也不会退化成白屏。
 * 两条规则内容逐字节相同，级联结果不变。</p>
 */
import '@file-viewer/vue3/dist/file-viewer3.css';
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

  /**
   * 只留 pdf.js 那条工具栏（它有翻页、缩放、旋转，且样式正常）。
   *
   * <p>必须逐个动作置 false，不能写 `toolbar: false`：core 的
   * `resolveVisibleFileViewerToolbar` 里 search / theme 走的是 `!== false` 判定，
   * 传布尔 false 时这两个属性取到 undefined，反而被算成「可见」，工具栏照样渲染；
   * 同时 `typeof toolbar === 'object'` 的分支守卫会让 position 从 bottom-right
   * 退化成 'auto'，等于把浮动工具栏改成顶部一条 —— 只改观感，没达到隐藏目的。</p>
   *
   * <p>六项全 false 才会让 `hasVisibleFileViewerToolbarActions` 返回 false，
   * 进而 `toolbarEl.hidden = true`。这里用的是「仅控制显示」的动作开关，
   * 不是 `permissions`（那会连公开 API 一起禁掉），下载仍走弹窗标题栏入口。</p>
   */
  options.toolbar = {
    download: false,
    print: false,
    exportHtml: false,
    zoom: false,
    search: false,
    theme: false
  };
  /**
   * 「页面导航」缩略图栏默认展开：渲染器按「容器宽度 > 720 就展开」决定，
   * 弹窗里几乎必然展开，白吃掉左侧一条宽度。改成默认收起，用户点工具栏
   * 最左那个图标随时还能打开。
   */
  options.pdf = { defaultNavigationVisible: false };
  /**
   * 打开即实际尺寸（100%）。
   *
   * <p>之前用 mode:'width'（按容器宽铺满）：A4 页宽 595pt，而弹窗内容区约 950px，
   * core 的 resolveFileViewerFitScale 直接算成 950/595≈1.6，于是首屏显示 156%~160%，
   * 字被放大到要横向滚动才能看全，不符合「打开就是正常大小」。</p>
   *
   * <p>'actual' 走的是同一套适配入口，但分支里 scale 恒为 1，完全不看容器宽度，
   * 因此也顺带消除了「挂载瞬间容器宽度还没算出来 → 退化成按浏览器窗口宽度缩放」
   * 这一类时序问题（截图里的 202% 就是这么来的）。fit 传裸字符串时其余项取默认值：
   * resize='until-interaction'（容器尺寸变化仍按 100% 重算，等于不变；用户手动缩放后
   * 不再自动抢），padding=0（只有宽度/高度类适配才用到，这里无意义）。</p>
   */
  options.fit = 'actual';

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
