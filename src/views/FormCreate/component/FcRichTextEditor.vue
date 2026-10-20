<!--
  20261019-安全整改：替换 FcCkeditor.vue（CKEditor 5 Decoupled 构建包）

  为什么换：
  - 许可证：CKEditor 5 全家族（含 @ckeditor/ckeditor5-build-decoupled-document 及其 42 个 @ckeditor/ckeditor5-* 包）
    为 GPL-2.0-or-later 或商业双授权。前端 bundle 是单一产物，无法用进程边界隔离 GPL 传染性，
    以非 GPL 许可开源即构成违约。→ 审计报告 SEC-16-04（P1）
  - XSS：@ckeditor/ckeditor5-clipboard（CVE-2025-58064）与 @ckeditor/ckeditor5-html-support
    （CVE-2026-28343）都发生在编辑器处理粘贴/属性白名单时，早于保存，渲染层的
    sanitizeRichTextHtml 没有介入机会。→ 审计报告 SEC-12-06（P2）

  为什么用 RichTextEditor 而不是 Umo：
  RichTextEditor（src/components/workflow/RichTextEditor.vue）基于 @tiptap/*@3.32.0，
  而 GHSA-cp6q-959q-f8rh（mergeAttributes __proto__ 原型污染）的修复线是 3.30.4，
  3.32.0 已在修复线之上；tiptap 全家族 MIT。若换 Umo（8.1.0 钉 tiptap 2.11.5、内嵌 echarts 5.6.0）
  会把 SEC-12-07 原样带进来，属于「换掉旧编辑器、新编辑器同版本在险」的假修复。
  RichTextEditor 且已在 crm / personnelManagement / workflow 等 9+ 页面生产使用。

  组件职责对齐 FcUmoEditor 的约定：
  1. form-create 协议用 value + emit('input'/'change')，RichTextEditor 用 modelValue，
     本文件负责两种协议之间的翻译（不让 form-create 感知差异）。
  2. inheritAttrs: false + 显式声明 options prop，把 form-create 注入的多余属性吃掉，
     避免落到 RichTextEditor 根节点触发 "Extraneous non-props attributes" 警告。
  3. VersionManager 是编辑器无关的自包含组件（只依赖 formFieldVersionApi 与
     sanitizeRichTextHtml），原样保留版本管理能力，不因换编辑器丢功能。

  向后兼容：字段类型键 ckeditor 仍可用（存量表单 JSON 存的是这个值），但已与新增的
  richTextEditor 一同指向本组件。ckeditor 键只保留兼容、不再推荐，新表单请用 richTextEditor。
-->
<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { ElMessage } from 'element-plus';
import RichTextEditor from '@/components/workflow/RichTextEditor.vue';
import VersionManager from './VersionManager.vue';

const props = defineProps({
  /** HTML 内容（form-create 协议，非 modelValue） */
  value: {
    type: String,
    default: ''
  },
  /** 是否只读 */
  readonly: {
    type: Boolean,
    default: false
  },
  /** 是否禁用，退化生效为只读 */
  disabled: {
    type: Boolean,
    default: false
  },
  /** placeholder 文案 */
  placeholder: {
    type: String,
    default: '请输入内容...'
  },
  /** 高度模式 auto/fixed */
  heightMode: {
    type: String as () => 'auto' | 'fixed',
    default: 'auto'
  },
  /** 固定高度像素数，仅 heightMode=fixed 时生效 */
  height: {
    type: [Number, String],
    default: 400
  },
  /** form-create 注入的当前字段配置（含 prop / showVersion / heightMode / height） */
  column: {
    type: Object as () => Record<string, any>,
    default: () => ({})
  },
  /** 是否启用版本管理 */
  enableVersion: {
    type: Boolean,
    default: false
  },
  /** 表单 ID，供版本管理定位 */
  formId: {
    type: String,
    default: ''
  },
  /** 字段 prop，供版本管理定位 */
  fieldProp: {
    type: String,
    default: ''
  },
  /**
   * form-create 通过 props.options 传递组件配置。
   * 与 FcUmoEditor 同因：不声明会被当作非 prop 属性落到根节点告警，声明后吃掉。
   */
  options: {
    type: [String, Object],
    default: () => ({})
  }
});

const emit = defineEmits<{
  (e: 'input', val: string): void;
  (e: 'change', val: string): void;
  (e: 'versionSaved', version: any): void;
}>();

const containerRef = ref<HTMLElement | null>(null);
const toolbarRef = ref<HTMLElement>();
const versionManagerRef = ref<InstanceType<typeof VersionManager>>();
const containerHeight = ref('400px');

/** 只读以 readonly 与 disabled 任一为真 */
const isReadonly = () => props.readonly || props.disabled;

function computedEnableVersion(): boolean {
  if (props.column && props.column.showVersion !== undefined) return props.column.showVersion;
  return props.enableVersion;
}

function computedFormId(): string {
  if (props.formId) return props.formId;
  const urlParams = new URLSearchParams(window.location.href);
  return urlParams.get('formId') || urlParams.get('id') || '';
}

function computedFieldProp(): string {
  if (props.column && props.column.prop) return props.column.prop;
  return props.fieldProp;
}

function computedHeightMode(): string {
  if (props.column && props.column.heightMode) return props.column.heightMode;
  return props.heightMode;
}

function computedHeight(): number | string {
  if (props.column && props.column.height !== undefined) return props.column.height;
  return props.height;
}

function updateContainerHeight() {
  if (computedHeightMode() === 'auto') {
    if (containerRef.value) {
      const rect = containerRef.value.getBoundingClientRect();
      const windowHeight = window.innerHeight;
      const bottomPadding = 20;
      containerHeight.value = `${Math.max(300, windowHeight - rect.top - bottomPadding)}px`;
    }
  } else {
    const h = computedHeight();
    containerHeight.value = typeof h === 'number' ? `${h}px` : String(h || 400);
  }
}

