/** * TextViewer - 文本和Markdown预览组件 */
<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';
import { NButton, NEmpty, NScrollbar, NSpin, NTooltip, useMessage } from 'naive-ui';
import hljs from 'highlight.js';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = withDefaults(defineProps<Props>(), {
  url: '',
  fileName: 'document.txt',
  fileType: 'txt',
  showDownload: true
});

const emit = defineEmits<{
  (e: 'load', content: string): void;
  (e: 'error', error: Error): void;
}>();

defineOptions({ name: 'TextViewer' });

interface Props {
  url?: string;
  data?: ArrayBuffer;
  fileName?: string;
  fileType?: 'txt' | 'md';
  showDownload?: boolean;
}

const message = useMessage();

const loading = ref(false);
const rawContent = ref('');
const errorMessage = ref('');

const isMarkdown = computed(() => props.fileType === 'md');

// 简单的Markdown渲染函数
function renderMarkdown(text: string): string {
  if (!text) return '';

  let html = text
    // 转义 HTML
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    // 代码块
    .replace(/```(\w+)?\n([\s\S]*?)```/g, '<pre><code class="language-$1">$2</code></pre>')
    // 行内代码
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    // 标题
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h1>$1</h1>')
    // 粗体和斜体
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/\*([^*]+)\*/g, '<em>$1</em>')
    // 链接
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank">$1</a>')
    // 图片
    .replace(/!\[([^\]]*)\]\(([^)]+)\)/g, '<img src="$2" alt="$1" />')
    // 引用
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    // 无序列表
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    // 有序列表
    .replace(/^\d+\. (.+)$/gm, '<li>$1</li>')
    // 分隔线
    .replace(/^---$/gm, '<hr />')
    // 段落
    .replace(/\n\n/g, '</p><p>')
    // 换行
    .replace(/\n/g, '<br />');

  // 包裹段落
  html = `<p>${html}</p>`;

  // 清理空段落标签
  html = html.replace(/<p><\/p>/g, '');

  return html;
}

const renderedContent = computed(() => {
  if (isMarkdown.value) {
    return renderMarkdown(rawContent.value);
  }
  return rawContent.value;
});

async function loadText() {
  if (!props.url && !props.data) return;

  loading.value = true;
  errorMessage.value = '';

  try {
    let text: string;

    if (props.data) {
      // ArrayBuffer 转字符串
      text = new TextDecoder('utf-8').decode(props.data);
    } else {
      const response = await fetch(props.url);
      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }
      text = await response.text();
    }

    rawContent.value = text;
    emit('load', text);
  } catch (error) {
    console.error('文件加载失败:', error);
    errorMessage.value = error instanceof Error ? error.message : '文件加载失败';
    message.error('文件加载失败');
    emit('error', error as Error);
  } finally {
    loading.value = false;
  }
}

function downloadText() {
  if (!props.url) return;
  const link = document.createElement('a');
  link.href = props.url;
  link.download = props.fileName || 'document.txt';
  link.click();
}

