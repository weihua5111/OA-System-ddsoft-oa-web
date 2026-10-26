<script setup lang="ts">
/**
 * EmbedPreview - 嵌入预览组件
 *
 * 通过 OnlyOffice/EuroOffice 嵌入式编辑器预览 Office 文档。
 *
 * @example
 * ```vue
 * <EmbedPreview
 *   :file-id="123"
 *   :file-name="'test.docx'"
 *   :embed-config="embedConfig"
 *   @load="onLoad"
 *   @error="onError"
 * />
 * ```
 */
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue';
import { NButton, NEmpty, NModal, NSpin, NTooltip, useMessage } from 'naive-ui';
import { Icon } from '@iconify/vue';
import { getOfficePreviewConfig } from '@/service/api/office/preview';
import { getOnlyOfficeSdkPath } from '@/components/file-viewer/office-sdk';

const props = withDefaults(defineProps<Props>(), {
  fileId: '',
  url: '',
  fileName: '',
  embedConfig: undefined,
  onlyOfficeApiUrl: '',
  editorVersion: '7.4',
  showToolbar: true,
  showDownload: true
});

const emit = defineEmits<{
  (e: 'load', info: { fileId: string | number; fileName: string }): void;
  (e: 'error', error: Error): void;
  (e: 'download'): void;
}>();

defineOptions({ name: 'EmbedPreview' });

interface Props {
  /** 文件ID */
  fileId?: string | number;
  /** 文件URL */
  url?: string;
  /** 文件名 */
  fileName?: string;
  /** 嵌入配置 (从后端获取) */
  embedConfig?: EmbedConfig;
  /** OnlyOffice API 地址 */
  onlyOfficeApiUrl?: string;
  /** 编辑器版本 */
  editorVersion?: string;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 是否显示下载按钮 */
  showDownload?: boolean;
}

const message = useMessage();

// 状态
const loading = ref(false);
const errorMessage = ref('');
const showModal = ref(false);
const isEditorReady = ref(false);
const isFullscreen = ref(false);
const editorContainerRef = ref<HTMLDivElement | null>(null);

// 编辑器实例
let editorInstance: any = null;
let docsAPI: any = null;

// OnlyOffice SDK 加载状态
const isScriptLoaded = ref(false);
const scriptLoadError = ref(false);

/**
 * 嵌入配置
 *
 * 20261025-chenweihua：字段改为可选。
 * 【为什么】之前这里写的是全必填，但实际来源是后端 /fe/file/office/open，
 *   字段缺失是常态（比如 view 模式没有 documentType），
 *   写成必填会导致后端返回的 OfficeEditorConfig 赋不进来（TS2322）。
 *   可选之后与 @/service/api/office/preview 的 OfficeEditorConfig 对齐。
 */
interface EmbedConfig {
  documentType?: string;
  document?: {
    title?: string;
    url?: string;
    fileType?: string;
    key?: string;
  };
  editorConfig?: {
    mode?: string;
    lang?: string;
    /** DS 的自定义配置（chat / review 等开关都挂在这下面） */
    customization?: Record<string, unknown>;
  };
  token?: string;
  editorVersion?: string;
}

// 计算文档类型
function getDocumentType(fileType: string): string {
  const docTypes: Record<string, string> = {
    docx: 'word',
    doc: 'word',
    xlsx: 'cell',
    xls: 'cell',
    pptx: 'slide',
    ppt: 'slide',
    pdf: 'pdf'
  };
  return docTypes[fileType?.toLowerCase()] || 'word';
}

// 获取 OnlyOffice API 地址
// 20261026-chenweihua：默认改用共享的 SDK 地址解析（VITE_ONLYOFFICE_SDK_PATH / VITE_ONLYOFFICE_URL）。
// 【为什么不再默认 /onlyofficeds/】DS 会对编辑器页面 302 到它自己的源，
// 走同源代理时编辑器 iframe 的 postMessage 会因 origin 对不上被全部丢弃
// （表现为「一直转圈、无报错」）。详见 src/components/file-viewer/office-sdk.ts 顶部说明。
function getOnlyOfficeApiUrl(): string {
  if (props.onlyOfficeApiUrl) {
    return props.onlyOfficeApiUrl;
  }
  return getOnlyOfficeSdkPath();
}

// 加载 OnlyOffice SDK
async function loadOnlyOfficeSDK(apiUrl: string): Promise<void> {
  if (isScriptLoaded.value || scriptLoadError.value) {
    return;
  }

  return new Promise((resolve, reject) => {
    // 检查是否已加载
    if ((window as any).DocsAPI) {
      isScriptLoaded.value = true;
      resolve();
      return;
    }

    const script = document.createElement('script');
    script.src = `${apiUrl}web-apps/apps/api/documents/api.js`;
    script.async = true;

    script.onload = () => {
      isScriptLoaded.value = true;
      resolve();
    };

    script.onerror = () => {
      scriptLoadError.value = true;
      reject(new Error('OnlyOffice SDK 加载失败'));
    };

    document.head.appendChild(script);
  });
}

