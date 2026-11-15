/** * 自定义编辑区组件 * 功能：提供可编辑的富文本区域，支持文本、图片、视频等内容的编辑 * @author chenweihua *
@description 参考j前端 editDiv.vue 实现，用于问卷选项的编辑 */
<script setup lang="ts">
/**
 * 自定义编辑区
 * @description 可编辑的 div 元素，支持富文本内容的编辑
 */
import { ref, watch } from 'vue';
import { escapeHtml, sanitizeRichTextHtml } from '@/utils/sanitizeHtml';

const props = withDefaults(defineProps<Props>(), {
  editable: true,
  placeholder: '请输入内容...',
  maxLength: 0
});

/**
 * Emits 定义
 */
const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'focus'): void;
  (e: 'blur'): void;
  (e: 'change', value: string): void;
}>();

defineOptions({ name: 'EditDiv' });

/**
 * Props 定义
 */
interface Props {
  /** 绑定的值（HTML 内容） */
  modelValue: string;
  /** 是否可编辑 */
  editable?: boolean;
  /** 占位文本 */
  placeholder?: string;
  /** 最大长度 */
  maxLength?: number;
}

/**
 * 内部 HTML 内容
 */
const innerHtml = ref(props.modelValue);

/**
 * 是否获取焦点
 */
const isLocked = ref(false);

/**
 * 是否为空
 */
const isEmpty = ref(!props.modelValue);

/**
 * 是否获得焦点
 */
const isFocused = ref(false);

/**
 * 处理内容变化
 */
function handleInput(event: Event) {
  const target = event.target as HTMLDivElement;
  const value = target.innerHTML;

  // 检查最大长度
  if (props.maxLength > 0) {
    const plainText = value.replace(/<[^>]*>/g, '');
    if (plainText.length > props.maxLength) {
      target.innerHTML = innerHtml.value;
      return;
    }
  }

  innerHtml.value = value;
  isEmpty.value = !value.replace(/<[^>]*>/g, '').trim();
  emit('update:modelValue', value);
  emit('change', value);
}

/**
 * 获取焦点
 */
function handleFocus() {
  isFocused.value = true;
  isLocked.value = true;
  emit('focus');
}

/**
 * 失去焦点
 */
function handleBlur() {
  isFocused.value = false;
  isLocked.value = false;
  emit('blur');
}

/**
 * 粘贴事件处理（支持富文本粘贴）
 */
function handlePaste(event: ClipboardEvent) {
  event.preventDefault();

  const clipboardData = event.clipboardData;
  if (!clipboardData) return;

  // 获取粘贴的纯文本
  const plainText = clipboardData.getData('text/plain');
  // 获取粘贴的 HTML（如果有）
  const htmlText = clipboardData.getData('text/html');

  // 20261112-chenweihua：剪贴板 HTML 来自外部页面，可携带脚本/事件属性，insertHTML 会原样执行，必须先消毒；
  // 纯文本分支走转义而非消毒，既挡住字面 <img onerror> 被当标签解析，又保留字面标签文本不被剥掉
  const content = htmlText ? sanitizeRichTextHtml(htmlText) : escapeHtml(plainText);

  // 在光标位置插入内容
  document.execCommand('insertHTML', false, content);
}

/**
 * 键盘事件处理
 */
function handleKeydown(event: KeyboardEvent) {
  // 支持回车换行
  if (event.key === 'Enter' && !event.shiftKey) {
    // 在某些情况下允许默认行为
  }

  // ESC 键取消编辑
  if (event.key === 'Escape') {
    (event.target as HTMLDivElement)?.blur();
  }
}

/**
 * 监听外部值变化
 */
watch(
  () => props.modelValue,
  newVal => {
    // 只有在非编辑状态下才更新内容
    if (!isLocked.value || !innerHtml.value) {
      innerHtml.value = newVal;
      isEmpty.value = !newVal?.replace(/<[^>]*>/g, '').trim();
    }
  }
);

/**
 * 获取纯文本内容
 */
function getPlainText(): string {
  return innerHtml.value?.replace(/<[^>]*>/g, '').trim() || '';
}

/**
 * 清空内容
 */
function clear() {
  innerHtml.value = '';
  isEmpty.value = true;
  emit('update:modelValue', '');
}

/**
 * 设置内容
 */
function setContent(html: string) {
  innerHtml.value = html;
  isEmpty.value = !html?.replace(/<[^>]*>/g, '').trim();
  emit('update:modelValue', html);
}

/**
 * 插入 HTML 内容
 */
function insertHtml(html: string) {
  document.execCommand('insertHTML', false, html);
  handleInput(new Event('input'));
}

/**
 * 插入图片
 */
