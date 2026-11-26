/** * RichTextEditor - 富文本编辑器组件 * * 功能: * 1. 基于 Tiptap 的富文本编辑器 * 2.
支持文本格式化、设置图片、表格、链接、字号与文字颜色 * 3. 支持只读模式 * 4. 支持 v-model 数据绑定 * *
工具栏为全站统一的一套：字号、文字颜色等常见工具默认出现在所有使用本组件的页面， *
下拉面板定宽挂在按钮下方，不再把块级选择器直接塞进工具栏撑出整行。 */
<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { NButton, NDivider, NTooltip } from 'naive-ui';
// Mark 由 @tiptap/vue-3 重新导出（vue-3 是显式依赖），不必为字号/颜色扩展引入新包
import { EditorContent, Mark, useEditor } from '@tiptap/vue-3';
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
  // 全站统一：9+ 页面共用本组件，字号/颜色与其它常见工具默认都出现在工具栏，
  // 不再由某个页面单独开开关。需要精简工具栏的页面可显式传 false
  textStyleTools: true,
  toolbarConfig: () => [
    'undo',
    'redo',
    '|',
    'heading',
    'fontSize',
    '|',
    'bold',
    'italic',
    'underline',
    'strike',
    'clearFormat',
    '|',
    'textColor',
    'highlight',
    '|',
    'alignLeft',
    'alignCenter',
    'alignRight',
    'alignJustify',
    '|',
    'bulletList',
    'orderedList',
    'blockquote',
    'codeBlock',
    'horizontalRule',
    '|',
    'link',
    'unlink',
    'image',
    '|',
    'table'
  ]
});

const emit = defineEmits<{
  (e: 'update:modelValue', value: string): void;
  (e: 'focus', event: FocusEvent): void;
  (e: 'blur', event: FocusEvent): void;
}>();

/**
 * 文字排版 mark：同时承载字号与文字颜色，输出 <span style="font-size: …; color: …">。
 *
 * 不引官方 @tiptap/extension-text-style / extension-color：顶层被 hoist 的 color 是 v2.1，
 * 与项目的 v3.32.0 混版本注册有兼容风险；且这两个包都未在 package.json 声明。
 * 这里用 @tiptap/vue-3 重新导出的 Mark 自建等价实现，零新增依赖。
 *
 * 两个属性各自 renderHTML 返回 style 片段，Tiptap 的 mergeAttributes 会拼成一整条
 * style（"font-size: 24px; color: rgb(255,0,0)"），所以字号和颜色可以叠加不互相覆盖。
 * 始终注册而非按需注册：编辑已带样式的内容时，未注册该 mark 会在 getHTML 重新序列化时丢掉样式。
 */
const TextStyle = Mark.create({
  name: 'textStyle',
  priority: 101,
  addAttributes() {
    return {
      fontSize: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style.fontSize || null,
        renderHTML: (attributes: Record<string, any>) =>
          attributes.fontSize ? { style: `font-size: ${attributes.fontSize}` } : {}
      },
      color: {
        default: null,
        parseHTML: (element: HTMLElement) => element.style.color || null,
        renderHTML: (attributes: Record<string, any>) =>
          attributes.color ? { style: `color: ${attributes.color}` } : {}
      }
    };
  },
  // 只认带 style 属性的 span，避免把纯 <span> 当排版标记
  parseHTML() {
    return [{ tag: 'span[style]' }];
  },
  renderHTML({ HTMLAttributes }) {
    return ['span', HTMLAttributes, 0];
  }
});

/** 字号下拉：清空 = 回落段落默认字号 */
const fontSizeOptions = ['12', '14', '16', '18', '20', '24', '28', '32', '36', '48'].map(px => ({
  label: `${px}px`,
  value: `${px}px`
}));

/** 文字颜色预设：中性色 + 常用强调色，放在下拉面板里不占工具栏宽度 */
const textColorPresets = [
  '#1f1f1f',
  '#595959',
  '#8c8c8c',
  '#bfbfbf',
  '#ffffff',
  '#d4380d',
  '#fa541c',
  '#faad14',
  '#a0d911',
  '#52c41a',
  '#13c2c2',
  '#1677ff',
  '#2f54eb',
  '#722ed1',
  '#eb2f96',
  '#f5222d'
];

