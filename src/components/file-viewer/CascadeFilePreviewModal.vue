<script setup lang="ts">
/**
 * 统一文件预览弹窗：图片原生 → open-file-viewer(@open-file-viewer/*) → Flyfish(@file-viewer/vue3) → kkFileView → 下载
 *
 * - open-file-viewer 为最优先在线预览（纯前端，覆盖 office/pdf/文本/媒体/压缩包/邮件等宽泛类型）
 * - Flyfish 为第二通道（office preset），open-file-viewer 失败/关闭时接管
 * - open-file-viewer 与 Flyfish 均失败：若 kk 可用则降级 kkFileView；kk 失败/不可用则仅下载
 * - kk 是否可用以后台 /file/preview/status/kk 为准（不前端狂探）
 */
import { computed, defineAsyncComponent, h, ref, watch } from 'vue';
import { NButton, NIcon, NImage, NModal, NSpin } from 'naive-ui';
import { DownloadOutline } from '@vicons/ionicons5';
import { cancelFlyfishPrefetch, startFlyfishPrefetch } from './flyfish-prefetch';
import { isKkLikelyAvailable, syncKkStatusFromBackend } from './kk-availability';
import { prefetchFilePreviewEngines } from './prefetch-engines';
import {
  isFileViewerEnabled,
  isFlyfishOfficePreviewable,
  isOpenFileViewerEnabled,
  isOpenFileViewerPreviewable
} from './resolve-file-url';

const props = withDefaults(
  defineProps<{
    show: boolean;
    fileName?: string;
    fileHref?: string;
    viewerUrl?: string;
    fileId?: string | number | null;
    title?: string;
    /** 前端已知过大：直接下载提示 */
    skipOnline?: boolean;
    skipReason?: string;
  }>(),
  {
    fileName: 'file',
    fileHref: '',
    viewerUrl: '',
    fileId: null,
    title: '文件预览',
    skipOnline: false,
    skipReason: ''
  }
);

const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'download'): void;
}>();

const AsyncEngineLoading = {
  name: 'AsyncEngineLoading',
  setup() {
    return () => h('div', { class: 'cascade-preview__loading' }, [h(NSpin, { size: 'large' })]);
  }
};

const KkFileViewPreview = defineAsyncComponent({
  loader: () => import('./KkFileViewPreview.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
const DeptFileViewer = defineAsyncComponent({
  loader: () => import('./DeptFileViewer.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});
const OpenFileViewerAdapter = defineAsyncComponent({
  loader: () => import('./OpenFileViewerAdapter.vue'),
  loadingComponent: AsyncEngineLoading,
  delay: 40
});

defineOptions({ name: 'CascadeFilePreviewModal' });

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg']);

const kkFailed = ref(false);
const flyfishFailed = ref(false);
const openFileViewerFailed = ref(false);
const engineReady = ref(false);
/** 后端/前端判定过大或 download-only */
const downloadOnly = ref(false);
const downloadOnlyReason = ref('');

const displayName = computed(() => props.fileName || 'file');
const ext = computed(() => {
  const name = displayName.value;
  const idx = name.lastIndexOf('.');
  return idx >= 0 ? name.slice(idx + 1).toLowerCase() : '';
});

const isImage = computed(() => IMAGE_EXTS.has(ext.value));
const imageSrc = computed(() => props.viewerUrl || props.fileHref || '');
const canFlyfish = computed(
  () =>
    !downloadOnly.value && !props.skipOnline && isFileViewerEnabled() && isFlyfishOfficePreviewable(displayName.value)
);
const canOpenFileViewer = computed(
  () =>
    !downloadOnly.value &&
    !props.skipOnline &&
    isOpenFileViewerEnabled() &&
    isOpenFileViewerPreviewable(displayName.value)
);
const fetchUrl = computed(() => props.viewerUrl || props.fileHref || '');

const showOpenFileViewer = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  if (!canOpenFileViewer.value) return false;
  if (openFileViewerFailed.value) return false;
  return Boolean(fetchUrl.value);
});

const showFlyfish = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  // open-file-viewer 是最优先：它可用时 Flyfish 不并行占据界面
  if (showOpenFileViewer.value) return false;
  // Flyfish 不支持的类型（非 office preset 范围）直接跳过，交给 kk
  if (!canFlyfish.value) return false;
  if (flyfishFailed.value) return false;
  return Boolean(fetchUrl.value);
});

const showKk = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  if (kkFailed.value) return false;
  // open-file-viewer / Flyfish 前置通道可用时 kk 只作后备，不并行占据界面
  if (showFlyfish.value) return false;
  if (!isKkLikelyAvailable()) return false;
  return Boolean(props.fileId != null && props.fileId !== '') || Boolean(props.fileHref || props.viewerUrl);
});

