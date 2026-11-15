<script setup lang="ts">
/**
 * kkFileView 预览（部门公共组件，作为 open-file-viewer/Flyfish 失败/类型不支持时的降级通道）
 * 失败时 emit fallback，供宿主落下载提示（kk 已是最后在线通道）。
 *
 * 跨域 iframe 常对错误页也触发 @load、不触发 @error：
 * - 加载超时未 load → 降级
 * - load 后同源探测错误文案 → 降级
 * - load 后短延迟 HEAD/GET 探测 4xx/5xx（CORS 失败则忽略）→ 降级
 */
import { computed, onUnmounted, ref, watch } from 'vue';
import { NButton, NEmpty, NSpace, NSpin, useMessage } from 'naive-ui';
import { resolveSafeIframeUrl } from '@/utils/safeUrl';
import { type KkPreviewPayload, resolveKkFilePreview, resolveKkPreviewBySourceUrl } from './kk-preview-api';
import { markKkAvailable, markKkUnavailable } from './kk-availability';

const props = withDefaults(defineProps<Props>(), {
  height: 600,
  autoFallback: true,
  loadTimeoutMs: 8000,
  settleMs: 300
});

const emit = defineEmits<{
  (e: 'load'): void;
  (e: 'error', error: Error): void;
  /** download=只下载；client/error=可降级 Flyfish */
  (e: 'fallback', reason?: 'download' | 'client' | 'error'): void;
}>();

defineOptions({
  name: 'KkFileViewPreview'
});

interface Props {
  /** filemanager 文件 ID；与 sourceUrl 二选一（有 ID 优先走后端预览接口） */
  fileId?: string | number | null;
  /**
   * 无 fileId 时的源文件路径/URL（如 IM `/im/yyyy-MM/xxx.docx`）
   * 将拼成 kk onlinePreview 地址
   */
  sourceUrl?: string;
  fileInfo?: {
    fileShowName?: string;
    fileName?: string;
    fileHref?: string;
  };
  height?: string | number;
  /** 失败时自动向上抛 fallback（默认 true） */
  autoFallback?: boolean;
  /** iframe 未 load 超时（ms） */
  loadTimeoutMs?: number;
  /** load 后健康检查等待（ms） */
  settleMs?: number;
}

const message = useMessage();

const loading = ref(true);
const iframeLoaded = ref(false);
const errorMessage = ref('');
const previewResult = ref<KkPreviewPayload | null>(null);
const iframeRef = ref<HTMLIFrameElement | null>(null);

// 20261114（审计 M4）：后端返回的预览地址不可直接进 iframe，先过协议白名单
const previewUrl = computed(() => resolveSafeIframeUrl(previewResult.value?.url));

const contentHeightStyle = computed(() => {
  const h = typeof props.height === 'number' ? `${props.height}px` : props.height || '600px';
  return { height: h };
});

const displayName = computed(() => props.fileInfo?.fileShowName || props.fileInfo?.fileName || 'file');

let loadTimer: ReturnType<typeof setTimeout> | null = null;
let settleTimer: ReturnType<typeof setTimeout> | null = null;
let healthSeq = 0;
let settledOk = false;

function clearTimers() {
  if (loadTimer != null) {
    clearTimeout(loadTimer);
    loadTimer = null;
  }
  if (settleTimer != null) {
    clearTimeout(settleTimer);
    settleTimer = null;
  }
}

function reportFailure(
  err: Error,
  opts: {
    soft?: boolean;
    /** 仅超时/连通失败时标记；业务 fallback 勿标 */
    markUnavailable?: boolean;
    reason?: 'download' | 'client' | 'error';
  } = {}
) {
  clearTimers();
  loading.value = false;
  if (opts.markUnavailable) {
    markKkUnavailable();
  }
  if (props.autoFallback) {
    emit('fallback', opts.reason || 'error');
  } else {
    emit('error', err);
    if (!opts.soft) {
      message.error(err.message);
    }
  }
}

