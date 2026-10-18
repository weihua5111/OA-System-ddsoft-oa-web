/** * RichTextEditor - 富文本编辑器组件 * * 功能: * 1. 基于 Tiptap 的富文本编辑器 * 2.
支持文本格式化、设置图片、表格、链接 * 3. 支持只读模式 * 4. 支持 v-model 数据绑定 */
<script setup lang="ts">
import { onBeforeUnmount, watch } from 'vue';
import { NButton, NButtonGroup, NDivider, NSpace, NTooltip, useMessage } from 'naive-ui';
import { EditorContent, useEditor } from '@tiptap/vue-3';
// StarterKit 自 v3 起内置 Link / Underline / ListKeymap / UndoRedo
// （v2 需单独 import 后 configure），故不再单独引入这两个扩展；
// 链接的原有配置改经 StarterKit.configure({ link: {...} }) 下发，行为等价
import StarterKit from '@tiptap/starter-kit';
import Image from '@tiptap/extension-image';
// v3 起表格四扩展（Table/TableRow/TableCell/TableHeader）统一由
// @tiptap/extension-table 一个包导出，且只有命名导出（无 default——
// 默认导入会静默拿到 undefined，.configure 直接崩）。原来三个
// extension-table-row/cell/header 包退化为纯别名，一并移除
import { Table, TableCell, TableHeader, TableRow } from '@tiptap/extension-table';
import Placeholder from '@tiptap/extension-placeholder';
import Highlight from '@tiptap/extension-highlight';
import TextAlign from '@tiptap/extension-text-align';

const props = withDefaults(defineProps<Props>(), {
  modelValue: '',
  readonly: false,
  placeholder: '请输入内容...',
  height: 300,
  showToolbar: true,
  toolbarConfig: () => [
    'bold',
    'italic',
    'underline',
    'strike',
    '|',
    'heading',
    '|',
    'bulletList',
    'orderedList',
    '|',
    'link',
    'image',
    '|',
    'table',
    '|',
    'align',
    'highlight',
    '|',
    'undo',
    'redo'
  ]
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'focus', event: FocusEvent): void;
  (e: 'blur', event: FocusEvent): void;
}>();

defineOptions({ name: 'RichTextEditor' });

interface Props {
  /** 富文本内容v-model */
  modelValue?: string;
  /** 是否只读 */
  readonly?: boolean;
  /** 占位符 */
  placeholder?: string;
  /** 高度 */
  height?: string | number;
  /** 是否显示工具栏 */
  showToolbar?: boolean;
  /** 工具栏配置 */
  toolbarConfig?: string[];
}

const message = useMessage();

// 创建编辑器实例
const editor = useEditor({
  content: props.modelValue,
  editable: !props.readonly,
  extensions: [
    StarterKit.configure({
      heading: {
        levels: [1, 2, 3, 4, 5, 6]
      },
      // v3 起 Link 并入 StarterKit（v2 需单独 import 后 configure）。
      // configure 是 mergeDeep 深合并，Link 默认 HTMLAttributes 自带的
      // target="_blank" rel="noopener noreferrer nofollow"（v2.27 即如此）
      // 在只覆盖 class 时保留，渲染输出迁移前后一致
      link: {
        openOnClick: false,
        HTMLAttributes: {
          class: 'rich-editor-link'
        }
      }
      // 原 table: false 已删：StarterKit v2/v3 都不含 Table，那是死配置
    }),
    Image.configure({
      inline: true,
      allowBase64: true,
      HTMLAttributes: {
        class: 'rich-editor-image'
      }
    }),
    Table.configure({
      resizable: true,
      HTMLAttributes: {
        class: 'rich-editor-table'
      }
    }),
    TableRow,
    TableCell,
    TableHeader,
    Placeholder.configure({
      placeholder: props.placeholder,
      // v3 把 showOnlyCurrent 默认值从 false 改成了 true（仅选中处显示占位）。
      // 本组件的 CSS 依赖「空编辑器未聚焦也显示占位符」（.is-editor-empty
      // :first-child 伪元素），显式关回 v2 行为，否则升级后占位符不点不显示
      showOnlyCurrent: false
    }),
    Highlight.configure({
      multicolor: true
    }),
    TextAlign.configure({
      types: ['heading', 'paragraph']
    })
    // Underline 已随 StarterKit v3 内置，无需单独注册（重复注册会撞扩展名）
  ],
  onFocus: ({ event }) => {
    emit('focus', event);
  },
  onBlur: ({ event }) => {
    emit('blur', event);
  },
  onUpdate: ({ editor }) => {
    const html = editor.getHTML();
    emit('update:modelValue', html);
  }
});