/** 段落级别下拉：0 = 正文 */
const headingOptions = [
  { label: '正文', value: 0 },
  ...[1, 2, 3, 4, 5, 6].map(level => ({ label: `标题 ${level}`, value: level }))
];

/** 表格操作下拉：action 与 runCommand 的 case 一一对应 */
const tableMenuOptions = [
  { label: '插入 3×3 表格', action: 'insertTable' },
  { label: '下方插入行', action: 'addRowAfter' },
  { label: '右侧插入列', action: 'addColumnAfter' },
  { label: '删除当前行', action: 'deleteRow' },
  { label: '删除当前列', action: 'deleteColumn' },
  { label: '合并单元格', action: 'mergeCells' },
  { label: '拆分单元格', action: 'splitCell' },
  { label: '删除表格', action: 'deleteTable' }
];

type MenuKind = 'heading' | 'fontSize' | 'textColor' | 'table';

interface ToolbarItem {
  key: string;
  icon: string;
  title: string;
  action: string;
  attrs?: any;
  menu?: MenuKind;
}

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
  /**
   * 是否显示字号 / 文字颜色工具。默认 true：共用组件被 9+ 页面引用（流程详情意见、
   * form-create 富文本字段、合同、新闻等），排版能力必须全站一致，不能由页面各自开关。
   * 只需极简工具栏的场景可显式传 false。
   */
  textStyleTools?: boolean;
  /** 工具栏配置 */
  toolbarConfig?: string[];
}

/** 工具栏当前回显的字号 / 颜色 / 段落级别（随选区变化） */
const currentFontSize = ref<string | null>(null);
const currentColor = ref<string>('#1f1f1f');
const currentHeading = ref(0);
const headingLabel = computed(() => (currentHeading.value === 0 ? '正文' : `标题 ${currentHeading.value}`));

/** 当前展开的下拉面板：同一时刻只开一个，避免多个面板叠在一起 */
const openMenu = ref<MenuKind | null>(null);
const toolbarRef = ref<HTMLElement | null>(null);

function closeMenu() {
  openMenu.value = null;
}

/** 点击工具栏之外（含编辑器正文）收起面板 */
function onOutsidePointerDown(event: PointerEvent) {
  const root = toolbarRef.value;
  if (root && !root.contains(event.target as Node)) {
    closeMenu();
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onOutsidePointerDown);
});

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
      },
      /*
       * 引用块与分隔线也给语义类名（与 table 的 rich-editor-table 同一套约定）。
       * 目的：编辑端与展示端（v-html）用同一份排版定义 —— 展示端靠 class 命中
       * global.css 的全局规则，不必每个 v-html 容器各写一份。
       */
      blockquote: {
        HTMLAttributes: {
          class: 'rich-editor-quote'
        }
      },
      horizontalRule: {
        HTMLAttributes: {
          class: 'rich-editor-rule'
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
    }),
    // 字号 / 文字颜色始终注册：未注册时，重新编辑已有样式的内容会在 getHTML 时把 span 样式丢掉
    TextStyle
    // Underline 已随 StarterKit v3 内置，无需单独注册（重复注册会撞扩展名）
  ],
  onFocus: ({ event }) => {
    emit('focus', event);
  },
  onBlur: ({ event }) => {
    emit('blur', event);
  },
  onSelectionUpdate: () => {
    syncTextStyleState();
  },
  onUpdate: ({ editor: instance }) => {
    syncTextStyleState();
    emit('update:modelValue', instance.getHTML());
  }
});

// ==================== 文字大小 / 文字颜色 ====================
// 这几个函数放在 useEditor 之后：内部要访问 editor 实例，放前面会触发 no-use-before-define。
// useEditor 的回调只是注册，不会在构造期间执行，因此回调里可以引用后面的函数声明。

/** 把选区的 textStyle 属性与段落级别回填到工具栏，光标移动时也跟着变 */
function syncTextStyleState() {
  const instance = editor.value;
  const attrs = instance?.getAttributes('textStyle') ?? {};
  currentFontSize.value = attrs.fontSize ?? null;
  currentColor.value = attrs.color ?? '#1f1f1f';
  currentHeading.value = instance
    ? ([1, 2, 3, 4, 5, 6].find(level => instance.isActive('heading', { level })) ?? 0)
    : 0;
}