function armLoadTimeout() {
  clearTimers();
  settledOk = false;
  loadTimer = setTimeout(() => {
    if (!iframeLoaded.value && !settledOk) {
      errorMessage.value = '预览加载超时，正在切换其它预览方式';
      reportFailure(new Error(errorMessage.value), {
        soft: true,
        markUnavailable: true
      });
    }
  }, props.loadTimeoutMs);
}

/** 同源时可读文档；跨域则返回 null */
function readIframeProbeText(): string | null {
  const iframe = iframeRef.value;
  if (!iframe) return null;
  try {
    const doc = iframe.contentDocument || iframe.contentWindow?.document;
    if (!doc) return null;
    const title = doc.title || '';
    const bodyText = doc.body?.innerText || doc.body?.textContent || '';
    return `${title}\n${bodyText}`.slice(0, 4000);
  } catch {
    return null;
  }
}

function looksLikePreviewErrorPage(text: string): boolean {
  const t = text.trim();
  if (!t) return false;
  // 含明确错误关键词 → 假成功错误页（不因空文档误杀，空文档可能仍在渲染）
  return /404|not\s*found|500|502|503|无法预览|不支持预览|预览失败|file not found|error occurred|出错了|服务不可用/i.test(
    t
  );
}

async function softHealthCheck(url: string, seq: number): Promise<boolean> {
  // 跨域（kk 常驻独立端口）HEAD/GET 必 CORS 失败，跳过以免空等
  try {
    const u = new URL(url, window.location.href);
    if (u.origin !== window.location.origin) {
      return true;
    }
  } catch {
    return true;
  }

  try {
    const head = await fetch(url, {
      method: 'HEAD',
      credentials: 'include',
      mode: 'cors',
      cache: 'no-store'
    });
    if (seq !== healthSeq) return true;
    if (head.status >= 400) return false;
    return true;
  } catch {
    try {
      const get = await fetch(url, {
        method: 'GET',
        credentials: 'include',
        mode: 'cors',
        cache: 'no-store',
        headers: { Range: 'bytes=0-0' }
      });
      if (seq !== healthSeq) return true;
      if (get.status >= 400) return false;
    } catch {
      // ignore
    }
    return true;
  }
}

function hasFileId(): boolean {
  return props.fileId !== null && props.fileId !== undefined && props.fileId !== '';
}

async function loadPreviewUrl() {
  clearTimers();
  healthSeq += 1;
  settledOk = false;

  const source = props.sourceUrl || props.fileInfo?.fileHref || '';
  if (!hasFileId() && !source) {
    errorMessage.value = '文件地址不存在';
    loading.value = false;
    reportFailure(new Error(errorMessage.value), { soft: true });
    return;
  }

  loading.value = true;
  errorMessage.value = '';
  previewResult.value = null;
  iframeLoaded.value = false;

  try {
    const result = hasFileId()
      ? await resolveKkFilePreview(props.fileId as string | number)
      : resolveKkPreviewBySourceUrl(source);
    if (result.ok && result.data?.url) {
      previewResult.value = result.data;
      armLoadTimeout();
      return;
    }

    const reason = result.message || '获取预览地址失败';
    errorMessage.value = reason;
    loading.value = false;
    const mode = result.data?.mode;
    // 后台业务兜底（大文件/前端预览）：降级即可，勿判 kk 整站不可用
    if (mode === 'client' || mode === 'download') {
      if (mode === 'download' && !props.autoFallback) {
        message.warning(reason);
      }
      reportFailure(new Error(reason), {
        soft: true,
        markUnavailable: false,
        reason: mode === 'download' ? 'download' : 'client'
      });
      return;
    }
    // 接口异常：也不立刻拉黑 kk（可能是单文件问题）
    reportFailure(new Error(reason), {
      soft: true,
      markUnavailable: false,
      reason: 'error'
    });
  } catch (error) {
    console.error('加载预览地址失败:', error);
    errorMessage.value = '加载预览地址失败';
    loading.value = false;
    reportFailure(error instanceof Error ? error : new Error(errorMessage.value), {
      soft: true,
      markUnavailable: false
    });
  }
}

