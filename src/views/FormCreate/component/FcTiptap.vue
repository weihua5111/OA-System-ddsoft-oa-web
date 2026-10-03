<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import ElementTiptapWrapper from '@/components/tiptap/ElementTiptapWrapper.vue';

const props = withDefaults(
  defineProps<{
    value?: string;
    disabled?: boolean;
    readonly?: boolean;
    placeholder?: string;
    heightMode?: string;
    height?: number | string;
    maxLength?: number;
    toolbar?: string[];
    uploadUrl?: string;
    column?: Record<string, any>;
    showPageBreaks?: boolean;
    pageNumberFormat?: string;
  }>(),
  {
    value: '',
    disabled: false,
    readonly: false,
    placeholder: '请输入内容...',
    heightMode: 'auto',
    height: 400,
    maxLength: 0,
    toolbar: () => [
      'copy',
      'cut',
      'paste',
      'bold',
      'italic',
      'underline',
      'strike',
      'superscript',
      'subscript',
      'fontFamily',
      'fontSize',
      'textColor',
      'backgroundColor',
      'shading',
      'border',
      'heading',
      'alignment',
      'lineHeight',
      'bulletList',
      'orderedList',
      'increaseIndent',
      'decreaseIndent',
      'blockquote',
      'codeBlock',
      'link',
      'image',
      'table',
      'pageBreak',
      'horizontalRule',
      'specialSymbol',
      'dateTime',
      'clearFormat',
      'formatPainter',
      'undo',
      'redo',
      'findReplace',
      'comment',
      'importWord',
      'exportWord',
      'exportPdf',
      'pageBackground',
      'pageSize',
      'fullscreen'
    ],
    uploadUrl: '/api/upload/image',
    column: () => ({}),
    showPageBreaks: true,
    pageNumberFormat: '第 {current} 页 共 {total} 页'
  }
);

const emit = defineEmits<{
  (e: 'input', val: string): void;
  (e: 'change', val: string): void;
  (e: 'ready', editor: any): void;
  (e: 'focus'): void;
  (e: 'blur'): void;
  (e: 'exceed', length: number): void;
}>();

const editorRef = ref<any>();
const text = ref(props.value || '');
const editorHeight = ref('100%');

const computedHeightMode = computed(() => {
  if (props.column && props.column.heightMode) {
    return props.column.heightMode;
  }
  return props.heightMode;
});

const computedHeight = computed(() => {
  if (props.column && props.column.height) {
    return props.column.height;
  }
  return props.height;
});

const computedToolbar = computed(() => {
  console.log('[FcTiptap] column:', props.column);
  console.log('[FcTiptap] column.toolbar:', props.column?.toolbar);
  console.log('[FcTiptap] this.toolbar:', props.toolbar);

  if (props.column && props.column.toolbar && props.column.toolbar.length > 0) {
    console.log('[FcTiptap] Using column.toolbar, length:', props.column.toolbar.length);
    return props.column.toolbar;
  }
  console.log('[FcTiptap] Using default toolbar, length:', props.toolbar.length);
  return props.toolbar;
});

function updateEditorHeight() {
  nextTick(() => {
    if (computedHeightMode.value === 'auto') {
      const editorEl = editorRef.value?.$el;
      if (editorEl) {
        const rect = editorEl.getBoundingClientRect();
        const windowHeight = window.innerHeight;
        const bottomPadding = 20;
        const calculatedHeight = windowHeight - rect.top - bottomPadding;
        editorHeight.value = `${Math.max(300, calculatedHeight)}px`;
      }
    } else {
      editorHeight.value = `${computedHeight.value}px`;
    }
  });
}

function handleResize() {
  if (computedHeightMode.value === 'auto') {
    updateEditorHeight();
  }
}

function handleReady(editor: any) {
  emit('ready', editor);
}

function handleFocus() {
  emit('focus');
}

function handleBlur() {
  emit('blur');
}

function handleExceed(length: number) {
  ElMessage.warning(`内容长度超过限制（${props.maxLength}字符），当前${length}字符`);
  emit('exceed', length);
}

function getContent() {
  return editorRef.value ? editorRef.value.getContent() : text.value;
}

function setContent(content: string) {
  if (editorRef.value) {
    editorRef.value.setContent(content);
  } else {
    text.value = content;
  }
}

function clear() {
  if (editorRef.value) {
    editorRef.value.clear();
  } else {
    text.value = '';
  }
}

function focus() {
  if (editorRef.value) {
    editorRef.value.focus();
  }
}

watch(
  () => props.value,
  val => {
    if (val !== text.value) {
      text.value = val;
    }
  }
);

watch(text, val => {
  emit('input', val);
  emit('change', val);
});

watch(
  () => computedHeightMode.value,
  val => {
    updateEditorHeight();
  },
  { immediate: true }
);

watch(
  () => computedHeight.value,
  val => {
    if (computedHeightMode.value === 'fixed') {
      updateEditorHeight();
    }
  }
);

onMounted(() => {
  updateEditorHeight();
  if (computedHeightMode.value === 'auto') {
    window.addEventListener('resize', handleResize);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
});
</script>

<template>
  <!-- 20260309-陈伟华-Tiptap编辑器组件，使用 Element-Tiptap 编辑器 -->
  <!-- 20260308-陈伟华-添加高度模式支持，与ty编辑器保持一致 -->
  <div class="fc-tiptap" :style="{ height: editorHeight }">
    <ElementTiptapWrapper
      ref="editorRef"
      v-model="text"
      :height="editorHeight"
      :placeholder="placeholder"
      :readonly="readonly"
      :disabled="disabled"
      :toolbar="computedToolbar"
      :upload-url="uploadUrl"
      :max-length="maxLength"
      :show-page-breaks="showPageBreaks"
      :page-number-format="pageNumberFormat"
      @ready="handleReady"
      @focus="handleFocus"
      @blur="handleBlur"
      @exceed="handleExceed"
    />
  </div>
</template>

<style scoped>
/* 20260307-陈伟华-Tiptap编辑器样式 */
/* 20260308-陈伟华-添加高度支持和预览模式样式 */
.fc-tiptap {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* 20260308-陈伟华-确保编辑器容器占满高度 */
.fc-tiptap :deep(.tiptap-editor-wrapper) {
  height: 100%;
  display: flex;
  flex-direction: column;
}

/* 20260308-陈伟华-工具栏固定高度 */
.fc-tiptap :deep(.tiptap-toolbar) {
  flex-shrink: 0;
}

/* 20260308-陈伟华-编辑器容器自动填充剩余空间 */
.fc-tiptap :deep(.tiptap-editor-container) {
  flex: 1;
  overflow-y: auto;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding: 20px;
  background-color: #e5e5e5;
}

/* 20260308-陈伟华-编辑区左右居中 */
.fc-tiptap :deep(.tiptap-editor-content-wrapper) {
  width: 100%;
  max-width: 21cm;
  margin: 0 auto;
}

/* 20260308-陈伟华-编辑内容区域 */
.fc-tiptap :deep(.tiptap-editor-content) {
  width: 100%;
  background-color: #fff;
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
  min-height: 400px;
}

/* 20260308-陈伟华-预览模式下确保高度正确 */
.fc-tiptap.preview-mode {
  height: 100% !important;
}

.fc-tiptap.preview-mode :deep(.tiptap-editor-wrapper) {
  height: 100% !important;
}

.fc-tiptap.preview-mode :deep(.tiptap-editor-container) {
  height: 100% !important;
}
</style>