const unsupportedText = computed(() => {
  if (props.skipOnline || downloadOnly.value) {
    return props.skipReason || downloadOnlyReason.value || '文件过大，请下载后查看';
  }
  if (isImage.value && !imageSrc.value) return '图片地址无效';
  return '该文件类型暂不支持在线预览';
});

const contentHeight = 'calc(100vh - 120px)';

const engineKey = computed(
  () => `${props.fileId ?? ''}::${props.fileHref || ''}::${props.viewerUrl || ''}::${displayName.value}`
);

/** kk 是最后一道在线预览通道（open-file-viewer/Flyfish 已失败或类型不支持），超时给足 */
const kkTimeoutMs = 7000;

/** 打开世代号：避免 await 后写到已关闭/已换文件的状态 */
let openGen = 0;

function beginSpeculativePrefetch() {
  if (props.skipOnline || downloadOnly.value) return;
  // 预取池（URL→File）由 open-file-viewer 最优先消费，Flyfish 失败后复用
  if ((!canOpenFileViewer.value && !canFlyfish.value) || !fetchUrl.value) return;
  startFlyfishPrefetch(fetchUrl.value, displayName.value);
}

watch(
  () => [props.show, engineKey.value, props.skipOnline] as const,
  async ([show]) => {
    const gen = ++openGen;
    if (show) {
      downloadOnly.value = Boolean(props.skipOnline);
      downloadOnlyReason.value = props.skipReason || '';

      if (props.skipOnline) {
        kkFailed.value = true;
        flyfishFailed.value = true;
        openFileViewerFailed.value = true;
        engineReady.value = true;
        cancelFlyfishPrefetch();
        return;
      }

      prefetchFilePreviewEngines({ urgent: true });
      await syncKkStatusFromBackend();
      if (gen !== openGen || !props.show) return;

      const skipKk = !isKkLikelyAvailable();
      kkFailed.value = skipKk;
      flyfishFailed.value = false;
      openFileViewerFailed.value = false;
      engineReady.value = true;
      if ((canFlyfish.value || canOpenFileViewer.value) && !isImage.value) {
        beginSpeculativePrefetch();
      }
    } else {
      engineReady.value = false;
      downloadOnly.value = false;
      downloadOnlyReason.value = '';
      cancelFlyfishPrefetch();
    }
  },
  { immediate: true }
);

function close() {
  emit('update:show', false);
}

/**
 * kk 失败：kk 已是最后在线通道（open-file-viewer/Flyfish 前置已失败或类型不支持），
 * 失败后无再下一档 → 落下载提示。
 */
function handleKkFallback(_reason?: 'download' | 'client' | 'error') {
  kkFailed.value = true;
  downloadOnly.value = true;
  downloadOnlyReason.value = '文件过大或不支持在线预览，请下载后查看';
  flyfishFailed.value = true;
  cancelFlyfishPrefetch();
}