// 监听外部值变化
watch(
  () => props.modelValue,
  newValue => {
    if (editor.value && newValue !== editor.value.getHTML()) {
      // v3 签名由 (content, emitUpdate) 改为 (content, options)，且 emitUpdate
      // 默认 true。沿用旧写法传 false 会被当作 options 对象、静默退化为
      // 「外部赋值也回吐 update:modelValue」——必须显式关
      editor.value.commands.setContent(newValue, { emitUpdate: false });
    }
  }
);

// 监听只读状态变化
watch(
  () => props.readonly,
  newValue => {
    if (editor.value) {
      editor.value.setEditable(!newValue);
    }
  }
);

// 工具栏按钮是否可用
function isActive(name: string, attrs?: Record<string, any>): boolean {
  return editor.value?.isActive(name, attrs) || false;
}

// 执行命令
function runCommand(command: string, attrs?: any) {
  if (!editor.value) return;

  const chain = editor.value.chain().focus();

  switch (command) {
    case 'bold':
      chain.toggleBold().run();
      break;
    case 'italic':
      chain.toggleItalic().run();
      break;
    case 'underline':
      chain.toggleUnderline().run();
      break;
    case 'strike':
      chain.toggleStrike().run();
      break;
    case 'heading':
      chain.toggleHeading({ level: attrs?.level || 1 }).run();
      break;
    case 'bulletList':
      chain.toggleBulletList().run();
      break;
    case 'orderedList':
      chain.toggleOrderedList().run();
      break;
    case 'blockquote':
      chain.toggleBlockquote().run();
      break;
    case 'codeBlock':
      chain.toggleCodeBlock().run();
      break;
    case 'horizontalRule':
      chain.setHorizontalRule().run();
      break;
    case 'undo':
      chain.undo().run();
      break;
    case 'redo':
      chain.redo().run();
      break;
    case 'link':
      if (attrs?.url) {
        chain.setLink({ href: attrs.url }).run();
      } else {
        const url = window.prompt('请输入链接地址');
        if (url) {
          chain.setLink({ href: url }).run();
        }
      }
      break;
    case 'unlink':
      chain.unsetLink().run();
      break;
    case 'image':
      if (attrs?.src) {
        chain.setImage({ src: attrs.src, alt: attrs?.alt || '' }).run();
      } else {
        const url = window.prompt('请输入图片地址');
        if (url) {
          chain.setImage({ src: url }).run();
        }
      }
      break;
    case 'highlight':
      chain.toggleHighlight({ color: attrs?.color || '#ffcc00' }).run();
      break;
    case 'align':
      chain.setTextAlign(attrs?.align || 'left').run();
      break;
    case 'insertTable':
      chain.insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run();
      break;
    case 'addColumnAfter':
      chain.addColumnAfter().run();
      break;
    case 'addRowAfter':
      chain.addRowAfter().run();
      break;
    case 'deleteColumn':
      chain.deleteColumn().run();
      break;
    case 'deleteRow':
      chain.deleteRow().run();
      break;
    case 'deleteTable':
      chain.deleteTable().run();
      break;
    case 'mergeCells':
      chain.mergeCells().run();
      break;
    case 'splitCell':
      chain.splitCell().run();
      break;
  }
}