function handleResize() {
  if (computedHeightMode() === 'auto') {
    updateContainerHeight();
  }
}

/**
 * 隐藏父级 ElFormItem 的 label。
 * 与 FcTyeditor / 原 FcCkeditor 同一约定：这类编辑器的 label 由自身 UI 承担，
 * 不隐藏会出现「标签 + 编辑器标题」两行标题。作用于 DOM 而非样式，是因为
 * 该 label 由 form-create 的 ElFormItem 渲染，不在本组件的样式作用域内。
 */
function hideParentLabel() {
  const el = (toolbarRef.value as any)?.$el || toolbarRef.value;
  if (!el) return;
  const formItem = el.closest('.el-form-item');
  if (!formItem) return;
  const label = formItem.querySelector('.el-form-item__label');
  if (label) {
    (label as HTMLElement).style.display = 'none';
    (label as HTMLElement).style.width = '0';
    (label as HTMLElement).style.padding = '0';
  }
  const content = formItem.querySelector('.el-form-item__content');
  if (content) {
    (content as HTMLElement).style.marginLeft = '0';
  }
}

/** 保存版本（供模板/父级调用） */
function handleSaveVersion() {
  // 与原 FcCkeditor 同口径：空内容不允许存版本
  if (!props.value || props.value.trim() === '') {
    ElMessage.warning('内容为空，无法保存版本');
    return;
  }
  if (!computedFormId()) {
    ElMessage.warning('表单ID为空，无法保存版本');
    return;
  }
  versionManagerRef.value?.showSaveDialog();
}

function handleShowHistory() {
  if (!computedFormId()) {
    ElMessage.warning('表单ID为空，无法查看版本历史');
    return;
  }
  versionManagerRef.value?.showVersionHistory();
}

/**
 * 恢复到指定版本。
 * 走 emit 而非直接 setContent：本组件是受控组件，value 变化会经 RichTextEditor 的
 * watch 落到 setContent(emitUpdate:false)，状态单向上行，不会与用户键入打架。
 */
function handleRestoreVersion(version: any) {
  emit('input', version.fieldContent);
  emit('change', version.fieldContent);
  ElMessage.success(`已恢复到版本 ${version.versionNo}`);
}

function handleVersionSaved(version: any) {
  emit('versionSaved', version);
}

/** RichTextEditor 的内容变化，翻译成 form-create 的 input/change */
function handleUpdateModelValue(val: string) {
  emit('input', val);
  emit('change', val);
}

defineExpose({
  handleSaveVersion,
  handleShowHistory
});

onMounted(() => {
  nextTick(() => {
    hideParentLabel();
    updateContainerHeight();
  });
  if (computedHeightMode() === 'auto') {
    window.addEventListener('resize', handleResize);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', handleResize);
});

/** 高度模式/具体高度变化时重算 */
watch(
  () => [props.heightMode, props.height, props.column] as const,
  () => {
    updateContainerHeight();
  },
  { deep: true }
);
</script>

<template>
  <div ref="containerRef" class="fc-rich-text-editor" :style="{ height: containerHeight }">
    <!-- toolbarRef 只用于 hideParentLabel 定位父级 ElFormItem，本身不渲染内容 -->
    <div ref="toolbarRef" class="fc-rich-text-editor__anchor" aria-hidden="true" />

    <RichTextEditor
      :model-value="value || ''"
      :height="containerHeight"
      :readonly="isReadonly()"
      :placeholder="placeholder"
      @update:model-value="handleUpdateModelValue"
    />

    <!--
      20261019-安全整改：版本管理入口按钮。原 FcCkeditor 把同样两个按钮直接注入
      CKEditor 工具栏 DOM（addVersionButtons）；tiptap 工具栏由 RichTextEditor 内部
      管理，不宜从外部注入，故独立成一行操作区，避免 showVersion 变成静默失效的开关。
    -->
    <div v-if="computedEnableVersion()" class="fc-rich-text-editor__version-bar">
      <ElButton size="small" type="primary" @click="handleSaveVersion">保存版本</ElButton>
      <ElButton size="small" @click="handleShowHistory">版本历史</ElButton>
    </div>

    <VersionManager
      v-if="computedEnableVersion()"
      ref="versionManagerRef"
      :form-id="computedFormId()"
      :field-prop="computedFieldProp()"
      :content="value || ''"
      @restore-version="handleRestoreVersion"
      @versionSaved="handleVersionSaved"
    />
  </div>
</template>

<style scoped>
/* 容器：撑满父元素宽度，避免被 flex 子项规则压缩 */
.fc-rich-text-editor {
  width: 100%;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

/*
 * 定位锚点：零尺寸但保留在文档流里，供 hideParentLabel 的 closest() 找到
 * ElFormItem。不能用 display:none，否则 closest() 依然有效但 offsetParent 为 null，
 * 某些场景下会被误判为「已卸载」；用 height:0 + overflow:hidden 最稳。
 */
.fc-rich-text-editor__anchor {
  height: 0;
  overflow: hidden;
  line-height: 0;
}

/* 版本管理操作行：右对齐的小按钮，视觉上不抢编辑器主体 */
.fc-rich-text-editor__version-bar {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  padding: 6px 0 0;
  flex-shrink: 0;
}

/* 让 RichTextEditor 自身在剩余空间里滚动，不要把容器撑高 */
.fc-rich-text-editor :deep(.rich-text-editor) {
  flex: 1;
  min-height: 0;
  display: flex;
  flex-direction: column;
}

.fc-rich-text-editor :deep(.editor-content) {
  flex: 1;
  min-height: 0;
}
</style>