/**
 * setMark 会替换同类型 mark 的全部属性，只传 {fontSize} 会把已设的 color 冲掉。
 * 先取回当前 textStyle 属性再展开合并，字号与颜色才能叠加。
 */
function applyTextStyle(patch: Record<string, string | null>) {
  const instance = editor.value;
  if (!instance) return;
  const current = instance.getAttributes('textStyle') ?? {};
  const next = { ...current, ...patch };
  const chain = instance.chain().focus();
  // 两个属性都被清空时撤掉整个 mark，避免留下没有样式的空 span
  if (!next.fontSize && !next.color) {
    chain.unsetMark('textStyle').run();
  } else {
    chain.setMark('textStyle', next).run();
  }
  syncTextStyleState();
}

function applyFontSize(value: string | null) {
  applyTextStyle({ fontSize: value || null });
}

function applyColor(value: string | null) {
  applyTextStyle({ color: value || null });
}

/** 只清颜色、保留字号：颜色面板里的「清除文字颜色」 */
function clearColor() {
  applyColor(null);
  closeMenu();
}

function onCustomColor(event: Event) {
  const value = (event.target as HTMLInputElement | null)?.value;
  if (value) applyColor(value);
}

/** 清除字号与颜色：撤掉整个 textStyle mark，不留下空 span */
function clearTextStyle() {
  editor.value?.chain().focus().unsetMark('textStyle').run();
  syncTextStyleState();
  closeMenu();
}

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
    case 'setParagraph':
      chain.setParagraph().run();
      break;
    case 'setHeading':
      chain.setHeading({ level: attrs?.level || 1 }).run();
      break;
    case 'clearFormat':
      // 撤掉全部 mark（含自建 textStyle）并把标题/列表/引用还原成普通段落
      chain.unsetAllMarks().clearNodes().run();
      syncTextStyleState();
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
    case 'alignLeft':
      chain.setTextAlign('left').run();
      break;
    case 'alignCenter':
      chain.setTextAlign('center').run();
      break;
    case 'alignRight':
      chain.setTextAlign('right').run();
      break;
    case 'alignJustify':
      chain.setTextAlign('justify').run();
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

/** 工具栏按钮表：常见格式工具全部登记，默认配置一次性开齐 */
const toolbarMap: Record<string, Omit<ToolbarItem, 'key'>> = {
  undo: { icon: 'material-symbols:undo', title: '撤销', action: 'undo' },
  redo: { icon: 'material-symbols:redo', title: '重做', action: 'redo' },
  heading: { icon: 'material-symbols:title', title: '段落样式', action: 'heading', menu: 'heading' },
  fontSize: { icon: 'material-symbols:format-size', title: '文字大小', action: 'fontSize', menu: 'fontSize' },
  bold: { icon: 'material-symbols:format-bold', title: '粗体', action: 'bold' },
  italic: { icon: 'material-symbols:format-italic', title: '斜体', action: 'italic' },
  underline: { icon: 'material-symbols:format-underlined', title: '下划线', action: 'underline' },
  strike: { icon: 'material-symbols:strikethrough-s', title: '删除线', action: 'strike' },
  clearFormat: { icon: 'material-symbols:format-clear', title: '清除格式', action: 'clearFormat' },
  textColor: { icon: 'material-symbols:format-color-text', title: '文字颜色', action: 'textColor', menu: 'textColor' },
  highlight: { icon: 'material-symbols:ink-highlighter', title: '高亮', action: 'highlight' },
  alignLeft: { icon: 'material-symbols:format-align-left', title: '左对齐', action: 'alignLeft' },
  alignCenter: { icon: 'material-symbols:format-align-center', title: '居中', action: 'alignCenter' },
  alignRight: { icon: 'material-symbols:format-align-right', title: '右对齐', action: 'alignRight' },
  alignJustify: { icon: 'material-symbols:format-align-justify', title: '两端对齐', action: 'alignJustify' },
  bulletList: { icon: 'material-symbols:format-list-bulleted', title: '无序列表', action: 'bulletList' },
  orderedList: { icon: 'material-symbols:format-list-numbered', title: '有序列表', action: 'orderedList' },
  blockquote: { icon: 'material-symbols:format-quote', title: '引用', action: 'blockquote' },
  codeBlock: { icon: 'material-symbols:code', title: '代码块', action: 'codeBlock' },
  horizontalRule: { icon: 'material-symbols:horizontal-rule', title: '分隔线', action: 'horizontalRule' },
  link: { icon: 'material-symbols:link', title: '添加链接', action: 'link' },
  unlink: { icon: 'material-symbols:link-off', title: '移除链接', action: 'unlink' },
  image: { icon: 'material-symbols:image', title: '添加图片', action: 'image' },
  table: { icon: 'material-symbols:table', title: '表格', action: 'table', menu: 'table' },
  // 兼容旧调用方传入的 key，不出现在默认配置里
  align: { icon: 'material-symbols:format-align-left', title: '对齐', action: 'align' },
  insertTable: { icon: 'material-symbols:table', title: '插入表格', action: 'insertTable' }
};