// 获取工具栏按钮配置
function getToolbarConfig() {
  const config: Array<{ key: string; icon: string; title: string; action: string; attrs?: any }> = [];

  const toolbarKeys = props.toolbarConfig;

  for (const key of toolbarKeys) {
    if (key === '|') {
      config.push({ key: `divider-${config.length}`, icon: '', title: '', action: 'divider' });
      continue;
    }

    const toolbarMap: Record<string, { icon: string; title: string; action: string; attrs?: any }> = {
      bold: { icon: 'material-symbols:format-bold', title: '粗体', action: 'bold' },
      italic: { icon: 'material-symbols:format-italic', title: '斜体', action: 'italic' },
      underline: { icon: 'material-symbols:format-underlined', title: '下划线', action: 'underline' },
      strike: { icon: 'material-symbols:strikethrough-s', title: '删除线', action: 'strike' },
      heading: { icon: 'material-symbols:title', title: '标题', action: 'heading', attrs: { level: 2 } },
      bulletList: { icon: 'material-symbols:format-list-bulleted', title: '无序列表', action: 'bulletList' },
      orderedList: { icon: 'material-symbols:format-list-numbered', title: '有序列表', action: 'orderedList' },
      blockquote: { icon: 'material-symbols:format-quote', title: '引用', action: 'blockquote' },
      codeBlock: { icon: 'material-symbols:code', title: '代码块', action: 'codeBlock' },
      horizontalRule: { icon: 'material-symbols:horizontal-rule', title: '分隔线', action: 'horizontalRule' },
      link: { icon: 'material-symbols:link', title: '添加链接', action: 'link' },
      unlink: { icon: 'material-symbols:link-off', title: '移除链接', action: 'unlink' },
      image: { icon: 'material-symbols:image', title: '添加图片', action: 'image' },
      highlight: { icon: 'material-symbols:highlighter', title: '高亮', action: 'highlight' },
      align: { icon: 'material-symbols:format-align-left', title: '对齐', action: 'align' },
      undo: { icon: 'material-symbols:undo', title: '撤销', action: 'undo' },
      redo: { icon: 'material-symbols:redo', title: '重做', action: 'redo' },
      insertTable: { icon: 'material-symbols:table', title: '插入表格', action: 'insertTable' }
    };

    if (toolbarMap[key]) {
      config.push({ key, ...toolbarMap[key] });
    }
  }

  return config;
}

// 处理工具栏点击
function handleToolbarClick(item: { action: string; attrs?: any }) {
  if (item.action === 'divider') return;
  runCommand(item.action, item.attrs);
}

// 获取按钮样式
function getButtonStyle(action: string): Record<string, string> {
  const isActiveAction = [
    'bold',
    'italic',
    'underline',
    'strike',
    'bulletList',
    'orderedList',
    'blockquote',
    'codeBlock',
    'link',
    'highlight'
  ].includes(action);
  const active = isActiveAction && isActive(action.split('-')[0]);

  return {
    opacity: active ? '1' : '0.7',
    backgroundColor: active ? 'var(--n-color-pressed)' : 'transparent'
  };
}

// 组件卸载前清理
onBeforeUnmount(() => {
  editor.value?.destroy();
});

// 暴露方法
defineExpose({
  editor,
  focus: () => editor.value?.commands.focus(),
  clear: () => editor.value?.commands.clearContent(),
  getHTML: () => editor.value?.getHTML() || '',
  getText: () => editor.value?.getText() || ''
});
</script>

<template>
  <div class="rich-text-editor" :class="{ readonly: readonly }">
    <!-- 工具栏 -->
    <div v-if="showToolbar && !readonly" class="editor-toolbar">
      <div class="toolbar-content">
        <template v-for="item in getToolbarConfig()" :key="item.key">
          <NDivider v-if="item.action === 'divider'" vertical class="toolbar-divider" />
          <NTooltip v-else :delay="300">
            <template #trigger>
              <NButton quaternary size="small" :style="getButtonStyle(item.action)" @click="handleToolbarClick(item)">
                <template #icon>
                  <Icon :icon="item.icon" aria-hidden="true" />
                </template>
              </NButton>
            </template>
            {{ item.title }}
          </NTooltip>
        </template>
      </div>
    </div>

    <!-- 编辑器内容 -->
    <EditorContent
      :editor="editor"
      class="editor-content"
      :style="{ height: typeof height === 'number' ? `${height}px` : height }"
    />

    <!-- 只读模式提示 -->
    <div v-if="readonly && !modelValue" class="editor-placeholder">
      {{ placeholder }}
    </div>
  </div>