function handleKkLoad() {
  // kk（后备通道）成功：清理可能残留的 Flyfish 预取，省带宽（保留兼容）
  cancelFlyfishPrefetch(fetchUrl.value, displayName.value);
}

/** Flyfish 失败：置失败标记，由 showKk computed 自动接管 kk 通道 */
function handleFlyfishFallback() {
  flyfishFailed.value = true;
}

/** open-file-viewer 失败/不支持：置失败标记，由 showFlyfish computed 自动接管 Flyfish */
function handleOpenFileViewerFallback() {
  openFileViewerFailed.value = true;
}

function handleDownload() {
  emit('download');
}
</script>

<template>
  <NModal
    :show="show"
    preset="card"
    :title="title"
    display-directive="if"
    :style="{
      width: '100vw',
      height: '100vh',
      top: '0',
      left: '0',
      margin: '0',
      borderRadius: '0',
      maxWidth: '100vw',
      maxHeight: '100vh'
    }"
    :bordered="false"
    :segmented="{ content: 'soft', footer: 'soft' }"
    :closable="true"
    :mask-closable="true"
    :close-on-esc="true"
    :auto-focus="false"
    transform-origin="center"
    @update:show="emit('update:show', $event)"
  >
    <div class="cascade-preview">
      <template v-if="engineReady">
        <template v-if="!skipOnline && !downloadOnly && isImage && imageSrc">
          <NImage :src="imageSrc" fit="contain" class="cascade-preview__image" />
        </template>

        <OpenFileViewerAdapter
          v-else-if="showOpenFileViewer"
          :key="`ofv-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          @error="handleOpenFileViewerFallback"
          @unsupported="handleOpenFileViewerFallback"
        />

        <DeptFileViewer
          v-else-if="showFlyfish"
          :key="`ff-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          @error="handleFlyfishFallback"
          @unsupported="handleFlyfishFallback"
        />

        <KkFileViewPreview
          v-else-if="showKk"
          :key="`kk-${engineKey}`"
          :file-id="fileId"
          :source-url="fileHref || viewerUrl"
          :file-info="{
            fileShowName: displayName,
            fileName: displayName,
            fileHref: fileHref || viewerUrl
          }"
          :height="contentHeight"
          :load-timeout-ms="kkTimeoutMs"
          :settle-ms="0"
          @fallback="handleKkFallback"
          @load="handleKkLoad"
        />

        <div v-else class="cascade-preview__unsupported">
          <p>{{ unsupportedText }}</p>
          <p class="cascade-preview__tip">可下载后在本地打开</p>
          <NButton type="primary" @click="handleDownload">
            <template #icon>
              <NIcon><DownloadOutline /></NIcon>
            </template>
            下载文件
          </NButton>
        </div>
      </template>
      <div v-else class="cascade-preview__loading">
        <NSpin size="large" />
      </div>
    </div>

    <template #footer>
      <div class="cascade-preview__footer">
        <span class="cascade-preview__name" :title="displayName">{{ displayName }}</span>
        <div class="cascade-preview__actions">
          <NButton data-no-file-preview @click="handleDownload">下载</NButton>
          <NButton type="primary" data-no-file-preview @click="close">关闭</NButton>
        </div>
      </div>
    </template>
  </NModal>
</template>

<style scoped>
.cascade-preview {
  width: 100%;
  height: calc(100vh - 120px);
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
}

.cascade-preview__image {
  max-height: calc(100vh - 140px);
}

.cascade-preview__unsupported {
  text-align: center;
  color: var(--n-text-color-3);
}

.cascade-preview__tip {
  margin: 8px 0 16px;
  font-size: 13px;
}

.cascade-preview__loading {
  display: flex;
  align-items: center;
  justify-content: center;
}

.cascade-preview__footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.cascade-preview__name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  color: var(--n-text-color-2);
  font-size: 13px;
}

.cascade-preview__actions {
  display: flex;
  gap: 8px;
  flex-shrink: 0;
}
</style>