function getToolbarConfig(): ToolbarItem[] {
  const config: ToolbarItem[] = [];
  const textStyleKeys = ['fontSize', 'textColor'];

  for (const key of props.toolbarConfig) {
    if (key === '|') {
      config.push({ key: `divider-${config.length}`, icon: '', title: '', action: 'divider' });
    } else if (toolbarMap[key] && (props.textStyleTools || !textStyleKeys.includes(key))) {
      config.push({ key, ...toolbarMap[key] });
    }
  }

  // 过滤掉连续 / 首尾多余分隔线，精简工具栏时不会留下空竖线
  return config.filter((item, index) => {
    if (item.action !== 'divider') return true;
    const prev = config[index - 1];
    const next = config[index + 1];
    return Boolean(prev && next && prev.action !== 'divider' && next.action !== 'divider');
  });
}

// 处理工具栏点击
function handleToolbarClick(item: ToolbarItem) {
  closeMenu();
  if (item.action === 'divider' || item.menu) return;
  runCommand(item.action, item.attrs);
}

function toggleMenu(menu?: MenuKind) {
  if (!menu) return;
  openMenu.value = openMenu.value === menu ? null : menu;
}

/** 下拉项执行完命令后收起面板，并把焦点交回编辑器 */
function runMenuCommand(action: string, attrs?: any) {
  runCommand(action, attrs);
  closeMenu();
}

// 获取按钮样式
function getButtonStyle(action: string): Record<string, string> {
  const alignMap: Record<string, string> = {
    alignLeft: 'left',
    alignCenter: 'center',
    alignRight: 'right',
    alignJustify: 'justify'
  };
  const alignValue = alignMap[action];
  const active = alignValue
    ? editor.value?.isActive({ textAlign: alignValue }) || false
    : [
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
      ].includes(action) && isActive(action.split('-')[0]);

  return {
    opacity: active ? '1' : '0.7',
    backgroundColor: active ? 'var(--rte-active-bg)' : 'transparent'
  };
}

/**
 * 原生取色器只认 #rrggbb。Tiptap 解析 span style 时浏览器会把 #ff0000 规范化成
 * rgb(255, 0, 0)，历史内容里两种写法都可能出现，统一转成 hex 供控件回显。
 */
function toHexColor(value: string): string {
  if (/^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
  const rgb = value.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/i);
  if (!rgb) return '#1f1f1f';
  return `#${rgb
    .slice(1, 4)
    .map(part => Number(part).toString(16).padStart(2, '0'))
    .join('')}`;
}

function applyPresetColor(value: string) {
  applyColor(value);
  closeMenu();
}

/** 段落级别下拉：0 = 正文，1~6 = 标题 */
function applyHeading(level: number) {
  runMenuCommand(level === 0 ? 'setParagraph' : 'setHeading', level === 0 ? undefined : { level });
}

function applyFontSizeFromMenu(value: string | null) {
  applyFontSize(value);
  closeMenu();
}