function insertImage(url: string, alt?: string) {
  const imgHtml = `<img src="${url}" alt="${alt || ''}" style="max-width: 100%; height: auto;" />`;
  insertHtml(imgHtml);
}

/**
 * 插入视频
 */
function insertVideo(url: string, poster?: string) {
  const posterAttr = poster ? ` poster="${poster}"` : '';
  const videoHtml = `<video src="${url}" controls${posterAttr} style="max-width: 100%; height: auto;"></video>`;
  insertHtml(videoHtml);
}

/**
 * 暴露方法给父组件
 */
defineExpose({
  clear,
  setContent,
  insertHtml,
  insertImage,
  insertVideo,
  getPlainText
});
</script>

<template>
  <div
    class="edit-div"
    :class="{
      'is-empty': isEmpty,
      'is-editable': editable,
      'is-focused': isFocused
    }"
  >
    <!-- 编辑区域 -->
    <!--
 20261016：contenteditable 编辑界面，内容是用户正在编辑的自身输入；
         存储型 XSS 风险在输出侧（其他用户查看），输出侧已全量收敛到 sanitizeRichTextHtml，
         此处消毒会与编辑光标/输入行为冲突，故不过消毒器。
         用块级 disable 是因为 v-html 在多行标签的中部，next-line 指令够不到那一行。 
-->
    <!-- eslint-disable vue/no-v-html, v-html-sanitize/require-sanitized-v-html -->
    <div
      ref="editorRef"
      class="editor-area"
      :contenteditable="editable"
      :data-placeholder="placeholder"
      @input="handleInput"
      @focus="handleFocus"
      @blur="handleBlur"
      @paste="handlePaste"
      @keydown="handleKeydown"
      v-html="innerHtml"
    ></div>
    <!-- eslint-enable vue/no-v-html, v-html-sanitize/require-sanitized-v-html -->

    <!-- 字符计数 -->
    <div v-if="maxLength > 0" class="char-counter">
      <span :class="{ 'is-over': getPlainText().length > maxLength }">
        {{ getPlainText().length }}
      </span>
      / {{ maxLength }}
    </div>
  </div>
</template>

<style scoped>
.edit-div {
  position: relative;
  display: inline-block;
  width: 100%;
}

.editor-area {
  display: inline-block;
  min-width: 200px;
  min-height: 36px;
  padding: 8px 12px;
  border: 1px dashed var(--line-color);
  border-radius: 4px;
  background: rgb(var(--container-bg-color));
  outline: none;
  line-height: 1.5;
  font-size: 14px;
  color: var(--text-1);
  transition:
    transform 0.2s,
    opacity 0.2s,
    background-color 0.2s,
    border-color 0.2s,
    color 0.2s,
    box-shadow 0.2s;
  word-break: break-all;
  overflow-wrap: break-word;
}

/* 可编辑状态 */
.edit-div.is-editable .editor-area {
  cursor: text;
}

.edit-div.is-editable .editor-area:hover {
  border-color: rgb(var(--primary-color));
}

/* 获得焦点 */
.edit-div.is-focused .editor-area {
  border-color: rgb(var(--primary-color));
  box-shadow: 0 0 0 2px rgba(24, 144, 255, 0.2);
}

/* 空状态占位符 */
.editor-area:empty::before {
  content: attr(data-placeholder);
  color: #bfbfbf;
  pointer-events: none;
  display: inline-block;
}

.edit-div.is-empty .editor-area:empty::before {
  content: attr(data-placeholder);
}

/* 非编辑状态 */
.edit-div:not(.is-editable) .editor-area {
  border: none;
  padding: 0;
  background: transparent;
}

/* 字符计数 */
.char-counter {
  position: absolute;
  bottom: -20px;
  right: 0;
  font-size: 12px;
  color: var(--text-3);
}

.char-counter .is-over {
  color: #ff4d4f;
}

/* 富文本内容样式 */
.editor-area :deep(img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin: 4px 0;
}

.editor-area :deep(video) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
  margin: 4px 0;
  background: #000;
}

.editor-area :deep(a) {
  color: rgb(var(--primary-color));
  text-decoration: none;
}

.editor-area :deep(a):hover {
  text-decoration: underline;
}

.editor-area :deep(ul),
.editor-area :deep(ol) {
  padding-left: 20px;
  margin: 4px 0;
}

.editor-area :deep(li) {
  margin: 2px 0;
}

.editor-area :deep(strong),
.editor-area :deep(b) {
  font-weight: bold;
}

.editor-area :deep(i),
.editor-area :deep(em) {
  font-style: italic;
}

.editor-area :deep(u) {
  text-decoration: underline;
}

/* 禁止选中文本（仅查看时） */
.edit-div:not(.is-editable) {
  user-select: text;
}
</style>
