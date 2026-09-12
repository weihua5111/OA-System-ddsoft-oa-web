<script setup lang="ts">
/**
 * 统一文件预览弹窗：图片原生 → kkFileView → Flyfish → 下载
 *
 * - kk 是否可用以后台 /file/preview/status/kk 为准（不前端狂探）
 * - kk 未启动：跳过 kk，直接 Flyfish
 * - kk 可用：可与 Flyfish 并行预拉作降级
 */
import { computed, defineAsyncComponent, h, ref, watch } from 'vue';
import { NButton, NIcon, NImage, NModal, NSpin } from 'naive-ui';
import { DownloadOutline } from '@vicons/ionicons5';
import { cancelFlyfishPrefetch, startFlyfishPrefetch } from './flyfish-prefetch';
import { isKkLikelyAvailable, syncKkStatusFromBackend } from './kk-availability';
import { prefetchFilePreviewEngines } from './prefetch-engines';
import { isFileViewerEnabled, isFlyfishOfficePreviewable } from './resolve-file-url';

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

defineOptions({ name: 'CascadeFilePreviewModal' });

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp', 'svg']);

const kkFailed = ref(false);
const flyfishFailed = ref(false);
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
const fetchUrl = computed(() => props.viewerUrl || props.fileHref || '');

const showKk = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  if (kkFailed.value) return false;
  if (!isKkLikelyAvailable()) return false;
  return Boolean(props.fileId != null && props.fileId !== '') || Boolean(props.fileHref || props.viewerUrl);
});

const showFlyfish = computed(() => {
  if (props.skipOnline || downloadOnly.value) return false;
  if (isImage.value) return false;
  if (showKk.value) return false;
  if (flyfishFailed.value) return false;
  return canFlyfish.value && Boolean(fetchUrl.value);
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

/** kk 仍可用时的超时：有并行预取时可更狠；无 Flyfish 备份则稍长 */
const kkTimeoutMs = computed(() => (canFlyfish.value ? 4500 : 7000));

/** 打开世代号：避免 await 后写到已关闭/已换文件的状态 */
let openGen = 0;

function beginSpeculativePrefetch() {
  if (props.skipOnline || downloadOnly.value) return;
  if (!canFlyfish.value || !fetchUrl.value) return;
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
      engineReady.value = true;
      if (canFlyfish.value && !isImage.value) {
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

function handleKkFallback(reason?: 'download' | 'client' | 'error') {
  kkFailed.value = true;
  if (reason === 'download') {
    downloadOnly.value = true;
    downloadOnlyReason.value = '文件过大或不支持在线预览，请下载后查看';
    flyfishFailed.value = true;
    cancelFlyfishPrefetch();
    return;
  }
  beginSpeculativePrefetch();
}

function handleKkLoad() {
  // kk 成功：取消并行下载，省带宽
  cancelFlyfishPrefetch(fetchUrl.value, displayName.value);
}

function handleFlyfishFallback() {
  flyfishFailed.value = true;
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

        <DeptFileViewer
          v-else-if="showFlyfish"
          :key="`ff-${engineKey}`"
          :url="fetchUrl"
          :file-name="displayName"
          :height="contentHeight"
          @error="handleFlyfishFallback"
          @unsupported="handleFlyfishFallback"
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