// 组件卸载前清理
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onOutsidePointerDown);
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
    <!-- 工具栏：所有控件都是同尺寸的按钮，下拉面板绝对定位，不会撑出单独一行 -->
    <div v-if="showToolbar && !readonly" ref="toolbarRef" class="editor-toolbar">
      <div class="toolbar-content">
        <div v-for="item in getToolbarConfig()" :key="item.key" class="toolbar-item" :data-tool="item.key">
          <NDivider v-if="item.action === 'divider'" vertical class="toolbar-divider" />

          <!-- 下拉型工具：段落样式 / 字号 / 文字颜色 / 表格 -->
          <template v-else-if="item.menu">
            <NTooltip :delay="300">
              <template #trigger>
                <NButton
                  quaternary
                  size="small"
                  class="toolbar-menu-trigger"
                  :class="{ 'is-open': openMenu === item.menu }"
                  @click="toggleMenu(item.menu)"
                >
                  <template #icon>
                    <Icon :icon="item.icon" aria-hidden="true" />
                  </template>
                  <span v-if="item.menu === 'heading'" class="toolbar-menu-value">{{ headingLabel }}</span>
                  <span v-else-if="item.menu === 'fontSize'" class="toolbar-menu-value">
                    {{ currentFontSize || '字号' }}
                  </span>
                  <Icon icon="material-symbols:arrow-drop-down" class="toolbar-menu-arrow" aria-hidden="true" />
                </NButton>
              </template>
              {{ item.title }}
            </NTooltip>

            <div v-if="openMenu === item.menu" class="toolbar-menu" :class="`toolbar-menu--${item.menu}`">
              <!-- 段落样式 -->
              <template v-if="item.menu === 'heading'">
                <button
                  v-for="option in headingOptions"
                  :key="option.value"
                  type="button"
                  class="toolbar-menu-row"
                  :class="{ 'is-active': option.value === currentHeading }"
                  :data-heading="option.value"
                  @click="applyHeading(option.value)"
                >
                  {{ option.label }}
                </button>
              </template>

              <!-- 文字大小 -->
              <template v-else-if="item.menu === 'fontSize'">
                <button type="button" class="toolbar-menu-row" @click="applyFontSizeFromMenu(null)">默认</button>
                <button
                  v-for="option in fontSizeOptions"
                  :key="option.value"
                  type="button"
                  class="toolbar-menu-row"
                  :class="{ 'is-active': option.value === currentFontSize }"
                  @click="applyFontSizeFromMenu(option.value)"
                >
                  {{ option.label }}
                </button>
                <div class="toolbar-menu-separator" />
                <button type="button" class="toolbar-menu-row" @click="clearTextStyle">清除字号与颜色</button>
              </template>

              <!-- 文字颜色 -->
              <template v-else-if="item.menu === 'textColor'">
                <div class="toolbar-color-grid">
                  <button
                    v-for="color in textColorPresets"
                    :key="color"
                    type="button"
                    class="toolbar-color-swatch"
                    :class="{ 'is-active': color.toLowerCase() === toHexColor(currentColor) }"
                    :style="{ backgroundColor: color }"
                    :title="color"
                    :aria-label="`设置文字颜色 ${color}`"
                    @click="applyPresetColor(color)"
                  />
                </div>
                <label class="toolbar-color-custom">
                  <span>自定义</span>
                  <input
                    type="color"
                    :value="toHexColor(currentColor)"
                    aria-label="自定义文字颜色"
                    @input="onCustomColor"
                  />
                </label>
                <button type="button" class="toolbar-menu-row" @click="clearColor">清除文字颜色</button>
              </template>

              <!-- 表格操作 -->
              <template v-else-if="item.menu === 'table'">
                <button
                  v-for="option in tableMenuOptions"
                  :key="option.action"
                  type="button"
                  class="toolbar-menu-row"
                  @click="runMenuCommand(option.action)"
                >
                  {{ option.label }}
                </button>
              </template>
            </div>
          </template>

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
        </div>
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
  /*
   * 编辑器自绘区域的语义色。
   *
   * 为什么不用 naive-ui 的 --n-* 变量：那些变量是 naive-ui 在**自己的组件根节点上**
   * inline 注入的（如 NButton 根节点才有 --n-color-pressed、NCard 才有 --n-border-color），
   * 普通 div 链上取不到。原先这里写 var(--n-border-color)，浏览器解析不到就把整条
   * border 声明判为无效 → 插入的表格没有边框、引用块没有左边线、hr 没有分隔线。
   * 所以改成组件自有变量，跟随组件既有的浅色配色，不依赖 naive-ui 的内部变量。
   */
  --rte-border-color: #e3e6eb;
  --rte-border-strong: #d5dbe3;
  --rte-surface: #ffffff;
  --rte-surface-muted: #fafafa;
  --rte-active-bg: #eef1f5;
  --rte-text-muted: #8c8c8c;
  /* 主色取项目主题色（--primary-color 由主题 store 以 "r g b" 形式写入 :root） */
  --rte-primary: rgb(var(--primary-color, 22 119 255));

  border: 1px solid #e0e0e0;
  border-radius: 6px;
  background: var(--rte-surface);
  width: 100%;
}

