<script setup lang="ts">
/**
 * 图片上传入口（选择 / 拖拽 / 粘贴）：格式与大小校验（以 GET /studio/ai/vision/config 为准）、
 * 上传前外发告知勾选（noticeAcknowledged=true 才 emit upload）、受管资产结果展示与失败重试。
 * 本地预览仅使用 blob URL，不热链外网、不使用 HTML 注入。
 * 20261228-chenweihua STUDIO-FE-09
 */
import { computed, onBeforeUnmount, ref } from 'vue';
import {
  type ImageValidationResult,
  type VisionAssetView,
  type VisionConfig,
  type VisualErrorInfo,
  formatBytes,
  validateImageDimensions,
  validateImageFile
} from '../../../core/ai/visionTypes';

const props = defineProps<{
  config: VisionConfig;
  busy: boolean;
  error: VisualErrorInfo | null;
  asset: VisionAssetView | null;
  disabled?: boolean;
}>();

const emit = defineEmits<{
  (e: 'preview', payload: { url: string; fileName: string }): void;
  (e: 'upload', file: File, acknowledged: boolean): void;
  (e: 'retry'): void;
}>();

const fileInput = ref<HTMLInputElement | null>(null);
const selectedFile = ref<File | null>(null);
const previewUrl = ref('');
const validation = ref<ImageValidationResult | null>(null);
const dimensionError = ref('');
const consent = ref(false);
const localError = ref('');
const hintText = ref('');
const dragging = ref(false);

const limitsText = computed(() => {
  const formats = props.config.allowedFormats.join(' / ');
  return `支持 ${formats}，≤ ${formatBytes(props.config.maxBytes)}，像素 ≤ ${props.config.maxPixels}，单边 ≤ ${props.config.maxDimension}px；拒绝 SVG。`;
});

const errorText = computed(() => localError.value || props.error?.userMessage || '');
const errorCode = computed(() => (localError.value ? '' : (props.error?.code ?? '')));
const canUpload = computed(() => {
  if (props.disabled || props.busy || !props.config.enabled) return false;
  if (!selectedFile.value || !validation.value?.ok || dimensionError.value) return false;
  return consent.value === true;
});

function revokePreview() {
  if (previewUrl.value && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
    try {
      URL.revokeObjectURL(previewUrl.value);
    } catch {
      // blob URL 释放失败不影响后续选择
    }
  }
}

function createPreviewUrl(file: File): string {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') return '';
  try {
    return URL.createObjectURL(file);
  } catch {
    return '';
  }
}

function probeDimensions(url: string, config: VisionConfig) {
  dimensionError.value = '';
  if (!url || typeof Image === 'undefined') return;
  try {
    const img = new Image();
    img.onload = () => {
      const checked = validateImageDimensions(img.naturalWidth, img.naturalHeight, config);
      if (!checked.ok) dimensionError.value = checked.message;
    };
    img.src = url;
  } catch {
    // 浏览器无法预解码时由后端最终校验
  }
}

function selectFile(file: File | null | undefined) {
  if (!file) return;
  localError.value = '';
  hintText.value = '';
  const checked = validateImageFile({ name: file.name, type: file.type, size: file.size }, props.config);
  validation.value = checked;
  selectedFile.value = file;
  consent.value = false;
  dimensionError.value = '';
  revokePreview();
  previewUrl.value = checked.ok ? createPreviewUrl(file) : '';
  emit('preview', { url: previewUrl.value, fileName: file.name });
  if (!checked.ok) {
    localError.value = checked.message;
    return;
  }
  if (previewUrl.value) probeDimensions(previewUrl.value, props.config);
}

function openPicker() {
  if (props.busy || props.disabled) return;
  fileInput.value?.click();
}

function onFileInput(event: Event) {
  const input = event.target as HTMLInputElement | null;
  const file = input?.files?.[0];
  selectFile(file);
  if (input) input.value = '';
}

function onDrop(event: DragEvent) {
  dragging.value = false;
  const file = event.dataTransfer?.files?.[0];
  if (!file) {
    localError.value = '未读取到拖拽文件';
    return;
  }
  selectFile(file);
}

function onPaste(event: ClipboardEvent) {
  const items = event.clipboardData?.items;
  if (!items || items.length === 0) {
    hintText.value = '剪贴板为空，请复制图片后重试';
    return;
  }
  for (let index = 0; index < items.length; index += 1) {
    const item = items[index];
    if (item.kind === 'file' && item.type.startsWith('image/')) {
      const file = item.getAsFile();
      if (file) {
        event.preventDefault();
        hintText.value = `已从剪贴板读取图片：${file.name || 'pasted-image'}`;
        selectFile(file);
        return;
      }
    }
  }
  hintText.value = '剪贴板中没有图片，请复制图片后重试';
}