// 初始化编辑器
async function initEditor() {
  const config = props.embedConfig;

  if (!config && !props.fileId) {
    errorMessage.value = '缺少嵌入配置或文件ID';
    return;
  }

  loading.value = true;
  errorMessage.value = '';

  try {
    const apiUrl = getOnlyOfficeApiUrl();

    // 加载 SDK
    await loadOnlyOfficeSDK(apiUrl);

    await nextTick();

    if (!editorContainerRef.value) {
      throw new Error('编辑器容器未找到');
    }

    // 获取配置
    let editorConfig = config;

    if (!editorConfig && props.fileId) {
      const result = await getOfficePreviewConfig({
        fileId: String(props.fileId),
        mode: 'embed',
        editorVersion: props.editorVersion
      });
      editorConfig = result;
    }

    if (!editorConfig) {
      throw new Error('无法获取编辑器配置');
    }

    // 创建编辑器
    const docsAPIConstructor = (window as any).DocsAPI.DocEditor;
    if (!docsAPIConstructor) {
      throw new Error('OnlyOffice API 未正确加载');
    }

    docsAPI = docsAPIConstructor;

    editorInstance = new docsAPIConstructor(editorContainerRef.value, {
      ...editorConfig,
      editorConfig: {
        ...editorConfig.editorConfig,
        mode: 'view', // 只读模式
        callbackUrl: undefined, // 禁用回调
        customization: {
          ...editorConfig.editorConfig?.customization,
          autosave: false,
          forcesave: false,
          chat: false,
          comment: false,
          review: false,
          trackChanges: false
        }
      },
      events: {
        onDocumentReady: () => {
          isEditorReady.value = true;
          emit('load', {
            fileId: props.fileId,
            fileName: props.fileName
          });
        },
        onError: (error: any) => {
          console.error('OnlyOffice 错误:', error);
          message.error('编辑器发生错误');
          emit('error', new Error(error));
        }
      }
    });
  } catch (error) {
    console.error('编辑器初始化失败:', error);
    errorMessage.value = error instanceof Error ? error.message : '编辑器初始化失败';
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

// 销毁编辑器
function destroyEditor() {
  if (editorInstance) {
    try {
      editorInstance.destroy();
    } catch (e) {
      console.warn('编辑器销毁失败', e);
    }
    editorInstance = null;
    docsAPI = null;
    isEditorReady.value = false;
  }
}

// 下载文件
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

// 全屏模式
function openFullscreen() {
  showModal.value = true;
  isFullscreen.value = true;
}

function closeFullscreen() {
  showModal.value = false;
  isFullscreen.value = false;
}

// 刷新编辑器
function refreshEditor() {
  destroyEditor();
  nextTick(() => {
    initEditor();
  });
}

// 监听属性变化
watch(
  () => props.fileId,
  () => {
    destroyEditor();
    initEditor();
  }
);

watch(
  () => props.embedConfig,
  () => {
    destroyEditor();
    initEditor();
  }
);

// 组件挂载
onMounted(() => {
  initEditor();
});

// 组件卸载
onBeforeUnmount(() => {
  destroyEditor();
});

// 暴露方法
defineExpose({
  refreshEditor,
  openFullscreen,
  closeFullscreen,
  downloadFile
});
</script>

<template>
  <div class="embed-preview">
    <!-- 工具栏 -->
    <div v-if="showToolbar" class="embed-toolbar">
      <div class="toolbar-left">
        <span class="file-name" :title="fileName">
          {{ fileName || 'Office文档' }}
        </span>
        <span v-if="isEditorReady" class="ready-badge">已加载</span>
      </div>
      <div class="toolbar-right">
        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.download')" @click="downloadFile">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载
        </NTooltip>

        <NTooltip :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.refresh')" @click="refreshEditor">
              <template #icon>
                <Icon icon="material-symbols:refresh" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          刷新
        </NTooltip>

        <NTooltip :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.fullscreen')" @click="openFullscreen">
              <template #icon>
                <Icon icon="material-symbols:fullscreen" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          全屏
        </NTooltip>
      </div>
    </div>

    <!-- 编辑器容器 -->
    <div class="embed-container">
      <NSpin :show="loading" description="正在加载编辑器...">
        <!-- OnlyOffice 编辑器容器 -->
        <div ref="editorContainerRef" class="editor-wrapper" />

        <!-- 错误提示 -->
        <NEmpty v-if="errorMessage && !loading" description="编辑器加载失败" style="margin-top: 60px">
          <template #extra>
            <p style="color: #999; font-size: 12px; margin-bottom: 8px">{{ errorMessage }}</p>
            <NButton size="small" @click="refreshEditor">重新加载</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>

    <!-- 全屏模式对话框 -->
    <NModal
      v-model:show="showModal"
      preset="card"
      :title="fileName || 'Office预览'"
      :style="{ width: '98vw', height: '95vh' }"
      :mask-closable="true"
      @after-leave="closeFullscreen"
    >
      <template #header-extra>
        <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.close')" @click="closeFullscreen">
          <template #icon>
            <Icon icon="material-symbols:close" aria-hidden="true" />
          </template>
        </NButton>
      </template>
      <div style="height: calc(100% - 60px)">
        <div ref="editorContainerRef" class="editor-wrapper-fullscreen" />
      </div>
    </NModal>
  </div>
</template>

<style scoped>
.embed-preview {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

.embed-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
  flex-shrink: 0;
}

.toolbar-left {
  display: flex;
  align-items: center;
  gap: 8px;
}

.file-name {
  font-size: 13px;
  color: var(--n-text-color-1);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  max-width: 200px;
}

.ready-badge {
  font-size: 11px;
  padding: 2px 6px;
  background: #52c41a;
  color: white;
  border-radius: 4px;
}

.toolbar-right {
  display: flex;
  align-items: center;
  gap: 4px;
}

.embed-container {
  flex: 1;
  position: relative;
  overflow: hidden;
  background: #f5f5f5;
}

.editor-wrapper {
  width: 100%;
  height: 100%;
  min-height: 500px;
}

.editor-wrapper-fullscreen {
  width: 100%;
  height: 100%;
}

@media (max-width: 768px) {
  .embed-toolbar {
    flex-wrap: wrap;
    gap: 8px;
  }

  .file-name {
    max-width: 120px;
  }
}
</style>