.rich-text-editor.readonly {
  background: #f5f5f5;
}

.editor-toolbar {
  position: relative;
  z-index: 2;
  padding: 6px 8px;
  border-bottom: 1px solid var(--rte-border-color);
  background: var(--rte-surface-muted);
}

.toolbar-content {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 2px;
}

/* 每个工具都是一个行内 flex 项，面板绝对定位不参与布局，工具栏不会再被撑出单独一行 */
.toolbar-item {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.toolbar-divider {
  margin: 0 4px;
  height: 18px;
}

.toolbar-menu-trigger {
  padding: 0 4px;
}

.toolbar-menu-trigger.is-open {
  background: var(--rte-active-bg);
  opacity: 1;
}

.toolbar-menu-value {
  font-size: 12px;
  line-height: 1;
  white-space: nowrap;
  margin-left: 2px;
  max-width: 52px;
  overflow: hidden;
  text-overflow: ellipsis;
}

.toolbar-menu-arrow {
  font-size: 14px;
  margin-left: 1px;
  opacity: 0.65;
}

.toolbar-menu {
  position: absolute;
  top: calc(100% + 4px);
  left: 0;
  z-index: 30;
  min-width: 128px;
  max-height: 280px;
  overflow-y: auto;
  padding: 4px;
  border: 1px solid #e3e6eb;
  border-radius: 6px;
  background: #ffffff;
  box-shadow: 0 6px 18px rgb(20 30 45 / 12%);
}

.toolbar-menu--fontSize {
  min-width: 96px;
}

.toolbar-menu--table {
  min-width: 148px;
}

/* 靠右的工具下拉改为右对齐，避免面板越出编辑器右边界 */
.toolbar-item:last-child .toolbar-menu {
  left: auto;
  right: 0;
}

.toolbar-menu-row {
  display: block;
  width: 100%;
  padding: 6px 10px;
  border: 0;
  border-radius: 4px;
  background: transparent;
  color: #333333;
  font-size: 13px;
  line-height: 1.4;
  text-align: left;
  white-space: nowrap;
  cursor: pointer;
}

.toolbar-menu-row:hover {
  background: #f2f4f7;
}

.toolbar-menu-row.is-active {
  background: var(--rte-active-bg);
  color: var(--rte-primary);
}

.toolbar-menu-separator {
  height: 1px;
  margin: 4px 2px;
  background: #eceff3;
}

.toolbar-color-grid {
  display: grid;
  grid-template-columns: repeat(8, 18px);
  gap: 5px;
  padding: 4px;
}

.toolbar-color-swatch {
  width: 18px;
  height: 18px;
  padding: 0;
  border: 1px solid #d5dbe3;
  border-radius: 3px;
  cursor: pointer;
}

.toolbar-color-swatch:hover {
  outline: 2px solid var(--rte-primary);
  outline-offset: 1px;
}

.toolbar-color-swatch.is-active {
  outline: 2px solid var(--rte-primary);
  outline-offset: 1px;
}

.toolbar-color-custom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 6px 8px;
  color: #666666;
  font-size: 12px;
}