async function onReadClipboard() {
  localError.value = '';
  hintText.value = '';
  const clipboard = typeof navigator !== 'undefined' ? navigator.clipboard : undefined;
  if (!clipboard || typeof clipboard.read !== 'function') {
    localError.value = '当前浏览器不支持一键读取剪贴板：请点击上传区域后按 Ctrl+V 粘贴图片';
    return;
  }
  try {
    const items = await clipboard.read();
    const matchedItem = items.find(item => item.types.some(kind => kind.startsWith('image/')));
    const type = matchedItem?.types.find(kind => kind.startsWith('image/'));
    if (!matchedItem || !type) {
      localError.value = '剪贴板中没有图片，请复制图片后重试';
      return;
    }
    const blob = await matchedItem.getType(type);
    const ext = type === 'image/jpeg' ? 'jpg' : type === 'image/webp' ? 'webp' : 'png';
    const file = new File([blob], `pasted-image.${ext}`, { type });
    hintText.value = '已从剪贴板读取图片';
    selectFile(file);
  } catch {
    localError.value = '读取剪贴板失败：请点击上传区域后按 Ctrl+V 粘贴图片';
  }
}

function onUploadClick() {
  if (!selectedFile.value) {
    localError.value = '请先选择图片';
    return;
  }
  if (!consent.value) {
    localError.value = '请先勾选确认：图片将发送给外部视觉模型分析';
    return;
  }
  if (!validation.value?.ok || dimensionError.value) {
    localError.value = dimensionError.value || validation.value?.message || '图片未通过校验';
    return;
  }
  emit('upload', selectedFile.value, true);
}

function onRetry() {
  emit('retry');
}

onBeforeUnmount(() => {
  revokePreview();
});
</script>

<template>
  <section class="vu" data-role="vision-uploader">
    <header class="vu__head">
      <strong>上传参考图片</strong>
      <span class="vu__meta">{{ limitsText }}</span>
    </header>

    <p v-if="!props.config.enabled" class="vu__notice is-warn" data-role="image-disabled">
      当前租户已关闭图片外发视觉识别（VISION_TENANT_DISABLED），无法上传。
    </p>

    <input
      ref="fileInput"
      class="vu__file-input"
      type="file"
      accept="image/png,image/jpeg,image/webp"
      tabindex="-1"
      aria-hidden="true"
      aria-label="选择参考图片文件"
      data-role="image-file-input"
      @change="onFileInput"
    />

    <button
      type="button"
      class="vu__dropzone"
      :class="{ 'is-dragging': dragging }"
      :disabled="props.busy || props.disabled"
      data-role="image-dropzone"
      aria-label="选择、拖拽或粘贴图片到此处"
      @click="openPicker"
      @dragover.prevent="dragging = true"
      @dragleave="dragging = false"
      @drop.prevent="onDrop"
      @paste="onPaste"
    >
      <span class="vu__dropzone-title">点击选择图片，或将图片拖拽/粘贴到此处</span>
      <span class="vu__meta">支持 Ctrl+V 粘贴剪贴板图片（图片将发送给外部视觉模型分析）</span>
    </button>

    <div class="vu__row">
      <button
        type="button"
        class="vu__btn"
        :disabled="props.busy || props.disabled"
        data-role="image-read-clipboard"
        aria-label="读取剪贴板中的图片"
        @click="onReadClipboard"
      >
        读取剪贴板图片
      </button>
      <span v-if="hintText" class="vu__meta" data-role="image-paste-hint">{{ hintText }}</span>
    </div>

    <div v-if="selectedFile" class="vu__preview" data-role="image-selected">
      <img
        v-if="previewUrl"
        class="vu__thumb"
        :src="previewUrl"
        alt="已选参考图片本地预览"
        referrerpolicy="no-referrer"
      />
      <div class="vu__file-info">
        <span class="vu__file-name" data-role="image-selected-name">{{ selectedFile.name }}</span>
        <span class="vu__meta">
          {{ formatBytes(selectedFile.size) }} · {{ selectedFile.type || '未知类型' }}
          {{ validation?.format ? ` · ${validation.format}` : '' }}
        </span>
      </div>
    </div>

    <p v-if="errorText" class="vu__error" data-role="image-error" role="alert">
      {{ errorText }}
      <span v-if="errorCode" class="vu__meta">（{{ errorCode }}）</span>
    </p>

    <label class="vu__consent" data-role="image-consent">
      <input
        v-model="consent"
        type="checkbox"
        :disabled="!selectedFile || props.busy || !props.config.enabled"
        aria-label="确认图片将发送给外部视觉模型分析"
        data-role="image-notice-ack"
      />
      <span>
        我已知晓并确认：
        <strong>图片将发送给外部视觉模型分析</strong>
        （平台配置的视觉模型；上传前会剥离 EXIF/元数据并做安全扫描）。
      </span>
    </label>
    <p class="vu__meta vu__notice-text" data-role="image-notice-text">{{ props.config.noticeText }}</p>

    <div class="vu__actions">
      <button
        type="button"
        class="vu__btn is-primary"
        :disabled="!canUpload"
        data-role="image-upload-submit"
        aria-label="确认外发告知并上传图片"
        @click="onUploadClick"
      >
        {{ props.busy ? '上传中…' : '确认上传' }}
      </button>
      <button
        v-if="props.error && selectedFile && consent"
        type="button"
        class="vu__btn"
        :disabled="props.busy"
        data-role="image-upload-retry"
        aria-label="重试上传图片"
        @click="onRetry"
      >
        重试上传
      </button>
      <span v-if="!consent && selectedFile" class="vu__meta" data-role="image-consent-hint">
        需先勾选告知确认才能上传（未确认不发请求）。
      </span>
    </div>

    <div v-if="props.asset" class="vu__asset" data-role="image-asset-result">
      <strong>受管资产已登记</strong>
      <span class="vu__meta" data-role="image-asset-id">assetId {{ props.asset.assetId }}</span>
      <span class="vu__meta">
        {{ props.asset.format }} · {{ props.asset.width }}×{{ props.asset.height }} ·
        {{ formatBytes(props.asset.fileSize) }}
      </span>
      <span class="vu__meta">
        EXIF 剥离 {{ props.asset.exifStripped ? '是' : '否' }} · 元数据剥离
        {{ props.asset.metadataStripped ? '是' : '否' }} · 安全扫描 {{ props.asset.virusScanStatus || '未知' }}
      </span>
    </div>
  </section>
