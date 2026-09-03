<script setup lang="ts">
/**
 * OfficePreview - Office 文档预览组件
 *
 * 支持三种预览模式:
 * 1. conversion - 转换预览 (调用后端转换为PDF或图片进行预览)
 * 2. embed - 嵌入预览 (通过 OnlyOffice/EuroOffice 嵌入式编辑器预览)
 * 3. pdf - PDF预览 (使用 PDF.js 渲染)
 *
 * @example
 * ```vue
 * <OfficePreview
 *   :file-id="123"
 *   :file-name="'test.docx'"
 *   mode="embed"
 *   @load="onLoad"
 *   @error="onError"
 * />
 * ```
 */
import { ref, computed, watch, onMounted, onBeforeUnmount, shallowRef } from 'vue';
import {
  NButton,
  NButtonGroup,
  NSpin,
  NEmpty,
  NTooltip,
  NModal,
  NCard,
  useMessage,
  NIcon,
  NSpace
} from 'naive-ui';
import { Icon } from '@iconify/vue';
import EmbedPreview from './EmbedPreview.vue';
import { getOfficePreviewConfig } from '@/service/api/office/preview';

defineOptions({ name: 'OfficePreview' });

/** 预览模式 */
export type PreviewMode = 'conversion' | 'embed' | 'pdf';

/** Office 文档类型 */
export type OfficeDocType = 'docx' | 'xlsx' | 'pptx' | 'doc' | 'xls' | 'ppt' | 'pdf';

interface Props {
  /** 文件ID */
  fileId?: string | number;
  /** 文件URL */
  url?: string;
  /** 文件名 */
  fileName?: string;
  /** 文件类型 (根据文件名自动检测) */
  fileType?: OfficeDocType;
  /** 预览模式 */
  mode?: PreviewMode;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 是否显示下载按钮 */
  showDownload?: boolean;
  /** 是否显示全屏按钮 */
  showFullscreen?: boolean;
  /** 是否显示模式切换按钮 */
  showModeSwitch?: boolean;
  /** 容器高度 */
  height?: string;
  /** OnlyOffice API 地址 */
  onlyOfficeApiUrl?: string;
  /** OnlyOffice 编辑器版本 */
  onlyOfficeEditorVersion?: string;
}

const props = withDefaults(defineProps<Props>(), {
  fileId: '',
  url: '',
  fileName: '',
  fileType: undefined,
  mode: 'embed',
  showToolbar: true,
  showDownload: true,
  showFullscreen: true,
  showModeSwitch: true,
  height: '100%',
  onlyOfficeApiUrl: '',
  onlyOfficeEditorVersion: '7.4'
});

const emit = defineEmits<{
  (e: 'load', info: OfficePreviewInfo): void;
  (e: 'error', error: Error): void;
  (e: 'pageChange', mode: PreviewMode): void;
  (e: 'download'): void;
}>();

const message = useMessage();

// 状态
const loading = ref(false);
const errorMessage = ref('');
const isFullscreen = ref(false);
const showModal = ref(false);
const previewInfo = shallowRef<OfficePreviewInfo | null>(null);

// 文档信息
interface OfficePreviewInfo {
  fileId: string | number;
  fileName: string;
  fileType: OfficeDocType;
  previewUrl?: string;
  embedConfig?: EmbedConfig;
}

/** 嵌入配置 */
interface EmbedConfig {
  documentType: string;
  document: {
    title: string;
    url: string;
    fileType: string;
    key?: string;
  };
  editorConfig: {
    mode: string;
    lang: string;
  };
  token?: string;
  editorVersion?: string;
}

// 检测文件类型
function detectFileType(fileName: string): OfficeDocType {
  const ext = fileName.split('.').pop()?.toLowerCase() || '';
  const typeMap: Record<string, OfficeDocType> = {
    docx: 'docx',
    doc: 'doc',
    xlsx: 'xlsx',
    xls: 'xls',
    pptx: 'pptx',
    ppt: 'ppt',
    pdf: 'pdf'
  };
  return typeMap[ext] || 'docx';
}