function printDocument() {
  const printWindow = window.open('', '_blank');
  if (printWindow) {
    // txt 原文一律转义后包 <pre> 输出（保格式且不解析 HTML）；
    // md 走 marked 渲染结果，过白名单消毒后再进打印文档
    const bodyHtml = isMarkdown.value
      ? sanitizeRichTextHtml(renderedContent.value)
      : `<pre>${escapeHtml(rawContent.value)}</pre>`;
    printWindow.document.write(`
      <html>
        <head>
          <title>${escapeHtml(props.fileName || 'Text Document')}</title>
          <style>
            body { font-family: 'Microsoft YaHei', monospace; padding: 20px; }
            pre { background: #f5f5f5; padding: 10px; border-radius: 4px; white-space: pre-wrap; }
            code { font-family: 'Consolas', monospace; }
          </style>
        </head>
        <body>${bodyHtml}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }
}

function copyToClipboard() {
  navigator.clipboard
    .writeText(rawContent.value)
    .then(() => {
      message.success('内容已复制到剪贴板');
    })
    .catch(() => {
      message.error('复制失败');
    });
}

defineExpose({ loadText, downloadText, printDocument, copyToClipboard });

watch(() => props.url, loadText);
watch(() => props.data, loadText);

onMounted(() => {
  if (props.url || props.data) loadText();
});
</script>

<template>
  <div class="text-viewer">
    <div class="viewer-toolbar">
      <div class="toolbar-left">
        <span class="toolbar-title">{{ isMarkdown ? 'Markdown 预览' : '文本预览' }}</span>
        <span v-if="fileName" class="file-info">文件: {{ fileName }}</span>
      </div>
      <div class="toolbar-right">
        <NTooltip :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.copy')" @click="copyToClipboard">
              <template #icon>
                <Icon icon="material-symbols:content-copy" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          复制内容
        </NTooltip>
        <NTooltip :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.print')" @click="printDocument">
              <template #icon>
                <Icon icon="material-symbols:print" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          打印
        </NTooltip>
        <NTooltip v-if="showDownload" :delay="300">
          <template #trigger>
            <NButton size="small" quaternary :aria-label="$t('common.ariaLabel.download')" @click="downloadText">
              <template #icon>
                <Icon icon="material-symbols:download" aria-hidden="true" />
              </template>
            </NButton>
          </template>
          下载文件
        </NTooltip>
      </div>
    </div>

    <div class="viewer-container">
      <NSpin :show="loading" :description="isMarkdown ? '正在加载 Markdown...' : '正在加载文本...'">
        <NScrollbar v-if="rawContent && !loading" class="text-scroll">
          <!--
            20261016 安全修复：txt 不再走 v-html。
            此前 isMarkdown ? renderedContent : rawContent 直出，任意上传的 .txt
            （含 <img src=x onerror=...> 即执行）都会被当作 HTML 解析，构成存储型 XSS。
            txt 改为 {{ }} 纯文本插值（.text-content 的 pre-wrap 保留换行格式）；
            md 的渲染结果过白名单消毒后再 v-html。
          -->
          <div v-if="isMarkdown" class="text-content markdown-content" v-html="sanitizeRichTextHtml(renderedContent)"></div>
          <div v-else class="text-content">{{ rawContent }}</div>
        </NScrollbar>

        <NEmpty v-if="!loading && !rawContent && !errorMessage" description="暂无文本内容" style="margin-top: 100px" />

        <NEmpty v-if="!loading && errorMessage" description="文件加载失败" style="margin-top: 100px">
          <template #extra>
            <NButton size="small" @click="loadText">重新加载</NButton>
          </template>
        </NEmpty>
      </NSpin>
    </div>
  </div>
</template>

<style scoped>
.text-viewer {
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

.file-info {
  font-size: 12px;
  color: var(--n-text-color-3);
  margin-left: 12px;
}

.viewer-container {
  flex: 1;
  overflow: hidden;
  background: #f5f5f5;
  padding: 20px;
}

.text-scroll {
  height: 100%;
  background: white;
  border-radius: 4px;
  box-shadow: 0 2px 12px rgba(0, 0, 0, 0.1);
}

.text-content {
  padding: 20px 24px;
  font-family: 'Consolas', 'Monaco', 'Courier New', monospace;
  font-size: 14px;
  line-height: 1.6;
  color: #333;
  white-space: pre-wrap;
  word-break: break-all;
}

.markdown-content {
  font-family:
    'Microsoft YaHei',
    'PingFang SC',
    -apple-system,
    sans-serif;
  white-space: normal;
}

.markdown-content :deep(h1) {
  font-size: 24px;
  font-weight: 600;
  margin: 24px 0 16px;
  color: #1a1a1a;
  border-bottom: 2px solid #e5e5e5;
  padding-bottom: 8px;
}

.markdown-content :deep(h2) {
  font-size: 20px;
  font-weight: 600;
  margin: 20px 0 12px;
  color: #1a1a1a;
}

.markdown-content :deep(h3) {
  font-size: 16px;
  font-weight: 600;
  margin: 16px 0 8px;
  color: #333;
}

.markdown-content :deep(p) {
  margin: 8px 0;
}

.markdown-content :deep(code) {
  background: #f5f5f5;
  padding: 2px 6px;
  border-radius: 3px;
  font-family: 'Consolas', monospace;
  font-size: 13px;
}

.markdown-content :deep(pre) {
  background: #f5f5f5;
  padding: 12px;
  border-radius: 4px;
  overflow-x: auto;
}

.markdown-content :deep(blockquote) {
  border-left: 4px solid #ddd;
  margin: 12px 0;
  padding-left: 16px;
  color: #666;
}

.markdown-content :deep(a) {
  color: #1890ff;
  text-decoration: none;
}

.markdown-content :deep(a:hover) {
  text-decoration: underline;
}

.markdown-content :deep(img) {
  max-width: 100%;
  height: auto;
}

.markdown-content :deep(hr) {
  border: none;
  border-top: 1px solid #e5e5e5;
  margin: 24px 0;
}

.markdown-content :deep(ul),
.markdown-content :deep(ol) {
  margin: 8px 0;
  padding-left: 24px;
}
</style>