</template>

<style scoped>
.vu {
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 8px;
  padding: 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
}
.vu__head {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.vu__meta {
  margin: 0;
  color: var(--studio-fg-muted, #64748b);
  font-size: 11px;
  word-break: break-word;
}
.vu__file-input {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  opacity: 0;
  pointer-events: none;
}
.vu__dropzone {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  border: 1px dashed var(--studio-border, #cbd5e1);
  border-radius: 8px;
  padding: 14px 10px;
  background: var(--studio-muted, #f8fafc);
  color: var(--studio-fg, #0f172a);
  font: inherit;
  cursor: pointer;
}
.vu__dropzone.is-dragging,
.vu__dropzone:focus-visible {
  border-color: rgb(var(--primary-color));
  outline: 2px solid rgb(var(--primary-color));
  outline-offset: 1px;
}
.vu__dropzone:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.vu__dropzone-title {
  font-weight: 600;
}
.vu__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.vu__preview {
  display: flex;
  align-items: center;
  gap: 8px;
  border: 1px solid var(--studio-border, #e2e8f0);
  border-radius: 6px;
  padding: 6px;
}
.vu__thumb {
  width: 72px;
  height: 48px;
  object-fit: contain;
  background: var(--studio-muted, #f8fafc);
  border-radius: 4px;
}
.vu__file-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.vu__file-name {
  font-weight: 600;
  word-break: break-all;
}
.vu__error {
  margin: 0;
  color: var(--studio-danger, #dc2626);
  word-break: break-word;
}
.vu__consent {
  display: flex;
  align-items: flex-start;
  gap: 6px;
  line-height: 1.5;
}
.vu__notice-text {
  padding-left: 20px;
}
.vu__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}
.vu__btn {
  border: 1px solid var(--studio-border, #e2e8f0);
  background: var(--studio-surface, #fff);
  color: var(--studio-fg, #0f172a);
  border-radius: 6px;
  padding: 5px 10px;
  font-size: 12px;
  cursor: pointer;
}
.vu__btn.is-primary {
  background: rgb(var(--primary-color));
  border-color: rgb(var(--primary-color));
  color: var(--studio-on-primary, #fff);
}
.vu__btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.vu__asset {
  border: 1px solid var(--studio-success, #86efac);
  border-radius: 6px;
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  background: var(--studio-muted, #f0fdf4);
}
.vu__notice.is-warn {
  margin: 0;
  padding: 6px 8px;
  border-radius: 6px;
  border: 1px solid var(--studio-warning, #f59e0b);
  color: var(--studio-warning, #92400e);
}
</style>