.toolbar-color-custom input[type='color'] {
  width: 32px;
  height: 22px;
  padding: 0;
  border: 1px solid #d5dbe3;
  border-radius: 3px;
  background: transparent;
  cursor: pointer;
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

/* 高亮：背景统一黄色，文字颜色交给用户设置的 textStyle，不用 !important 压掉 */
.editor-content :deep(.tiptap mark),
.editor-content :deep(.tiptap mark[data-color]) {
  background-color: #fff3a3 !important;
  color: inherit;
  padding: 0.1em 0.2em;
  border-radius: 2px;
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
  border-left: 3px solid var(--rte-border-strong);
  padding-left: 1em;
  margin: 1em 0;
  color: var(--rte-text-muted);
}

.editor-content :deep(.tiptap pre) {
  background: #f5f5f5;
  padding: 1em;
  border-radius: 4px;
  overflow-x: auto;
  font-family: var(--font-mono);
}

.editor-content :deep(.tiptap code) {
  background: #f5f5f5;
  padding: 0.2em 0.4em;
  border-radius: 3px;
  font-family: var(--font-mono);
}

.editor-content :deep(.tiptap hr) {
  border: none;
  border-top: 1px solid var(--rte-border-color);
  margin: 1em 0;
}

.editor-content :deep(.tiptap a) {
  color: var(--rte-primary);
  text-decoration: underline;
}

.editor-content :deep(.tiptap img) {
  max-width: 100%;
  height: auto;
  border-radius: 4px;
}

/*
 * 表格排版。
 *
 * Tiptap v3 编辑态下表格由 TableView 渲染成 div.tableWrapper > table，
 * table 自身是 wrapper 的子节点，所以这里的 :deep(.tiptap table) 依旧能命中；
 * .tableWrapper 负责横向滚动，避免列多时把编辑器整体撑破。
 */
.editor-content :deep(.tiptap .tableWrapper) {
  overflow-x: auto;
  margin: 1em 0;
}

.editor-content :deep(.tiptap table) {
  border-collapse: collapse;
  width: 100%;
  margin: 0;
}

/* position: relative 是选中态遮罩与列宽拖拽手柄的定位基准 */
.editor-content :deep(.tiptap th),
.editor-content :deep(.tiptap td) {
  position: relative;
  border: 1px solid var(--rte-border-strong);
  padding: 0.5em;
  text-align: left;
  vertical-align: top;
}

.editor-content :deep(.tiptap th) {
  background: var(--rte-surface-muted);
  font-weight: bold;
}

/* 选中单元格：prosemirror-tables 给 td/th 加 .selectedCell */
.editor-content :deep(.tiptap .selectedCell::after) {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  background: rgb(var(--primary-color, 22 119 255) / 0.12);
  pointer-events: none;
}

/* 列宽拖拽手柄：prosemirror-tables 以 widget 形式挂在单元格末尾 */
.editor-content :deep(.tiptap .column-resize-handle) {
  position: absolute;
  right: -2px;
  top: 0;
  bottom: 0;
  width: 4px;
  background: var(--rte-primary);
  cursor: col-resize;
  /* 拖拽判定走 prosemirror 的 mousemove（按单元格边缘坐标算），手柄本身不吃事件 */
  pointer-events: none;
}

/* 拖拽中整列高亮 */
.editor-content :deep(.tiptap .column-resize-dragging) {
  background: rgb(var(--primary-color, 22 119 255) / 0.08);
}

/* 鼠标移到列边缘时整列显示 col-resize 光标 */
.editor-content :deep(.tiptap.resize-cursor) {
  cursor: col-resize;
}

.editor-placeholder {
  padding: 16px;
  color: var(--rte-text-muted);
  font-style: italic;
}

/* ==========================================================================
   20261112-chenweihua：深色主题（<html class="dark">）适配。
   本组件自绘的编辑器外壳原本是整套浅色专用字面量（白底、#fafafa 工具条、
   #e0e0e0/#e3e6eb 描边、#333 正文、#b4d5fe 选中底、#fff3a3 高亮底…），
   在深色主题下会出现"黑页面里一块白板 + 白板上的灰字"，/wecom/services-config
   的「服务支持-录入文本」首当其冲。
   口径与 wecom-workbench.vue 保持一致：优先走 --surface-bg-color/--fill-2/--fill-3/
   --line-color、--text 系列、--warn-soft-strong 这套 global.css 双份定义的令牌。
   亮色字面量一律不动，只加 html.dark 覆盖，浅色主题零视觉回归。
   （scoped 下写 html.dark .xxx 合法：Vue 只把 data-v-xxx 附加到最后一段复合选择器；
     切勿写成 :global(html.dark)，那会被编译成裸 html.dark 把样式挂到 <html> 上。）
   ========================================================================== */

/* 20261112-chenweihua：先改组件自有语义色，凡是通过 var(--rte-*) 取色的规则
   （工具条底、下拉面板激活底、引用块边线、表头底、表格描边、占位文字）一次全跟着变深。 */
html.dark .rich-text-editor {
  /* 描边：与全局 --line-color 同值，表格网格太淡会看不出单元格，故 strong 档再提一档 */
  --rte-border-color: var(--line-color);
  --rte-border-strong: rgba(255, 255, 255, 0.2);
  /* 表面：编辑器与所在卡片同色（暗色 44,44,46），工具条/表头比它亮一档 */
  --rte-surface: var(--surface-bg-color);
  --rte-surface-muted: var(--fill-2);
  --rte-active-bg: var(--fill-3);
  --rte-text-muted: var(--text-3);
  /* 外壳描边是写死的 #e0e0e0，这里换成令牌；底色已由上面的 --rte-surface 跟随 */
  border-color: var(--rte-border-color);
}

/* 20261112-chenweihua：只读态原写死浅灰 #f5f5f5，深色下会是一块刺眼浅底 */
html.dark .rich-text-editor.readonly {
  background: var(--fill-2);
}

/* 20261112-chenweihua：工具栏下拉面板写死白底 + 浅描边 + 浅色调阴影 */
html.dark .toolbar-menu {
  border-color: var(--rte-border-color);
  background: var(--rte-surface);
  box-shadow: 0 6px 18px rgb(0 0 0 / 55%);
}

/* 20261112-chenweihua：下拉项文字写死 #333，深色下与深底同色不可读 */
html.dark .toolbar-menu-row {
  color: var(--text-1);
}

/* 20261112-chenweihua：hover 原写死 #f2f4f7（近白），深色下改比面板亮一档的 --fill-2 */
html.dark .toolbar-menu-row:hover {
  background: var(--fill-2);
}

/*
 * 20261112-chenweihua：选中行必须排在 hover 之后。
 * html.dark 前缀已抬高权重，若顺序颠倒，深色下"选中且悬停"的行会被 hover 底色盖掉选中底色，
 * 这里让 is-active 与 hover 同权重但靠后，保住选中反馈。
 */
html.dark .toolbar-menu-row.is-active {
  background: var(--rte-active-bg);
  color: var(--rte-primary);
}

/* 20261112-chenweihua：分隔线原写死 #eceff3，深色下改用全局描边令牌 */
html.dark .toolbar-menu-separator {
  background: var(--rte-border-color);
}

/* 20261112-chenweihua：色板小方块与原生取色器写死浅描边 #d5dbe3；
   方块本身是用户选的色值（不动），只提亮描边让深色下能看出边界 */
html.dark .toolbar-color-swatch,
html.dark .toolbar-color-custom input[type='color'] {
  border-color: var(--rte-border-strong);
}

/* 20261112-chenweihua：「自定义」标签文字写死 #666，深色下走二级文字令牌 */
html.dark .toolbar-color-custom {
  color: var(--text-2);
}

/* 20261112-chenweihua：正文编辑区写死白底 + #333 文字，是深色下最明显的一块白板 */
html.dark .editor-content :deep(.tiptap) {
  background: var(--rte-surface);
  color: var(--text-1);
}

/* 20261112-chenweihua：空内容占位符写死 #999，深色下压到最弱一档文字层级 */
html.dark .editor-content :deep(.tiptap p.is-editor-empty:first-child::before) {
  color: var(--text-4);
}

/* 20261112-chenweihua：选中文字底色写死浅蓝 #b4d5fe，深色配浅色文字会糊，
   改主题色半透明底，文字颜色继续交给被选内容自己的色值 */
html.dark .editor-content :deep(.tiptap::selection),
html.dark .editor-content :deep(.tiptap *::selection) {
  background: rgb(var(--primary-color, 22 119 255) / 0.45);
  color: inherit;
}

/*
 * 20261112-chenweihua：高亮 <mark> 原写死浅黄 #fff3a3 !important，深色下浅色文字压浅黄底不可读。
 * 底色走 --warn-soft-strong（暗 rgb(78,63,32)）。
 * 必须同时命中 .tiptap mark[data-color] 且同样带 !important：亮色那条带 [data-color] 属性选择器、
 * 权重更高，只写 .tiptap mark 会被它盖住。
 */
html.dark .editor-content :deep(.tiptap mark[data-color]),
html.dark .editor-content :deep(.tiptap mark) {
  background-color: var(--warn-soft-strong) !important;
}

/* 20261112-chenweihua：代码块 / 行内代码写死浅灰 #f5f5f5，深色下用 --fill-2 比正文底亮一档 */
html.dark .editor-content :deep(.tiptap pre),
html.dark .editor-content :deep(.tiptap code) {
  background: var(--fill-2);
}
</style>