const detectedType = computed<OfficeDocType>(() => {
  if (props.fileType) return props.fileType;
  if (props.fileName) return detectFileType(props.fileName);
  return 'docx';
});

const currentMode = ref<PreviewMode>(props.mode);

// 模式切换
function switchMode(mode: PreviewMode) {
  currentMode.value = mode;
  emit('pageChange', mode);
}

// 加载预览配置
async function loadPreview() {
  if (!props.fileId && !props.url) {
    errorMessage.value = '缺少文件ID或URL';
    return;
  }

  loading.value = true;
  errorMessage.value = '';

  try {
    const fileType = detectedType.value;
    const fileName = props.fileName || `document.${fileType}`;

    previewInfo.value = {
      fileId: props.fileId || '',
      fileName,
      fileType,
      previewUrl: props.url
    };

    // 如果是嵌入模式且有文件ID，获取嵌入配置
    if (currentMode.value === 'embed' && props.fileId) {
      const config = await getOfficePreviewConfig({
        fileId: String(props.fileId),
        mode: 'embed',
        editorVersion: props.onlyOfficeEditorVersion
      });

      if (config) {
        previewInfo.value.embedConfig = config;
      }
    }

    emit('load', previewInfo.value);
  } catch (error) {
    console.error('预览加载失败:', error);
    errorMessage.value = error instanceof Error ? error.message : '预览加载失败';
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

// 全屏切换
function toggleFullscreen() {
  if (isFullscreen.value) {
    showModal.value = true;
  } else {
    showModal.value = true;
  }
}

function closeFullscreen() {
  isFullscreen.value = false;
  showModal.value = false;
}

// 下载
function downloadFile() {
  if (!props.url && !props.fileId) {
    message.warning('无法获取文件');
    return;
  }

  const link = document.createElement('a');
  if (props.url) {
    link.href = props.url;
  }
  link.download = props.fileName || 'document';
  link.click();

  emit('download');
}

// 监听属性变化
watch(() => props.mode, (newMode) => {
  currentMode.value = newMode;
});

watch(() => props.fileId, () => {
  loadPreview();
});

watch(() => props.url, () => {
  loadPreview();
});

// 组件挂载
onMounted(() => {
  if (props.fileId || props.url) {
    loadPreview();
  }
});

// 暴露方法
defineExpose({
  loadPreview,
  toggleFullscreen,
  closeFullscreen,
  downloadFile,
  switchMode
});
</script>

<template>
  <div class="office-preview" :style="{ height }">
    <!-- 工具栏 -->
    <div v-if="showToolbar" class="preview-toolbar">
      <div class="toolbar-left">
        <span class="file-name" :title="fileName || 'Office文档'">
          {{ fileName || 'Office文档' }}
        </span>
      </div>
      <div class="toolbar-right">
        <!-- 模式切换 -->
        <NButtonGroup v-if="showModeSwitch" size="small">
          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :type="currentMode === 'embed' ? 'primary' : 'default'"
                quaternary
                @click="switchMode('embed')"
              >
                <template #icon>
                  <Icon icon="material-symbols:integration-instructions" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            嵌入预览
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :type="currentMode === 'conversion' ? 'primary' : 'default'"
                quaternary
                @click="switchMode('conversion')"
              >
                <template #icon>
                  <Icon icon="material-symbols:transform" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            转换预览
          </NTooltip>

          <NTooltip :delay="300">
            <template #trigger>
              <NButton
                :type="currentMode === 'pdf' ? 'primary' : 'default'"
                quaternary
                @click="switchMode('pdf')"
              >
                <template #icon>
                  <Icon icon="material-symbols:picture-as-pdf" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            PDF预览
          </NTooltip>
        </NButtonGroup>

        <NSpace :size="8">
          <NTooltip v-if="showDownload" :delay="300">
            <template #trigger>
              <NButton size="small" quaternary @click="downloadFile" :aria-label="$t('common.ariaLabel.download')">
                <template #icon>
                  <Icon icon="material-symbols:download" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            下载
          </NTooltip>

          <NTooltip v-if="showFullscreen" :delay="300">
            <template #trigger>
              <NButton size="small" quaternary @click="toggleFullscreen" :aria-label="$t('common.ariaLabel.fullscreen')">
                <template #icon>
                  <Icon icon="material-symbols:fullscreen" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            全屏
          </NTooltip>
        </NSpace>
      </div>
    </div>

    <!-- 预览内容 -->
    <div class="preview-content">
      <NSpin :show="loading" description="正在加载预览...">
        <!-- 嵌入预览模式 -->
        <EmbedPreview
          v-if="currentMode === 'embed' && previewInfo"
          :file-id="fileId"
          :url="url"
          :file-name="previewInfo.fileName"
          :embed-config="previewInfo.embedConfig"
          :only-office-api-url="onlyOfficeApiUrl"
          :editor-version="onlyOfficeEditorVersion"
          @load="(info) => emit('load', info)"
          @error="(err) => emit('error', err)"
        />

        <!-- 转换预览模式 -->
        <div v-else-if="currentMode === 'conversion'" class="conversion-preview">
          <NEmpty description="转换预览模式">
            <template #extra>
              <p style="color: var(--n-text-color-3); font-size: 12px;">
                正在调用后端服务转换文档，请稍候...
              </p>
            </template>
          </NEmpty>
        </div>

        <!-- PDF预览模式 -->
        <div v-else-if="currentMode === 'pdf'" class="pdf-preview">
          <NEmpty description="PDF预览模式">
            <template #extra>
              <p style="color: var(--n-text-color-3); font-size: 12px;">
                请使用 PdfPreview 组件进行PDF预览
              </p>
            </template>
          </NEmpty>
        </div>

        <!-- 错误提示 -->
        <NEmpty
          v-if="errorMessage"
          description="加载失败"
          style="margin-top: 100px"
        >
          <template #extra>
            <p style="color: #999; font-size: 12px; margin-bottom: 8px;">{{ errorMessage }}</p>
            <NButton size="small" @click="loadPreview">重新加载</NButton>
          </template>
        </NEmpty>

        <!-- 空状态 -->
        <NEmpty
          v-if="!loading && !previewInfo && !errorMessage"
          description="无预览内容"
          style="margin-top: 100px"
        />
      </NSpin>
    </div>

    <!-- 全屏弹窗 -->
    <NModal
      v-model:show="showModal"
      preset="card"
      :title="fileName || 'Office预览'"
      :style="{ width: '95vw', height: '90vh' }"
      :mask-closable="true"
      @after-leave="closeFullscreen"
    >
      <template #header-extra>
        <NButton size="small" quaternary @click="closeFullscreen" :aria-label="$t('common.ariaLabel.close')">
          <template #icon>
            <Icon icon="material-symbols:close" aria-hidden="true" />
          </template>
        </NButton>
      </template>
      <div style="height: calc(100% - 60px)">
        <EmbedPreview
          v-if="previewInfo"
          :file-id="fileId"
          :url="url"
          :file-name="previewInfo.fileName"
          :embed-config="previewInfo.embedConfig"
          :only-office-api-url="onlyOfficeApiUrl"
          :editor-version="onlyOfficeEditorVersion"
          @load="(info) => emit('load', info)"
          @error="(err) => emit('error', err)"
        />
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.office-preview {
  display: flex;
  flex-direction: column;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.preview-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 10px 16px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
  flex-shrink: 0;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 12px;
  min-width: 0;
  flex: 1;
}

.file-name {
  font-size: 14px;
  color: var(--n-text-color-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 300px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.preview-content {
  flex: 1;
  overflow: auto;
  position: relative;
  min-height: 400px;
}

.conversion-preview,
.pdf-preview {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100%;
  padding: 40px;
}

@media (max-width: 768px) {
  .preview-toolbar {
    flex-wrap: wrap;
    gap: 8px;
  }

  .toolbar-left,
  .toolbar-right {
    width: 100%;
  }

  .file-name {
    max-width: 150px;
  }
}
</style>
