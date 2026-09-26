/** * WordViewer - Word文档预览组件 */
<script setup lang="ts">
import { onMounted, ref, watch } from 'vue';
import { NButton, NEmpty, NScrollbar, NSpin, NTooltip, useMessage } from 'naive-ui';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = withDefaults(defineProps<Props>(), {
  url: '',
  fileName: 'document.docx',
  showDownload: true
});

const emit = defineEmits<{
  (e: 'load', html: string): void;
  (e: 'error', error: Error): void;
}>();

defineOptions({ name: 'WordViewer' });

interface Props {
  url?: string;
  data?: ArrayBuffer;
  fileName?: string;
  showDownload?: boolean;
}

const message = useMessage();

const loading = ref(false);
const htmlContent = ref('');
const errorMessage = ref('');

async function loadWord() {
  if (!props.url && !props.data) return;

  loading.value = true;
  errorMessage.value = '';

  try {
    let arrayBuffer: ArrayBuffer;

    if (props.data) {
      arrayBuffer = props.data;
    } else {
      const response = await fetch(props.url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      arrayBuffer = await response.arrayBuffer();
    }

    // 动态导入 mammoth
    const mammoth = await import('mammoth');
    const result = await mammoth.convertToHtml(
      { arrayBuffer },
      {
        styleMap: [
          "p[style-name='Heading 1'] => h1:fresh",
          "p[style-name='Heading 2'] => h2:fresh",
          "p[style-name='Heading 3'] => h3:fresh",
          'b => strong',
          'i => em',
          'u => u'
        ]
      }
    );

    if (result.messages && result.messages.length > 0) {
      console.warn('Word转换警告:', result.messages);
    }

    htmlContent.value = result.value;
    emit('load', result.value);
  } catch (error) {
    console.error('Word 文件加载失败:', error);
    errorMessage.value = error instanceof Error ? error.message : 'Word 文件加载失败';
    message.error('Word 文件加载失败，请确保文件格式正确');
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

function downloadWord() {
  if (!props.url) return;
  const link = document.createElement('a');
  link.href = props.url;
  link.download = props.fileName || 'document.docx';
  link.click();
}

defineExpose({ loadWord, downloadWord });

watch(() => props.url, loadWord);
watch(() => props.data, loadWord);

onMounted(() => {
  if (props.url || props.data) loadWord();
});
</script>

<template>
  <div class="word-viewer">
    <div class="viewer-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">Word 文档预览</span>
      </div>
      <div class="toolbar-right">
        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.download')" @click="downloadWord">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载文档
        </NTooltip>
      </div>
    </div>

    <div class="viewer-container">
      <NSpin :show="loading" description="正在加载 Word 文档...">
        <NScrollbar v-if="htmlContent && !loading" class="word-scroll">
          <!-- 文档由用户上传，转换结果不可信，渲染前消毒 -->
          <div class="word-content" v-html="sanitizeRichTextHtml(htmlContent)"></div>
        </NScrollbar>

        <NEmpty
          v-if="!loading && !htmlContent && !errorMessage"
          description="暂无 Word 文档"
          style="margin-top: 100px"
        />

        <NEmpty v-if="!loading && errorMessage" description="Word 文档加载失败" style="margin-top: 100px">
          <template #extra>
            <NButton size="small" @click="loadWord">重新加载</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.word-viewer {
  display: flex;
  flex-direction: column;
  height: 100%;
  background: var(--n-color);
  border: 1px solid var(--n-border-color);
  border-radius: 6px;
  overflow: hidden;
}

.viewer-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 8px 12px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
}

.toolbar-left,
.toolbar-right {
  display: flex;
  align-items: center;
  gap: 8px;
}

.toolbar-title {
  font-size: 13px;
  font-weight: 500;
  color: var(--n-text-color-1);
}

.viewer-container {
  flex: 1;
  overflow: hidden;
  background: #f5f5f5;
  padding: 20px;
}

.word-scroll {
  height: 100%;
  background: white;
  border-radius: 4px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.word-content {
  padding: 32px 48px;
  font-family:
    'Microsoft YaHei',
    'PingFang SC',
    -apple-system,
    sans-serif;
  font-size: 14px;
  line-height: 1.8;
  color: #333;
  max-width: 900px;
  margin: 0 auto;
}

.word-content :deep(h1) {
  font-size: 24px;
  font-weight: 600;
  margin: 24px 0 16px;
  color: #1a1a1a;
  border-bottom: 2px solid #e5e5e5;
  padding-bottom: 8px;
}

.word-content :deep(h2) {
  font-size: 20px;
  font-weight: 600;
  margin: 20px 0 12px;
  color: #1a1a1a;
}

.word-content :deep(h3) {
  font-size: 16px;
  font-weight: 600;
  margin: 16px 0 8px;
  color: #333;
}

.word-content :deep(p) {
  margin: 8px 0;
  text-indent: 2em;
}

.word-content :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 16px 0;
}

.word-content :deep(table td),
.word-content :deep(table th) {
  border: 1px solid #ddd;
  padding: 8px 12px;
}

.word-content :deep(table th) {
  background: #f5f5f5;
  font-weight: 600;
}

.word-content :deep(img) {
  max-width: 100%;
  height: auto;
}
</style>
