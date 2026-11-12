/** * 富文本编辑器弹窗组件 * 功能：用于编辑问卷选项的富文本内容（图片、视频等） * @author chenweihua * @description
参考j前端 ueditorModal.vue 实现，提供富文本编辑能力 */
<script setup lang="ts">
/**
 * 富文本编辑器弹窗
 * @description 支持文本、图片、视频等富文本内容的编辑
 */
import { ref, watch } from 'vue';
import { NButton, NModal, NUpload, useMessage } from 'naive-ui';
import type { UploadFileInfo } from 'naive-ui';
import { uploadFile } from '@/service/api/system/oss';
import { getAuthorization } from '@/service/request/shared';
import { sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = withDefaults(defineProps<Props>(), {
  show: false,
  initialContent: ''
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  (e: 'update:show', value: boolean): void;
  (e: 'confirm', content: string): void;
  (e: 'cancel'): void;
}>();

defineOptions({ name: 'UeditorModal' });

const message = useMessage();

/**
 * Props 定义
 */
interface Props {
  /** 是否显示弹窗 */
  show: boolean;
  /** 初始内容 */
  initialContent?: string;
}

/**
 * 编辑器内容
 */
const content = ref(props.initialContent);

/**
 * 编辑器引用
 */
const editorRef = ref<HTMLDivElement | null>(null);

/**
 * 是否启用编辑
 */
const isEditable = ref(true);

/**
 * 文件上传配置
 */
const uploadHeaders = {
  Authorization: getAuthorization() || ''
};

/**
 * 上传配置
 */
const uploadAction = '/api/system/oss/upload';

/**
 * 处理弹窗显示变化
 */
watch(
  () => props.show,
  newVal => {
    if (newVal) {
      content.value = props.initialContent;
    }
  }
);

/**
 * 处理弹窗关闭
 */
function handleClose() {
  emit('update:show', false);
  emit('cancel');
}

/**
 * 确认提交
 */
function handleConfirm() {
  const editorContent = editorRef.value?.innerHTML || content.value;
  emit('confirm', editorContent);
  emit('update:show', false);
}

/**
 * 富文本工具栏按钮点击
 */
function execCommand(command: string, value?: string) {
  document.execCommand(command, false, value);
  if (editorRef.value) {
    content.value = editorRef.value.innerHTML;
  }
}

/**
 * 插入图片
 */
function handleImageUpload({ file }: { file: UploadFileInfo }) {
  if (file.file) {
    const formData = new FormData();
    formData.append('file', file.file);

    uploadFile(formData)
      .then((res: any) => {
        if (res) {
          const imgUrl = res.url || res.data?.url;
          if (imgUrl) {
            execCommand('insertImage', imgUrl);
            message.success('图片上传成功');
          }
        }
      })
      .catch(() => {
        message.error('图片上传失败');
      });
  }
  return false;
}

/**
 * 插入视频
 */
function handleVideoUpload({ file }: { file: UploadFileInfo }) {
  if (file.file) {
    const formData = new FormData();
    formData.append('file', file.file);

    uploadFile(formData)
      .then((res: any) => {
        if (res) {
          const videoUrl = res.url || res.data?.url;
          if (videoUrl) {
            const videoHtml = `<video src="${videoUrl}" controls style="max-width: 100%; height: auto;"></video>`;
            execCommand('insertHTML', videoHtml);
            message.success('视频上传成功');
          }
        }
      })
      .catch(() => {
        message.error('视频上传失败');
      });
  }
  return false;
}

/**
 * 编辑器内容变化
 */
function handleInput() {
  if (editorRef.value) {
    content.value = editorRef.value.innerHTML;
  }
}

/**
 * 获取纯文本内容
 */
function getPlainText(): string {
  return content.value.replace(/<[^>]*>/g, '').trim();
}
</script>

<template>
  <NModal
    :show="show"
    :mask-closable="false"
    preset="dialog"
    title="富文本编辑"
    style="width: 800px; max-width: 90%"
    positive-text="确认"
    negative-text="取消"
    @update:show="val => emit('update:show', val)"
    @positive-click="handleConfirm"
    @negative-click="handleClose"
  >
    <div class="ueditor-container">
      <!-- 工具栏 -->
      <div class="editor-toolbar">
        <div class="toolbar-group">
          <NButton size="small" @click="execCommand('bold')">
            <template #icon>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 4h8a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
                <path d="M6 12h9a4 4 0 0 1 4 4 4 4 0 0 1-4 4H6z" />
              </svg>
            </template>
          </NButton>
          <NButton size="small" @click="execCommand('italic')">
            <template #icon>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="19" y1="4" x2="10" y2="4" />
                <line x1="14" y1="20" x2="5" y2="20" />
                <line x1="15" y1="4" x2="9" y2="20" />
              </svg>
            </template>
          </NButton>
          <NButton size="small" @click="execCommand('underline')">
            <template #icon>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M6 4v6a6 6 0 0 0 12 0V4" />
                <line x1="4" y1="20" x2="20" y2="20" />
              </svg>
            </template>
          </NButton>
        </div>

        <div class="toolbar-divider"></div>

        <div class="toolbar-group">
          <NButton size="small" @click="execCommand('insertUnorderedList')">
            <template #icon>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="8" y1="6" x2="21" y2="6" />
                <line x1="8" y1="12" x2="21" y2="12" />
                <line x1="8" y1="18" x2="21" y2="18" />
                <circle cx="4" cy="6" r="1" fill="currentColor" />
                <circle cx="4" cy="12" r="1" fill="currentColor" />
                <circle cx="4" cy="18" r="1" fill="currentColor" />
              </svg>
            </template>
          </NButton>
          <NButton size="small" @click="execCommand('insertOrderedList')">
            <template #icon>
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <line x1="10" y1="6" x2="21" y2="6" />
                <line x1="10" y1="12" x2="21" y2="12" />
                <line x1="10" y1="18" x2="21" y2="18" />
                <text x="3" y="8" font-size="8" fill="currentColor">1</text>
                <text x="3" y="14" font-size="8" fill="currentColor">2</text>
                <text x="3" y="20" font-size="8" fill="currentColor">3</text>
              </svg>
            </template>
          </NButton>
        </div>

        <div class="toolbar-divider"></div>

        <div class="toolbar-group">
          <NUpload
            :action="uploadAction"
            :headers="uploadHeaders"
            :show-file-list="false"
            accept="image/*"
            :before-upload="handleImageUpload"
          >
            <NButton size="small">
              <template #icon>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
              </template>
              图片
            </NButton>
          </NUpload>
          <NUpload
            :action="uploadAction"
            :headers="uploadHeaders"
            :show-file-list="false"
            accept="video/*"
            :before-upload="handleVideoUpload"
          >
            <NButton size="small">
              <template #icon>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                  <polygon points="23 7 16 12 23 17 23 7" />
                  <rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                </svg>
              </template>
              视频
            </NButton>
          </NUpload>
        </div>

        <div class="toolbar-divider"></div>

        <div class="toolbar-group">
          <NButton size="small" @click="execCommand('removeFormat')">清除格式</NButton>
        </div>
      </div>

      <!-- 编辑器内容区 -->
      <!--
 20261112-chenweihua：初始内容来自 props.initialContent，是他人创建、后端原样返回的问卷 HTML，
           打开弹窗即渲染，裸 v-html 构成存储型 XSS，必须先过消毒器；
           此前「自身正在编辑的输入、不消毒」的结论对初始内容不成立。
           用块级 disable 是因为 v-html 在多行标签的中部，next-line 指令够不到那一行。 
-->
      <!-- eslint-disable vue/no-v-html, v-html-sanitize/require-sanitized-v-html -->
      <div
        ref="editorRef"
        class="editor-content"
        :contenteditable="isEditable"
        @input="handleInput"
        v-html="sanitizeRichTextHtml(content)"
      ></div>
      <!-- eslint-enable vue/no-v-html, v-html-sanitize/require-sanitized-v-html -->

      <!-- 底部提示 -->
      <div class="editor-footer">
        <span class="tip">支持富文本编辑：加粗、斜体、图片、视频等</span>
      </div>
    </div>
  </NModal>
</template>

<style scoped>
.ueditor-container {
  border: 1px solid var(--n-border-color);
  border-radius: 8px;
  overflow: hidden;
}

/* 工具栏 */
.editor-toolbar {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 12px;
  background: var(--n-color);
  border-bottom: 1px solid var(--n-border-color);
  flex-wrap: wrap;
}

.toolbar-group {
  display: flex;
  gap: 4px;
}

.toolbar-divider {
  width: 1px;
  height: 20px;
  background: var(--n-border-color);
  margin: 0 4px;
}

/* 编辑器内容 */
.editor-content {
  min-height: 200px;
  max-height: 400px;
  padding: 16px;
  overflow-y: auto;
  background: rgb(var(--container-bg-color));
  outline: none;
  line-height: 1.6;
  font-size: 14px;
}

.editor-content:focus {
  box-shadow: inset 0 0 0 2px var(--n-primary-color);
}

/* 编辑器内容样式 */
.editor-content :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin: 8px 0;
}

.editor-content :deep(video) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin: 8px 0;
  background: #000;
}

.editor-content :deep(ul),
.editor-content :deep(ol) {
  padding-left: 24px;
  margin: 8px 0;
}

.editor-content :deep(li) {
  margin: 4px 0;
}

/* 底部提示 */
.editor-footer {
  padding: 8px 12px;
  background: var(--n-color);
  border-top: 1px solid var(--n-border-color);
}

.tip {
  font-size: 12px;
  color: var(--n-text-color-3);
}

/* 滚动条样式 */
.editor-content::-webkit-scrollbar {
  width: 6px;
}

.editor-content::-webkit-scrollbar-track {
  background: #f1f1f1;
}

.editor-content::-webkit-scrollbar-thumb {
  background: #c1c1c1;
  border-radius: 3px;
}

.editor-content::-webkit-scrollbar-thumb:hover {
  background: #a8a8a8;
}
</style>