</template>

<style scoped>
.rich-text-editor {
  border: 1px solid #e0e0e0;
  border-radius: 6px;
  background: var(--n-color);
  width: 100%;
}

.rich-text-editor.readonly {
  background: #f5f5f5;
}

.editor-toolbar {
  padding: 8px;
  border-bottom: 1px solid var(--n-border-color);
  background: #fafafa;
}

.toolbar-content {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.toolbar-divider {
  margin: 0 4px;
  height: 20px;
}

.editor-content {
  overflow-y: auto;
}

.editor-content :deep(.tiptap) {
  height: 100%;
  padding: 16px;
  outline: none;
  min-height: inherit;
  background: #ffffff;
  color: #333333;
}

/* 文本选中色：覆盖浏览器/naive-ui 默认蓝色 */
.editor-content :deep(.tiptap::selection),
.editor-content :deep(.tiptap *::selection) {
  background: #b4d5fe;
  color: inherit;
}

/* 高亮：去掉多色，统一黄色 */
.editor-content :deep(.tiptap mark) {
  background-color: #fff3a3 !important;
  color: #333333 !important;
  padding: 0.1em 0.2em;
  border-radius: 2px;
}

.editor-content :deep(.tiptap mark[data-color]) {
  background-color: #fff3a3 !important;
  color: #333333 !important;
}

.editor-content :deep(.tiptap p.is-editor-empty:first-child::before) {
  content: attr(data-placeholder);
  float: left;
  color: #999999;
  pointer-events: none;
  height: 0;
}

.editor-content :deep(.tiptap p) {
  margin: 0.5em 0;
  line-height: 1.6;
}

.editor-content :deep(.tiptap h1) {
  font-size: 2em;
  font-weight: bold;
  margin: 1em 0 0.5em;
}

.editor-content :deep(.tiptap h2) {
  font-size: 1.5em;
  font-weight: bold;
  margin: 1em 0 0.5em;
}

.editor-content :deep(.tiptap h3) {
  font-size: 1.25em;
  font-weight: bold;
  margin: 1em 0 0.5em;
}

.editor-content :deep(.tiptap h4) {
  font-size: 1.1em;
  font-weight: bold;
  margin: 1em 0 0.5em;
}

.editor-content :deep(.tiptap ul),
.editor-content :deep(.tiptap ol) {
  padding-left: 1.5em;
  margin: 0.5em 0;
}

.editor-content :deep(.tiptap li) {
  margin: 0.25em 0;
}

.editor-content :deep(.tiptap blockquote) {
  border-left: 3px solid var(--n-border-color);
  padding-left: 1em;
  margin: 1em 0;
  color: var(--n-text-color-3);
}

.editor-content :deep(.tiptap pre) {
  background: #f5f5f5;
  padding: 1em;
  border-radius: 4px;
  overflow-x: auto;
  font-family: monospace;
}

.editor-content :deep(.tiptap code) {
  background: #f5f5f5;
  padding: 0.2em 0.4em;
  border-radius: 3px;
  font-family: monospace;
}

.editor-content :deep(.tiptap hr) {
  border: none;
  border-top: 1px solid var(--n-border-color);
  margin: 1em 0;
}

.editor-content :deep(.tiptap a) {
  color: var(--n-primary-color);
  text-decoration: underline;
}

.editor-content :deep(.tiptap img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
}

.editor-content :deep(.tiptap mark) {
  background-color: #ffcc00;
  padding: 0.1em 0.2em;
  border-radius: 2px;
}

.editor-content :deep(.tiptap table) {
  border-collapse: collapse;
  width: 100%;
  margin: 1em 0;
}

.editor-content :deep(.tiptap th),
.editor-content :deep(.tiptap td) {
  border: 1px solid var(--n-border-color);
  padding: 0.5em;
  text-align: left;
}

.editor-content :deep(.tiptap th) {
  background: #fafafa;
  font-weight: bold;
}

.editor-placeholder {
  padding: 16px;
  color: var(--n-text-color-3);
  font-style: italic;
}
</style>