async function handleLoad() {
  clearTimers();
  const seq = ++healthSeq;
  const url = previewUrl.value;

  // 同源错误页探测
  const probe = readIframeProbeText();
  if (probe != null && looksLikePreviewErrorPage(probe)) {
    errorMessage.value = '预览页异常，正在切换其它预览方式';
    reportFailure(new Error(errorMessage.value), {
      soft: true,
      markUnavailable: true
    });
    return;
  }

  // 跨域：短延迟后软探测（同源才探测；跨域立即放行）
  const crossOrigin = (() => {
    try {
      return new URL(url || '', window.location.href).origin !== window.location.origin;
    } catch {
      return true;
    }
  })();

  settleTimer = setTimeout(
    async () => {
      if (seq !== healthSeq) return;
      if (url && !crossOrigin) {
        const ok = await softHealthCheck(url, seq);
        if (seq !== healthSeq) return;
        if (!ok) {
          errorMessage.value = '预览地址不可用，正在切换其它预览方式';
          reportFailure(new Error(errorMessage.value), {
            soft: true,
            markUnavailable: true
          });
          return;
        }
      }
      settledOk = true;
      loading.value = false;
      iframeLoaded.value = true;
      markKkAvailable();
      emit('load');
    },
    crossOrigin ? 0 : props.settleMs
  );
}

function handleError() {
  clearTimers();
  errorMessage.value = '预览加载失败，请检查网络或尝试其它预览方式';
  reportFailure(new Error(errorMessage.value), {
    soft: true,
    markUnavailable: true
  });
}

function handleDownload() {
  if (!props.fileInfo?.fileHref) return;
  const link = document.createElement('a');
  link.href = props.fileInfo.fileHref;
  link.download = displayName.value;
  link.target = '_blank';
  link.rel = 'noopener';
  link.setAttribute('data-no-file-preview', '');
  link.click();
}

function handleReload() {
  loadPreviewUrl();
}

watch(
  () => [props.fileId, props.sourceUrl, props.fileInfo?.fileHref] as const,
  () => {
    loadPreviewUrl();
  },
  { immediate: true }
);

onUnmounted(() => {
  healthSeq += 1;
  clearTimers();
});
</script>

<template>
  <div class="kkfileview-preview-container" :style="contentHeightStyle">
    <div v-if="loading && !iframeLoaded" class="preview-loading">
      <NSpin size="large" />
      <div class="loading-text">正在加载预览...</div>
    </div>

    <div v-if="errorMessage && !autoFallback" class="preview-error">
      <NEmpty :description="errorMessage">
        <template #extra>
          <NSpace>
            <NButton @click="handleReload">重新加载</NButton>
            <NButton type="primary" @click="handleDownload">下载查看</NButton>
          </NSpace>
        </template>
      </NEmpty>
    </div>

    <iframe
      v-show="!errorMessage && previewUrl"
      ref="iframeRef"
      :key="previewUrl"
      :src="previewUrl"
      class="preview-iframe"
      frameborder="0"
      @load="handleLoad"
      @error="handleError"
    />
  </div>
</template>

<style scoped lang="scss">
.kkfileview-preview-container {
  width: 100%;
  background: rgb(var(--container-bg-color));
  border-radius: 12px;
  overflow: hidden;
  position: relative;
}

.preview-loading {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  text-align: center;
  z-index: 10;
  background: rgba(255, 255, 255, 0.9);
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: center;

  .loading-text {
    margin-top: 16px;
    color: var(--text-2);
    font-size: 14px;
  }
}

.preview-error {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  width: 100%;
  z-index: 10;
}

.preview-iframe {
  width: 100%;
  height: 100%;
  border: none;
  min-height: inherit;
}
</style>
